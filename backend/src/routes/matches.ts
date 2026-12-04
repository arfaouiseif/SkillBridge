import { Router } from 'express';
import { z } from 'zod';
import { findMatches } from '../matching';
import { toPublicUserResponse } from '../user';
import { validationError } from '../validation';
import { requireAuth } from '../middleware/auth';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const matchesRouter = Router();

matchesRouter.use(requireAuth);

matchesRouter.get('/', async (req, res) => {
  const userId = res.locals.userId as number;

  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json(validationError(parsed.error));
    return;
  }
  const { limit } = parsed.data;

  const matches = (await findMatches(userId)).map(
    ({ candidate, theyTeachMe, iTeachThem, score }) => ({
      user: toPublicUserResponse(candidate),
      score,
      theyTeachMe,
      iTeachThem,
    }),
  );

  // Best score first (ties sorted by name so the order is stable)
  matches.sort((a, b) => b.score - a.score || a.user.name.localeCompare(b.user.name));

  res.json(matches.slice(0, limit));
});