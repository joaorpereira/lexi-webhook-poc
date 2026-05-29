export interface OutboundMessage {
  to: string;
  text: string;
  replyToMessageId: string;
  sentAt: Date;
}

export interface SendMessageInput {
  to: string;
  text: string;
  replyToMessageId: string;
}

export interface WhatsAppOutboundClient {
  sendMessage(input: SendMessageInput): Promise<void>;
  getSentMessages(): OutboundMessage[];
  clearSentMessages(): void;
}
