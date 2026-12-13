import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { LEVEL_LABELS } from '../../core/labels';
import { Skill, TopTeacher } from '../../core/models/api.models';
import { Recommendations } from '../../core/recommendations';
import { Rating } from '../rating/rating';
import { Avatar } from '../avatar/avatar';

@Component({
  imports: [RouterLink, Rating, Avatar],
  selector: 'app-top-teachers',
  styleUrl: './top-teachers.css',
  templateUrl: './top-teachers.html',
})
export class TopTeachers {
  private api = inject(Recommendations);

  readonly skill = input.required<Skill>();

  protected readonly items = signal<TopTeacher[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.items().map((t, i) => {
      const entry = t.user.skills.find((s) => s.type === 'teach' && s.skillId === this.skill().id);
      return { rank: i + 1, user: t.user, level: entry ? LEVEL_LABELS[entry.level] : null };
    }),
  );

  constructor() {
    toObservable(this.skill)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.items.set([]);
        }),
        switchMap((skill) =>
          this.api.topTeachers(skill.id).pipe(
            catchError(() => {
              this.error.set('Impossible de charger le classement.');
              return of([] as TopTeacher[]);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((list) => {
        this.items.set(list);
        this.loading.set(false);
      });
  }
}