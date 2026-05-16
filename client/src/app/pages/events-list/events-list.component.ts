import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { WebhookService } from '../../services/webhook.service';
import { WebhookEvent } from '../../models/webhook-event.model';

@Component({
  selector: 'app-events-list',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './events-list.component.html',
  styleUrl: './events-list.component.scss',
})
export class EventsListComponent implements OnInit, OnDestroy {
  private readonly webhookService = inject(WebhookService);

  events = signal<WebhookEvent[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  private refreshTimer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.loadEvents();
    this.refreshTimer = setInterval(() => this.loadEvents(true), 5000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }
  }

  loadEvents(silent = false): void {
    if (!silent) {
      this.loading.set(true);
    }
    this.webhookService.listEvents().subscribe({
      next: (events) => {
        this.events.set(events);
        this.loading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.loading.set(false);
        this.error.set(
          'Cannot reach API. Start backend: npm start (port 3001)'
        );
      },
    });
  }

  statusClass(status: string): string {
    return `badge badge-${status}`;
  }
}
