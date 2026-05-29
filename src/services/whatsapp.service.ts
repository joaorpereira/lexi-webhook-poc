import type { FastifyBaseLogger } from 'fastify';
import type {
  OutboundMessage,
  SendMessageInput,
  WhatsAppOutboundClient,
} from '../types/whatsapp.types.js';
import { sanitizeForLog } from '../utils/pii.util.js';

export class MockWhatsAppOutboundClient implements WhatsAppOutboundClient {
  private readonly sentMessages: OutboundMessage[] = [];
  private readonly logger: FastifyBaseLogger;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
  }

  async sendMessage(input: SendMessageInput): Promise<void> {
    const sanitized = sanitizeForLog({
      messageId: input.replyToMessageId,
      recipientPhone: input.to,
      messageBody: input.text,
    });

    this.sentMessages.push({
      to: input.to,
      text: input.text,
      replyToMessageId: input.replyToMessageId,
      sentAt: new Date(),
    });

    this.logger.info(
      {
        event: 'whatsapp_outbound_sent',
        replyToMessageId: sanitized.messageId,
        recipientHash: sanitized.recipientHash,
        recipientMasked: sanitized.recipientMasked,
        messageBodyHash: sanitized.messageBodyHash,
      },
      'Mock WhatsApp message sent',
    );
  }

  getSentMessages(): OutboundMessage[] {
    return [...this.sentMessages];
  }

  clearSentMessages(): void {
    this.sentMessages.length = 0;
  }
}
