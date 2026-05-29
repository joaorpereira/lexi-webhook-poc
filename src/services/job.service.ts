import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { FastifyBaseLogger } from 'fastify';
import type { EnqueueJobInput, Job } from '../types/job.types.js';
import type { WhatsAppOutboundClient } from '../types/whatsapp.types.js';
import type { MockLlmService } from './llm.service.js';
import { sanitizeForLog } from '../utils/pii.util.js';

const FALLBACK_MESSAGE =
  'Estamos com instabilidade no momento. Por favor, tente novamente em instantes.';

export class JobQueue {
  private readonly jobs = new Map<string, Job>();
  private readonly pendingQueue: string[] = [];
  private readonly events = new EventEmitter();
  private readonly llm: MockLlmService;
  private readonly outbound: WhatsAppOutboundClient;
  private readonly logger: FastifyBaseLogger;
  private processing = false;
  private started = false;

  constructor(
    llm: MockLlmService,
    outbound: WhatsAppOutboundClient,
    logger: FastifyBaseLogger,
  ) {
    this.llm = llm;
    this.outbound = outbound;
    this.logger = logger;
    this.events.setMaxListeners(0);
  }

  start(): void {
    if (this.started) {
      return;
    }

    this.started = true;
    this.events.on('job:enqueued', () => {
      void this.processNext();
    });
  }

  stop(): void {
    this.started = false;
    this.events.removeAllListeners();
  }

  enqueue(input: EnqueueJobInput): Job {
    const sanitized = sanitizeForLog({
      messageId: input.messageId,
      recipientPhone: input.recipientPhone,
      messageBody: input.messageBody,
    });

    const job: Job = {
      id: randomUUID(),
      messageId: input.messageId,
      recipientPhone: input.recipientPhone,
      messageBody: input.messageBody,
      recipientHash: sanitized.recipientHash,
      messageBodyHash: sanitized.messageBodyHash,
      status: 'pending',
      createdAt: new Date(),
    };

    this.jobs.set(job.id, job);
    this.pendingQueue.push(job.id);

    this.logger.info(
      {
        event: 'job_enqueued',
        jobId: job.id,
        messageId: job.messageId,
        recipientHash: job.recipientHash,
        messageBodyHash: job.messageBodyHash,
      },
      'Job enqueued for async processing',
    );

    this.events.emit('job:enqueued');
    return job;
  }

  getJob(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  getAllJobs(): Job[] {
    return [...this.jobs.values()];
  }

  clear(): void {
    this.jobs.clear();
    this.pendingQueue.length = 0;
  }

  private async processNext(): Promise<void> {
    if (this.processing || !this.started) {
      return;
    }

    const jobId = this.pendingQueue.shift();

    if (!jobId) {
      return;
    }

    const job = this.jobs.get(jobId);

    if (!job) {
      await this.processNext();
      return;
    }

    this.processing = true;

    try {
      await this.processJob(job);
    } finally {
      this.processing = false;

      if (this.pendingQueue.length > 0) {
        void this.processNext();
      }
    }
  }

  private async processJob(job: Job): Promise<void> {
    job.status = 'processing';

    this.logger.info(
      {
        event: 'job_processing',
        jobId: job.id,
        messageId: job.messageId,
        recipientHash: job.recipientHash,
      },
      'Processing job',
    );

    try {
      const result = await this.runLlmWithRetry(job);

      await this.outbound.sendMessage({
        to: job.recipientPhone,
        text: result.replyText,
        replyToMessageId: job.messageId,
      });

      job.status = 'completed';
      job.completedAt = new Date();

      this.logger.info(
        {
          event: 'job_completed',
          jobId: job.id,
          messageId: job.messageId,
          recipientHash: job.recipientHash,
        },
        'Job completed successfully',
      );
    } catch (error) {
      job.status = 'failed';
      job.completedAt = new Date();
      job.errorMessage = error instanceof Error ? error.message : 'Unknown error';

      await this.outbound.sendMessage({
        to: job.recipientPhone,
        text: FALLBACK_MESSAGE,
        replyToMessageId: job.messageId,
      });

      this.logger.error(
        {
          event: 'job_failed',
          jobId: job.id,
          messageId: job.messageId,
          recipientHash: job.recipientHash,
          err: job.errorMessage,
        },
        'Job failed after retries; fallback message sent',
      );
    }
  }

  private async runLlmWithRetry(job: Job) {
    try {
      return await this.llm.process({
        messageId: job.messageId,
        messageBody: job.messageBody,
      });
    } catch (firstError) {
      this.logger.warn(
        {
          event: 'llm_retry',
          jobId: job.id,
          messageId: job.messageId,
          recipientHash: job.recipientHash,
          err: firstError instanceof Error ? firstError.message : 'Unknown error',
        },
        'LLM failed, retrying once',
      );

      return this.llm.process({
        messageId: job.messageId,
        messageBody: job.messageBody,
      });
    }
  }
}
