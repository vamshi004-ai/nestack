import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateEventRequest,
  WebhookEvent,
} from '../models/webhook-event.model';

@Injectable({ providedIn: 'root' })
export class WebhookService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  listEvents(): Observable<WebhookEvent[]> {
    return this.http.get<WebhookEvent[]>(`${this.baseUrl}/events`);
  }

  getEvent(id: string): Observable<WebhookEvent> {
    return this.http.get<WebhookEvent>(`${this.baseUrl}/events/${id}`);
  }

  createEvent(body: CreateEventRequest): Observable<WebhookEvent> {
    return this.http.post<WebhookEvent>(`${this.baseUrl}/events`, body);
  }

  retryEvent(id: string): Observable<WebhookEvent> {
    return this.http.post<WebhookEvent>(`${this.baseUrl}/events/${id}/retry`, {});
  }
}
