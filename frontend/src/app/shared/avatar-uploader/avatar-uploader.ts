import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Auth } from '../../core/auth';
import { ApiError } from '../../core/models/api.models';
import { Avatar } from '../avatar/avatar';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

@Component({
  imports: [Avatar],
  selector: 'app-avatar-uploader',
  styleUrl: './avatar-uploader.css',
  templateUrl: './avatar-uploader.html',
})
export class AvatarUploader {
  protected auth = inject(Auth);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  protected onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // lets the member pick the same file again later
    if (!file) return;

    this.message.set(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      this.error.set('Format non accepté : choisis une image JPEG, PNG ou WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.error.set('Image trop lourde : 2 Mo maximum.');
      return;
    }

    this.busy.set(true);
    this.error.set(null);
    this.auth.uploadAvatar(file).subscribe({
      next: () => {
        this.busy.set(false);
        this.message.set('Photo mise à jour.');
      },
      error: (err: HttpErrorResponse) => this.fail(err, 'Impossible d’envoyer la photo pour le moment.'),
    });
  }

  protected remove() {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    this.auth.removeAvatar().subscribe({
      next: () => {
        this.busy.set(false);
        this.message.set('Photo retirée.');
      },
      error: (err: HttpErrorResponse) => this.fail(err, 'Impossible de retirer la photo pour le moment.'),
    });
  }

  private fail(err: HttpErrorResponse, fallback: string) {
    this.error.set(
      err.status === 413
        ? 'Image trop lourde : 2 Mo maximum.'
        : ((err.error as ApiError | null)?.message ?? fallback),
    );
    this.busy.set(false);
  }
}