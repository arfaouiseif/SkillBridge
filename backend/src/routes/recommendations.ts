import { Router } from 'express';
import { z } from 'zod';
import { findMatches } from '../matching';
import { prisma } from '../prisma';
import { weightedRating } from '../rating';
import { toPublicUserResponse, userInclude } from '../user';
import { validationError } from '../validation';
import { requireAuth } from '../middleware/auth';

const topTeachersQuerySchema = z.object({
  skill: z.coerce.number().int(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const forYouQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const recommendationsRouter = Router();

recommendationsRouter.use(requireAuth);

// Top-rated teachers of a skill
recommendationsRouter.get('/top-teachers', async (req, res) => {
  const userId = res.locals.userId as number;

  const parsed = topTeachersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json(validationError(parsed.error));
    return;
  }
  const { skill: skillId, limit } = parsed.data;

  const skill = await prisma.skill.findUnique({ where: { id: skillId }, select: { id: true } });
  if (!skill) {
    res.status(404).json({ message: 'Skill not found' });
    return;
  }

  const teachers = await prisma.user.findMany({
    where: { id: { not: userId }, skills: { some: { type: 'teach', skillId } } },
    include: userInclude,
  });

  const ranked = teachers
    .map((user) => ({ user, weighted: weightedRating(user.ratingSum, user.ratingCount) }))
    .sort(
      (a, b) =>
        b.weighted - a.weighted ||
        b.user.ratingCount - a.user.ratingCount ||
        a.user.name.localeCompare(b.user.name),
    )
    .slice(0, limit);

  res.json(
    ranked.map(({ user, weighted }) => ({
      user: toPublicUserResponse(user),
      score: Math.round(weighted * 10) / 10,
    })),
  );
});

// Recommended users: my matches, re-ranked with reputation and availability
recommendationsRouter.get('/for-you', async (req, res) => {
  const userId = res.locals.userId as number;

  const parsed = forYouQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json(validationError(parsed.error));
    return;
  }
  const { limit } = parsed.data;

  const matches = await findMatches(userId);

  // Which candidates have at least one weekly availability window?
  const withWindows = await prisma.availability.findMany({
    where: { teacherId: { in: matches.map((m) => m.candidate.id) } },
    select: { teacherId: true },
    distinct: ['teacherId'],
  });
  const available = new Set(withWindows.map((a) => a.teacherId));

  const recommended = matches.map(({ candidate, score: matchScore }) => {
    const ratingScore =
      ((weightedRating(candidate.ratingSum, candidate.ratingCount) - 1) / 4) * 100;
    const availabilityScore = available.has(candidate.id) ? 100 : 0;

    return {
      user: toPublicUserResponse(candidate),
      score: Math.round(0.6 * matchScore + 0.3 * ratingScore + 0.1 * availabilityScore),
      matchScore,
    };
  });

  // Best first (ties: better match score, then name)
  recommended.sort(
    (a, b) =>
      b.score - a.score ||
      b.matchScore - a.matchScore ||
      a.user.name.localeCompare(b.user.name),
  );

  res.json(recommended.slice(0, limit));
});