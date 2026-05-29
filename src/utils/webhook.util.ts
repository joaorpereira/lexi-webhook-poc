import type {
  ParsedWebhookMessage,
  WhatsAppWebhookPayload,
} from '../types/webhook.types.js';

export function parseWebhookPayload(
  payload: WhatsAppWebhookPayload,
): ParsedWebhookMessage {
  const message = payload.entry[0].changes[0].value.messages[0];

  return {
    messageId: message.id,
    recipientPhone: message.from,
    messageBody: message.text.body,
  };
}

export function buildWebhookPayload(
  overrides: Partial<{
    from: string;
    messageId: string;
    body: string;
  }> = {},
): WhatsAppWebhookPayload {
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'WABA_ID',
        changes: [
          {
            value: {
              messaging_product: 'whatsapp',
              messages: [
                {
                  from: overrides.from ?? '5511999999999',
                  id: overrides.messageId ?? 'wamid.test-message-id',
                  timestamp: '1717000000',
                  type: 'text',
                  text: {
                    body: overrides.body ?? 'Quero negociar minha dívida',
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}
