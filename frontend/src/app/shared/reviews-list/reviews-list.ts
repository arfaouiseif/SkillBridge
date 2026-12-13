import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, tap } from 'rxjs';
import { TAG_LABELS } from '../../core/labels';
import { Review } from '../../core/models/api.models';
import { Reviews } from '../../core/reviews';
import { Avatar } from '../avatar/avatar';

@Component({
  imports: [Avatar],
  selector: 'app-reviews-list',
  styleUrl: './reviews-list.css',
  templateUrl: './reviews-list.html',
})
export class ReviewsList {
  private reviewsApi = inject(Reviews);

  readonly userId = input.required<number>();

  protected readonly tagLabels = TAG_LABELS;
  protected readonly items = signal<Review[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly hasMore = computed(() => this.items().length < this.total());

  constructor() {
    toObservable(this.userId)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.items.set([]);
          this.total.set(0);
          this.page.set(1);
        }),
        switchMap((id) =>
          this.reviewsApi.forUser(id, 1).pipe(
            catchError(() => {
              this.error.set('Impossible de charger les avis.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((res) => {
        if (res) {
          this.items.set(res.items);
          this.total.set(res.total);
        }
        this.loading.set(false);
      });
  }

  protected loadMore() {
    if (this.loadingMore()) return;
    const next = this.page() + 1;
    this.loadingMore.set(true);
    this.reviewsApi.forUser(this.userId(), next).subscribe({
      next: (res) => {
        this.items.update((list) => [...list, ...res.items]);
        this.total.set(res.total);
        this.page.set(next);
        this.loadingMore.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger plus d’avis.');
        this.loadingMore.set(false);
      },
    });
  }
}