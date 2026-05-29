import { z } from 'zod';

export const whatsAppTextMessageSchema = z.object({
  from: z.string().min(1),
  id: z.string().min(1),
  timestamp: z.string().min(1),
  type: z.literal('text'),
  text: z.object({
    body: z.string().min(1),
  }),
});

export const whatsAppWebhookSchema = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z
    .array(
      z.object({
        id: z.string(),
        changes: z
          .array(
            z.object({
              value: z.object({
                messaging_product: z.literal('whatsapp'),
                messages: z.array(whatsAppTextMessageSchema).min(1),
              }),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

export type WhatsAppWebhookPayload = z.infer<typeof whatsAppWebhookSchema>;
export type WhatsAppTextMessage = z.infer<typeof whatsAppTextMessageSchema>;

export interface ParsedWebhookMessage {
  messageId: string;
  recipientPhone: string;
  messageBody: string;
}
