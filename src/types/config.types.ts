export interface AppConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  llmMinDelayMs: number;
  llmMaxDelayMs: number;
  llmFailureRate: number;
}
