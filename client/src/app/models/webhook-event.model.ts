export type EventStatus = 'pending' | 'delivered' | 'failed' | 'dead';

export interface DeliveryAttempt {
  attempted_at: string;
  http_status: number | null;
  outcome: 'success' | 'failed';
}

export interface WebhookEvent {
  id: string;
  type: string;
  payload: unknown;
  webhook_url: string;
  status: EventStatus;
  created_at: string;
  attempts: DeliveryAttempt[];
}

export interface CreateEventRequest {
  type: string;
  payload: unknown;
  webhook_url: string;
}
