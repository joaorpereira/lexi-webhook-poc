import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MockLlmService } from '../src/services/llm.service.js';
import { waitFor } from '../src/utils/async.util.js';
import { buildWebhookPayload } from '../src/utils/webhook.util.js';

describe('LLM failure handling', () => {
  it('sends fallback and marks job failed when LLM always fails', async () => {
    const llm = new MockLlmService({
      minDelayMs: 0,
      maxDelayMs: 0,
      failureRate: 1,
      random: () => 0,
    });

    const { app, jobQueue, outbound } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 0,
        llmMaxDelayMs: 0,
        llmFailureRate: 1,
      },
      llm,
    });

    outbound.clearSentMessages();

    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: buildWebhookPayload({ messageId: 'wamid.fail-test' }),
    });

    expect(response.statusCode).toBe(200);

    const body = response.json() as { jobId: string };

    await waitFor(() => {
      const job = jobQueue.getJob(body.jobId);
      return job?.status === 'failed';
    });

    const job = jobQueue.getJob(body.jobId);

    expect(job?.status).toBe('failed');
    expect(outbound.getSentMessages()).toHaveLength(1);
    expect(outbound.getSentMessages()[0]?.text).toContain('instabilidade');
    expect(outbound.getSentMessages()[0]?.replyToMessageId).toBe('wamid.fail-test');

    await app.close();
  });

  it('succeeds on retry when first LLM attempt fails', async () => {
    let attempts = 0;

    const llm = new MockLlmService({
      minDelayMs: 0,
      maxDelayMs: 0,
      failureRate: 0,
      random: () => 0,
      sleep: async () => {
        attempts += 1;

        if (attempts === 1) {
          throw new Error('Simulated first-attempt LLM failure');
        }
      },
    });

    const { app, jobQueue, outbound } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 0,
        llmMaxDelayMs: 0,
        llmFailureRate: 1,
      },
      llm,
    });

    outbound.clearSentMessages();

    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: buildWebhookPayload({ messageId: 'wamid.retry-test' }),
    });

    expect(response.statusCode).toBe(200);

    const body = response.json() as { jobId: string };

    await waitFor(() => {
      const job = jobQueue.getJob(body.jobId);
      return job?.status === 'completed';
    });

    const job = jobQueue.getJob(body.jobId);

    expect(job?.status).toBe('completed');
    expect(outbound.getSentMessages()).toHaveLength(1);
    expect(outbound.getSentMessages()[0]?.text).toContain('negociação');
    expect(outbound.getSentMessages()[0]?.replyToMessageId).toBe('wamid.retry-test');

    await app.close();
  });
});
