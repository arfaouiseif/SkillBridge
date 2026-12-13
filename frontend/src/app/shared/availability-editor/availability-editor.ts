import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { Auth } from '../../core/auth';
import { Availability } from '../../core/availability';
import { ApiError, AvailabilityWindow } from '../../core/models/api.models';

interface Row {
  id: number;
  weekday: number;
  startTime: string;
  endTime: string;
}

const DAYS = [
  { n: 1, label: 'Lundi' },
  { n: 2, label: 'Mardi' },
  { n: 3, label: 'Mercredi' },
  { n: 4, label: 'Jeudi' },
  { n: 5, label: 'Vendredi' },
  { n: 6, label: 'Samedi' },
  { n: 7, label: 'Dimanche' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toTime = (min: number) => (min >= 1439 ? '23:59' : `${pad(Math.floor(min / 60))}:${pad(min % 60)}`);

const START_TIMES = Array.from({ length: 48 }, (_, i) => toTime(i * 30));
const END_TIMES = [...START_TIMES.slice(1), '23:59'];

/** Keep a value that is valid for the API but not on the half-hour grid (for example 18:15). */
function withValue(list: string[], value: string) {
  return list.includes(value) ? list : [...list, value].sort();
}

@Component({
  selector: 'app-availability-editor',
  styleUrl: './availability-editor.css',
  templateUrl: './availability-editor.html',
})
export class AvailabilityEditor {
  private api = inject(Availability);
  private auth = inject(Auth);
  private nextId = 1;

  protected readonly rows = signal<Row[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly view = computed(() =>
    DAYS.map((day) => ({
      ...day,
      rows: this.rows()
        .filter((r) => r.weekday === day.n)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    })),
  );

  /** Problems by row id: end before start, or overlap with another window of the same day. */
  protected readonly problems = computed(() => {
    const out = new Map<number, string>();
    for (const day of this.view()) {
      let previousEnd = '';
      for (const r of day.rows) {
        if (r.endTime <= r.startTime) {
          out.set(r.id, 'La fin doit être après le début.');
          continue;
        }
        if (previousEnd && r.startTime < previousEnd) out.set(r.id, 'Cette plage chevauche une autre.');
        if (r.endTime > previousEnd) previousEnd = r.endTime;
      }
    }
    return out;
  });

  protected readonly valid = computed(() => this.problems().size === 0);

  constructor() {
    // The signed-in member's id comes from the auth service (loaded by the navbar / profile page)
    toObservable(computed(() => this.auth.user()?.id))
      .pipe(
        filter((id): id is number => id !== undefined),
        take(1),
        switchMap((id) => this.api.forUser(id)),
      )
      .subscribe({
        next: (res) => {
          this.setRows(res.windows);
          this.loading.set(false);
        },
        error: () => {
          this.loadError.set('Impossible de charger tes disponibilités.');
          this.loading.set(false);
        },
      });
  }

  protected startOptions(value: string) {
    return withValue(START_TIMES, value);
  }

  protected endOptions(value: string) {
    return withValue(END_TIMES, value);
  }

  protected add(weekday: number) {
    const sameDay = this.rows().filter((r) => r.weekday === weekday);
    const lastEnd = sameDay.reduce((max, r) => (r.endTime > max ? r.endTime : max), '');
    const start = lastEnd ? toMinutes(lastEnd) : toMinutes('18:00');
    const end = Math.min(start + 120, 1439);
    if (start >= end) return;
    this.rows.update((list) => [
      ...list,
      { id: this.nextId++, weekday, startTime: toTime(start), endTime: toTime(end) },
    ]);
    this.saved.set(false);
  }

  protected remove(id: number) {
    this.rows.update((list) => list.filter((r) => r.id !== id));
    this.saved.set(false);
  }

  protected change(id: number, field: 'startTime' | 'endTime', value: string) {
    this.rows.update((list) => list.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
    this.saved.set(false);
  }

  protected save() {
    if (!this.valid() || this.saving()) return;
    this.saving.set(true);
    this.saved.set(false);
    this.error.set(null);

    const windows = this.rows().map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime }));

    this.api.saveMine(windows).subscribe({
      next: (res) => {
        this.setRows(res.windows);
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (err: HttpErrorResponse) => {
        const api = err.error as ApiError | null;
        const details = api?.details?.map((d) => d.message).join(' · ');
        this.error.set(details || api?.message || 'Impossible d’enregistrer pour le moment.');
        this.saving.set(false);
      },
    });
  }

  private setRows(windows: AvailabilityWindow[]) {
    this.api.mineCount.set(windows.length);
    this.rows.set(windows.map((w) => ({ id: this.nextId++, ...w })));
  }
}