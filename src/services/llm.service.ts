import type { LlmInput, LlmResult, MockLlmOptions } from '../types/llm.types.js';

export class MockLlmService {
  private readonly minDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly failureRate: number;
  private readonly random: () => number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: MockLlmOptions) {
    this.minDelayMs = options.minDelayMs;
    this.maxDelayMs = options.maxDelayMs;
    this.failureRate = options.failureRate;
    this.random = options.random ?? Math.random;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  async process(input: LlmInput): Promise<LlmResult> {
    const delayMs = this.getRandomDelayMs();
    await this.sleep(delayMs);

    if (this.random() < this.failureRate) {
      throw new Error(`Mock LLM failure for message ${input.messageId}`);
    }

    return {
      replyText:
        'Obrigado pelo contato. Analisamos sua solicitação e podemos apresentar opções de acordo. Deseja continuar a negociação?',
    };
  }

  private getRandomDelayMs(): number {
    if (this.maxDelayMs <= this.minDelayMs) {
      return this.minDelayMs;
    }

    const range = this.maxDelayMs - this.minDelayMs;
    return this.minDelayMs + Math.floor(this.random() * (range + 1));
  }
}
