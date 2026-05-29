import Fastify from 'fastify';
import { loadConfig } from './config.js';
import { JobQueue } from './services/job.service.js';
import { MockLlmService } from './services/llm.service.js';
import { MockWhatsAppOutboundClient } from './services/whatsapp.service.js';
import { registerWebhookRoutes } from './routes/webhook.js';
import type { AppDependencies, CreatedApp } from './types/app.types.js';

export type { AppDependencies, CreatedApp } from './types/app.types.js';

export async function createApp(deps: AppDependencies = {}): Promise<CreatedApp> {
  const config = deps.config ?? loadConfig();

  const app = Fastify({
    logger: {
      level: config.logLevel,
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url,
          };
        },
        res(reply) {
          return {
            statusCode: reply.statusCode,
          };
        },
      },
    },
  });

  const llm =
    deps.llm ??
    new MockLlmService({
      minDelayMs: config.llmMinDelayMs,
      maxDelayMs: config.llmMaxDelayMs,
      failureRate: config.llmFailureRate,
    });

  const outbound =
    deps.outbound ?? new MockWhatsAppOutboundClient(app.log);

  const jobQueue =
    deps.jobQueue ?? new JobQueue(llm, outbound, app.log);

  jobQueue.start();

  await registerWebhookRoutes(app, { jobQueue });

  if (config.nodeEnv === 'development') {
    app.get('/debug/sent', async () => ({
      count: outbound.getSentMessages().length,
      messages: outbound.getSentMessages().map((message) => ({
        replyToMessageId: message.replyToMessageId,
        sentAt: message.sentAt,
        textLength: message.text.length,
      })),
    }));

    app.get('/debug/jobs/:jobId', async (request) => {
      const { jobId } = request.params as { jobId: string };
      const job = jobQueue.getJob(jobId);

      if (!job) {
        return { found: false };
      }

      return {
        found: true,
        job: {
          id: job.id,
          messageId: job.messageId,
          recipientHash: job.recipientHash,
          messageBodyHash: job.messageBodyHash,
          status: job.status,
          createdAt: job.createdAt,
          completedAt: job.completedAt,
          errorMessage: job.errorMessage,
        },
      };
    });
  }

  app.addHook('onClose', async () => {
    jobQueue.stop();
  });

  return { app, jobQueue, outbound, llm };
}
