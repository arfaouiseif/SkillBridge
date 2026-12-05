import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-rating',
  styleUrl: './rating.css',
  templateUrl: './rating.html',
})
export class Rating {
  readonly value = input<number | null>(null);
  readonly count = input(0);
  /** Compact: "★ 4,8" only, for lists. */
  readonly compact = input(false);

  protected readonly text = computed(() => {
    const v = this.value();
    return v === null ? null : v.toFixed(1).replace('.', ',');
  });
}