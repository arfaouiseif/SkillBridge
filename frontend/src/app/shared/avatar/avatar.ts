import { Component, computed, input, signal } from '@angular/core';
import { colorFor, initialsOf } from '../../core/avatar';

/** Profile picture, or coloured initials when the member has none (or the picture fails to load). */
@Component({
  selector: 'app-avatar',
  styleUrl: './avatar.css',
  templateUrl: './avatar.html',
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.4',
  },
})
export class Avatar {
  readonly name = input('');
  readonly url = input<string | null | undefined>(null);
  readonly size = input(40);

  private readonly failedUrl = signal<string | null>(null);

  protected readonly showImage = computed(() => {
    const url = this.url();
    return !!url && this.failedUrl() !== url;
  });
  protected readonly initials = computed(() => initialsOf(this.name()));
  protected readonly color = computed(() => colorFor(this.name()));

  protected onError() {
    this.failedUrl.set(this.url() ?? null);
  }
}