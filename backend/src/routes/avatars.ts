import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';
import { InvalidImageError, avatarUrl, processAvatar } from '../avatar';
import { prisma } from '../prisma';
import { requireAuth } from '../middleware/auth';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

// The uploaded file is kept in memory (it is small) and never written to disk as it came
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

// Reads the "avatar" field, turning upload problems into clean JSON errors
function receiveAvatar(req: Request, res: Response, next: NextFunction): void {
  upload.single('avatar')(req, res, (error?: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ message: 'The image must be 2 MB or smaller' });
        return;
      }
      res.status(400).json({ message: 'Invalid upload: send one image in the "avatar" field' });
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
}

export const avatarsRouter = Router();

// A member's picture. Public: an <img> tag cannot send a token.
avatarsRouter.get('/:id/avatar', async (req, res) => {
  const id = Number(req.params.id);
  const avatar = Number.isInteger(id) ? await prisma.avatar.findUnique({ where: { userId: id } }) : null;

  if (!avatar) {
    res.status(404).json({ message: 'This member has no picture' });
    return;
  }

  res.set({
    'Content-Type': 'image/webp',
    // The URL contains a version, so the browser may keep the picture for a year
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(Buffer.from(avatar.data));
});

// Set or replace my picture
avatarsRouter.put('/me/avatar', requireAuth, receiveAvatar, async (req, res) => {
  const userId = res.locals.userId as number;

  if (!req.file) {
    res.status(400).json({ message: 'Send an image in the "avatar" field' });
    return;
  }

  let image: Buffer;
  try {
    image = await processAvatar(req.file.buffer);
  } catch (error) {
    if (error instanceof InvalidImageError) {
      res.status(400).json({ message: error.message });
      return;
    }
    throw error;
  }

  // Save the picture and its version date together
  const now = new Date();
  const data = new Uint8Array(image);
  await prisma.$transaction([
    prisma.avatar.upsert({ where: { userId }, update: { data }, create: { userId, data } }),
    prisma.user.update({ where: { id: userId }, data: { avatarUpdatedAt: now } }),
  ]);

  res.json({ avatarUrl: avatarUrl(userId, now) });
});

// Remove my picture
avatarsRouter.delete('/me/avatar', requireAuth, async (_req, res) => {
  const userId = res.locals.userId as number;

  await prisma.$transaction([
    prisma.avatar.deleteMany({ where: { userId } }),
    prisma.user.update({ where: { id: userId }, data: { avatarUpdatedAt: null } }),
  ]);

  res.status(204).end();
});