import { Routes } from '@angular/router';
import { EventsListComponent } from './pages/events-list/events-list.component';
import { EventDetailComponent } from './pages/event-detail/event-detail.component';
import { CreateEventComponent } from './pages/create-event/create-event.component';

export const routes: Routes = [
  { path: '', component: EventsListComponent },
  { path: 'create', component: CreateEventComponent },
  { path: 'events/:id', component: EventDetailComponent },
  { path: '**', redirectTo: '' },
];
