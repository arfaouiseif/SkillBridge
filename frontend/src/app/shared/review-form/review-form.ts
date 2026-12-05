import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { TAG_LABELS } from '../../core/labels';
import { ApiError, Review, ReviewTag } from '../../core/models/api.models';
import { Reviews } from '../../core/reviews';

const MAX_TAGS = 4;

@Component({
  selector: 'app-review-form',
  styleUrl: './review-form.css',
  templateUrl: './review-form.html',
})
export class ReviewForm {
  private reviews = inject(Reviews);

  readonly sessionId = input.required<number>();
  readonly teacherName = input('');
  readonly submitted = output<Review>();
  readonly cancelled = output<void>();

  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly tags = Object.keys(TAG_LABELS) as ReviewTag[];
  protected readonly tagLabels = TAG_LABELS;

  protected readonly rating = signal(0);
  protected readonly comment = signal('');
  protected readonly selectedTags = signal<ReviewTag[]>([]);
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);

  protected isSelected(tag: ReviewTag) {
    return this.selectedTags().includes(tag);
  }

  protected toggleTag(tag: ReviewTag) {
    this.selectedTags.update((list) => {
      if (list.includes(tag)) return list.filter((t) => t !== tag);
      return list.length < MAX_TAGS ? [...list, tag] : list;
    });
  }

  protected tagDisabled(tag: ReviewTag) {
    return !this.isSelected(tag) && this.selectedTags().length >= MAX_TAGS;
  }

  protected submit() {
    if (this.rating() === 0) {
      this.error.set('Choisis une note de 1 à 5.');
      return;
    }
    this.sending.set(true);
    this.error.set(null);

    this.reviews
      .create(this.sessionId(), {
        rating: this.rating(),
        comment: this.comment().trim() || null,
        tags: this.selectedTags(),
      })
      .subscribe({
        next: (review) => {
          this.sending.set(false);
          this.submitted.emit(review);
        },
        error: (err: HttpErrorResponse) => {
          const api = err.error as ApiError | null;
          this.error.set(api?.message ?? 'Impossible d’envoyer ton avis pour le moment.');
          this.sending.set(false);
        },
      });
  }
}