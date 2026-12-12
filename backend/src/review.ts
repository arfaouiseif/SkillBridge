import { Prisma } from '@prisma/client';
import { toUserSummary, userSummarySelect } from './avatar';

// Load the learner and, through the session, the skill
export const reviewInclude = {
  learner: { select: userSummarySelect },
  session: { select: { skill: true } },
} satisfies Prisma.ReviewInclude;

export type ReviewWithRelations = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>;

// The `Review` format from openapi.yaml
export function toReviewResponse(r: ReviewWithRelations) {
  return {
    id: r.id,
    sessionId: r.sessionId,
    rating: r.rating,
    comment: r.comment,
    tags: r.tags,
    createdAt: r.createdAt.toISOString(),
    learner: toUserSummary(r.learner),
    skill: {
      id: r.session.skill.id,
      name: r.session.skill.name,
      category: r.session.skill.category,
    },
  };
}