export interface LlmInput {
  messageId: string;
  messageBody: string;
}

export interface LlmResult {
  replyText: string;
}

export interface MockLlmOptions {
  minDelayMs: number;
  maxDelayMs: number;
  failureRate: number;
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
}
