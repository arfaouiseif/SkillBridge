import { Prisma } from '@prisma/client';
import sharp from 'sharp';

export const AVATAR_SIZE = 256;
const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'];

export class InvalidImageError extends Error {}

// Validates the uploaded image and turns it into a 256x256 WebP (metadata removed)
export async function processAvatar(input: Buffer): Promise<Buffer> {
  try {
    // The pixel limit protects the server from "decompression bombs" (tiny files that unpack to huge images)
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!format || !ALLOWED_FORMATS.includes(format)) {
      throw new InvalidImageError('Only JPEG, PNG and WebP images are accepted');
    }
    return await image
      .rotate() // applies the orientation stored by phone cameras
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (error) {
    if (error instanceof InvalidImageError) throw error;
    throw new InvalidImageError('The file is not a valid image');
  }
}

// The URL of a member's picture, or null if they have none.
// The version changes with the picture, so browsers can cache it for a long time.
export function avatarUrl(userId: number, avatarUpdatedAt: Date | null): string | null {
  return avatarUpdatedAt ? `/api/users/${userId}/avatar?v=${avatarUpdatedAt.getTime()}` : null;
}

// What to load, and how to format it, for a member shown in a list (session, review, conversation...)
export const userSummarySelect = {
  id: true,
  name: true,
  avatarUpdatedAt: true,
} satisfies Prisma.UserSelect;

export function toUserSummary(user: { id: number; name: string; avatarUpdatedAt: Date | null }) {
  return { id: user.id, name: user.name, avatarUrl: avatarUrl(user.id, user.avatarUpdatedAt) };
}