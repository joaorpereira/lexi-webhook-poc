import { createHash } from 'node:crypto';

export function hashValue(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 8);
}

export function maskPhone(phone: string): string {
  if (phone.length <= 4) {
    return '****';
  }

  return `***${phone.slice(-4)}`;
}

export function sanitizeForLog(input: {
  messageId: string;
  recipientPhone: string;
  messageBody: string;
}): {
  messageId: string;
  recipientHash: string;
  recipientMasked: string;
  messageBodyHash: string;
} {
  return {
    messageId: input.messageId,
    recipientHash: hashValue(input.recipientPhone),
    recipientMasked: maskPhone(input.recipientPhone),
    messageBodyHash: hashValue(input.messageBody),
  };
}
