import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { RecommendedUser } from '../../core/models/api.models';
import { Recommendations } from '../../core/recommendations';
import { Rating } from '../rating/rating';
import { Avatar } from '../avatar/avatar';

@Component({
  imports: [RouterLink, Rating, Avatar],
  selector: 'app-for-you',
  styleUrl: './for-you.css',
  templateUrl: './for-you.html',
})
export class ForYou {
  private api = inject(Recommendations);

  /** How many members to show (the API accepts 1 to 50). */
  readonly limit = input(5);

  protected readonly items = signal<RecommendedUser[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.items().map((r) => ({
      user: r.user,
      score: r.score,
      teaches: r.user.skills
        .filter((s) => s.type === 'teach' && s.skill)
        .map((s) => s.skill!.name)
        .slice(0, 3)
        .join(', '),
    })),
  );

  constructor() {
    toObservable(this.limit)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((limit) =>
          this.api.forYou(limit).pipe(
            catchError(() => {
              this.error.set('Impossible de charger tes recommandations.');
              return of([] as RecommendedUser[]);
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