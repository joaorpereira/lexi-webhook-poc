import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { buildWebhookPayload } from '../src/utils/webhook.util.js';

describe('POST /webhook', () => {
  afterEach(async () => {
    // no-op placeholder for symmetry with other suites
  });

  it('accepts valid payload and responds quickly without waiting for LLM', async () => {
    const { app, jobQueue, outbound } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 2000,
        llmMaxDelayMs: 2000,
        llmFailureRate: 0,
      },
    });

    outbound.clearSentMessages();

    const startedAt = Date.now();
    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: buildWebhookPayload(),
    });
    const elapsedMs = Date.now() - startedAt;

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.objectContaining({ status: 'accepted', jobId: expect.any(String) }),
    );
    expect(elapsedMs).toBeLessThan(300);

    const body = response.json() as { jobId: string };
    const job = jobQueue.getJob(body.jobId);

    expect(job).toBeDefined();
    expect(['pending', 'processing']).toContain(job?.status);

    await app.close();
  });

  it('returns 400 for invalid payload', async () => {
    const { app } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 0,
        llmMaxDelayMs: 0,
        llmFailureRate: 0,
      },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: { invalid: true },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual(
      expect.objectContaining({ status: 'invalid_payload' }),
    );

    await app.close();
  });
});
