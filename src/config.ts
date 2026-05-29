import type { AppConfig } from './types/config.types.js';
import { parseNumber } from './utils/config.util.js';

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: parseNumber(env.PORT, 3000),
    nodeEnv: env.NODE_ENV ?? 'development',
    logLevel: env.LOG_LEVEL ?? 'info',
    llmMinDelayMs: parseNumber(env.LLM_MIN_DELAY_MS, 500),
    llmMaxDelayMs: parseNumber(env.LLM_MAX_DELAY_MS, 8000),
    llmFailureRate: parseNumber(env.LLM_FAILURE_RATE, 0.15),
  };
}
