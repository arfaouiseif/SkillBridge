import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import {
  SKILL_NAME_REGEX,
  cleanSkillName,
  containsBlockedWord,
  normalizeSkillName,
} from '../skills';
import { validationError } from '../validation';
import { requireAuth } from '../middleware/auth';

const CATEGORIES = [
  'tech',
  'design',
  'languages',
  'diy',
  'daily_life',
  'academic',
  'music_arts',
  'career',
] as const;

// Creations allowed per member in any 24 hours (SKILL_DAILY_LIMIT lets you lower it for tests)
const DAILY_LIMIT = Number(process.env.SKILL_DAILY_LIMIT) || 10;

// Only these fields are ever returned
const skillSelect = { id: true, name: true, category: true } satisfies Prisma.SkillSelect;

const querySchema = z.object({
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const createSkillSchema = z.object({
  name: z
    .string()
    .transform(cleanSkillName)
    .pipe(
      z
        .string()
        .min(2)
        .max(40)
        .regex(SKILL_NAME_REGEX, "Only letters, digits, spaces and + # . - ' / are allowed")
        .refine((name) => /[\p{L}\p{N}]/u.test(name), 'Must contain a letter or a digit'),
    ),
  category: z.enum(CATEGORIES),
});

export const skillsRouter = Router();

// The catalogue: public, searchable without caring about case or accents
skillsRouter.get('/', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json(validationError(parsed.error));
    return;
  }
  const { category, q, limit } = parsed.data;

  const where: Prisma.SkillWhereInput = {};
  if (category) where.category = category;
  if (q) where.normalizedName = { contains: normalizeSkillName(q) };

  const skills = await prisma.skill.findMany({
    where,
    select: skillSelect,
    orderBy: { name: 'asc' },
    take: limit,
  });
  res.json(skills);
});

// Add a custom skill (signed-in members only)
skillsRouter.post('/', requireAuth, async (req, res) => {
  const userId = res.locals.userId as number;

  const parsed = createSkillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json(validationError(parsed.error));
    return;
  }
  const { name, category } = parsed.data;
  const normalizedName = normalizeSkillName(name);

  if (containsBlockedWord(normalizedName)) {
    res.status(400).json({ message: 'This skill name is not allowed' });
    return;
  }

  // An equivalent skill already exists: return it as it is
  const existing = await prisma.skill.findFirst({ where: { normalizedName }, select: skillSelect });
  if (existing) {
    res.status(200).json(existing);
    return;
  }

  // Daily cap (only creations count)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const createdRecently = await prisma.skill.count({
    where: { createdById: userId, createdAt: { gte: since } },
  });
  if (createdRecently >= DAILY_LIMIT) {
    res.status(429).json({ message: `You can add at most ${DAILY_LIMIT} skills per day` });
    return;
  }

  try {
    const skill = await prisma.skill.create({
      data: { name, normalizedName, category, createdById: userId },
      select: skillSelect,
    });
    res.status(201).json(skill);
  } catch (error) {
    // Two members created the same skill at the same moment: the database refused the duplicate
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const raced = await prisma.skill.findUnique({ where: { normalizedName }, select: skillSelect });
      if (raced) {
        res.status(200).json(raced);
        return;
      }
    }
    throw error;
  }
});