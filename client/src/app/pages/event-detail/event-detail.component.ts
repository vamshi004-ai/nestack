import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, JsonPipe } from '@angular/common';
import { WebhookService } from '../../services/webhook.service';
import { WebhookEvent } from '../../models/webhook-event.model';

@Component({
  selector: 'app-event-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, JsonPipe],
  templateUrl: './event-detail.component.html',
  styleUrl: './event-detail.component.scss',
})
export class EventDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly webhookService = inject(WebhookService);

  event = signal<WebhookEvent | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  retryMessage = signal<string | null>(null);

  private refreshTimer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.loadEvent();
    this.refreshTimer = setInterval(() => this.loadEvent(true), 3000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }
  }

  loadEvent(silent = false): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }

    if (!silent) {
      this.loading.set(true);
    }

    this.webhookService.getEvent(id).subscribe({
      next: (event) => {
        this.event.set(event);
        this.loading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Event not found or API unavailable.');
      },
    });
  }

  retry(): void {
    const event = this.event();
    if (!event || event.status !== 'dead') {
      return;
    }

    this.retryMessage.set(null);
    this.webhookService.retryEvent(event.id).subscribe({
      next: (updated) => {
        this.event.set(updated);
        this.retryMessage.set('Event re-queued for delivery.');
      },
      error: (err) => {
        const msg =
          err?.error?.error ?? 'Retry failed. Event must be dead.';
        this.retryMessage.set(msg);
      },
    });
  }

  statusClass(status: string): string {
    return `badge badge-${status}`;
  }
}
