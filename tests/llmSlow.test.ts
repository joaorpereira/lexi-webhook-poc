import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MockLlmService } from '../src/services/llm.service.js';
import { waitFor } from '../src/utils/async.util.js';
import { buildWebhookPayload } from '../src/utils/webhook.util.js';

describe('slow LLM processing', () => {
  it('does not block webhook response when LLM is slow', async () => {
    const llm = new MockLlmService({
      minDelayMs: 2000,
      maxDelayMs: 2000,
      failureRate: 0,
      random: () => 0,
    });

    const { app, outbound } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 2000,
        llmMaxDelayMs: 2000,
        llmFailureRate: 0,
      },
      llm,
    });

    outbound.clearSentMessages();

    const startedAt = Date.now();
    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: buildWebhookPayload({ messageId: 'wamid.slow-test' }),
    });
    const elapsedMs = Date.now() - startedAt;

    expect(response.statusCode).toBe(200);
    expect(elapsedMs).toBeLessThan(300);
    expect(outbound.getSentMessages()).toHaveLength(0);

    await waitFor(() => outbound.getSentMessages().length === 1, 5000);

    expect(outbound.getSentMessages()[0]?.replyToMessageId).toBe('wamid.slow-test');

    await app.close();
  });

  it('sends outbound message after real async delay', async () => {
    const llm = new MockLlmService({
      minDelayMs: 50,
      maxDelayMs: 50,
      failureRate: 0,
      random: () => 0,
    });

    const { app, outbound } = await createApp({
      config: {
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        llmMinDelayMs: 50,
        llmMaxDelayMs: 50,
        llmFailureRate: 0,
      },
      llm,
    });

    outbound.clearSentMessages();

    const response = await app.inject({
      method: 'POST',
      url: '/webhook',
      payload: buildWebhookPayload({ messageId: 'wamid.async-test' }),
    });

    expect(response.statusCode).toBe(200);

    await waitFor(() => outbound.getSentMessages().length === 1);

    expect(outbound.getSentMessages()[0]?.replyToMessageId).toBe('wamid.async-test');

    await app.close();
  });
});
