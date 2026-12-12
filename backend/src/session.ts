import { Prisma } from '@prisma/client';
import { toUserSummary, userSummarySelect } from './avatar';

// Load the teacher, the learner, the skill and (only its id) the review of each session
export const sessionInclude = {
  teacher: { select: userSummarySelect },
  learner: { select: userSummarySelect },
  skill: true,
  review: { select: { id: true } },
} satisfies Prisma.SessionInclude;

export type SessionWithRelations = Prisma.SessionGetPayload<{ include: typeof sessionInclude }>;

// The `Session` format from openapi.yaml
export function toSessionResponse(s: SessionWithRelations) {
  return {
    id: s.id,
    teacher: toUserSummary(s.teacher),
    learner: toUserSummary(s.learner),
    skill: { id: s.skill.id, name: s.skill.name, category: s.skill.category },
    startAt: s.startAt.toISOString(),
    endAt: s.endAt.toISOString(),
    status: s.status,
    message: s.message,
    meetingLink: s.meetingLink,
    createdAt: s.createdAt.toISOString(),
    hasReview: s.review !== null,
  };
}