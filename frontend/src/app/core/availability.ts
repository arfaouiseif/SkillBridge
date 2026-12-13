import { HttpClient } from '@angular/common/http';
import { Service, inject, effect , signal } from '@angular/core';
import { TeacherAvailability, AvailabilityRequest, AvailabilityWindow } from './models/api.models';
import { Auth } from './auth';

@Service()
export class Availability {
  private http = inject(HttpClient);

  private auth = inject(Auth);

  /** Number of weekly windows I have saved (null until loaded). Read by the onboarding checklist. */
  readonly mineCount = signal<number | null>(null);

  constructor() {
    // Forget it at logout so the next member does not see someone else's value
    effect(() => {
      if (!this.auth.token()) this.mineCount.set(null);
    });
  }

  forUser(id: number) {
    return this.http.get<TeacherAvailability>(`/api/users/${id}/availability`);
  }
  saveMine(windows:AvailabilityWindow[]){
    const body: AvailabilityRequest = {windows};
    return this.http.put<AvailabilityRequest>('/api/users/me/availability', body);
  }
}