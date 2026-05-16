import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { WebhookService } from '../../services/webhook.service';

@Component({
  selector: 'app-create-event',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './create-event.component.html',
  styleUrl: './create-event.component.scss',
})
export class CreateEventComponent {
  private readonly webhookService = inject(WebhookService);
  private readonly router = inject(Router);

  type = 'user.signup';
  webhookUrl = 'http://localhost:4000';
  payloadJson = '{\n  "user_id": "42"\n}';

  loading = signal(false);
  error = signal<string | null>(null);

  submit(): void {
    this.error.set(null);
    let payload: unknown;

    try {
      payload = JSON.parse(this.payloadJson);
    } catch {
      this.error.set('Payload must be valid JSON.');
      return;
    }

    this.loading.set(true);
    this.webhookService
      .createEvent({
        type: this.type,
        payload,
        webhook_url: this.webhookUrl,
      })
      .subscribe({
        next: (event) => {
          this.loading.set(false);
          this.router.navigate(['/events', event.id]);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err?.error?.error ?? 'Failed to create event.');
        },
      });
  }
}
