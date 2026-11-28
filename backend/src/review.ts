import { Prisma } from '@prisma/client';

// Load the learner and, through the session, the skill
export const reviewInclude = {
  learner: { select: { id: true, name: true } },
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
    learner: r.learner,
    skill: {
      id: r.session.skill.id,
      name: r.session.skill.name,
      category: r.session.skill.category,
    },
  };
}