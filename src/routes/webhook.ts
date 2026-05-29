import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import type { WebhookRouteDeps } from '../types/app.types.js';
import { whatsAppWebhookSchema } from '../types/webhook.types.js';
import { parseWebhookPayload } from '../utils/webhook.util.js';

export async function registerWebhookRoutes(
  app: FastifyInstance,
  deps: WebhookRouteDeps,
): Promise<void> {
  app.post('/webhook', async (request, reply) => {
    try {
      const payload = whatsAppWebhookSchema.parse(request.body);
      const parsed = parseWebhookPayload(payload);
      const job = deps.jobQueue.enqueue({
        messageId: parsed.messageId,
        recipientPhone: parsed.recipientPhone,
        messageBody: parsed.messageBody,
      });

      return reply.code(200).send({
        status: 'accepted',
        jobId: job.id,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return reply.code(400).send({
          status: 'invalid_payload',
          issues: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }

      request.log.error({ err: error }, 'Unexpected webhook error');
      return reply.code(500).send({ status: 'internal_error' });
    }
  });
}
