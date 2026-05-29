import type { FastifyInstance } from 'fastify';
import type { AppConfig } from './config.types.js';
import type { JobQueue } from '../services/job.service.js';
import type { MockLlmService } from '../services/llm.service.js';
import type { WhatsAppOutboundClient } from './whatsapp.types.js';

export interface AppDependencies {
  config?: AppConfig;
  llm?: MockLlmService;
  outbound?: WhatsAppOutboundClient;
  jobQueue?: JobQueue;
}

export interface CreatedApp {
  app: FastifyInstance;
  jobQueue: JobQueue;
  outbound: WhatsAppOutboundClient;
  llm: MockLlmService;
}

export interface WebhookRouteDeps {
  jobQueue: JobQueue;
}
