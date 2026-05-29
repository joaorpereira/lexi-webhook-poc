export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Job {
  id: string;
  messageId: string;
  recipientPhone: string;
  messageBody: string;
  recipientHash: string;
  messageBodyHash: string;
  status: JobStatus;
  createdAt: Date;
  completedAt?: Date;
  errorMessage?: string;
}

export interface EnqueueJobInput {
  messageId: string;
  recipientPhone: string;
  messageBody: string;
}
