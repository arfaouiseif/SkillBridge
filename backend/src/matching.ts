import { SkillCategory } from '@prisma/client';
import { prisma } from './prisma';
import { UserWithSkills, userInclude } from './user';

// Score from 0 to 100, as defined in docs/openapi.yaml:
// the average of two percentages, where a side counts as 0 if its total is 0.
export function computeScore(
  theyTeachMeCount: number,
  myLearnTotal: number,
  iTeachThemCount: number,
  myTeachTotal: number,
): number {
  const learnSide = myLearnTotal > 0 ? theyTeachMeCount / myLearnTotal : 0;
  const teachSide = myTeachTotal > 0 ? iTeachThemCount / myTeachTotal : 0;
  return Math.round(((learnSide + teachSide) / 2) * 100);
}

export interface SkillSummary {
  id: number;
  name: string;
  category: SkillCategory;
}

// Only the fields of the `Skill` format from openapi.yaml
function toSkillSummary(skill: SkillSummary): SkillSummary {
  return { id: skill.id, name: skill.name, category: skill.category };
}

export interface MatchResult {
  candidate: UserWithSkills;
  theyTeachMe: SkillSummary[];
  iTeachThem: SkillSummary[];
  score: number;
}

// Every user who overlaps with me in at least one direction, with their match score
export async function findMatches(userId: number): Promise<MatchResult[]> {
  // My own skills
  const mySkills = await prisma.userSkill.findMany({ where: { userId } });
  const myTeach = new Set(mySkills.filter((s) => s.type === 'teach').map((s) => s.skillId));
  const myLearn = new Set(mySkills.filter((s) => s.type === 'learn').map((s) => s.skillId));

  // Users who overlap with me in at least one direction
  const candidates = await prisma.user.findMany({
    where: {
      id: { not: userId },
      OR: [
        { skills: { some: { type: 'teach', skillId: { in: [...myLearn] } } } },
        { skills: { some: { type: 'learn', skillId: { in: [...myTeach] } } } },
      ],
    },
    include: userInclude,
  });

  // Count the overlaps and compute the score
  return candidates.map((candidate) => {
    const theyTeachMe = candidate.skills
      .filter((s) => s.type === 'teach' && myLearn.has(s.skillId))
      .map((s) => toSkillSummary(s.skill));
    const iTeachThem = candidate.skills
      .filter((s) => s.type === 'learn' && myTeach.has(s.skillId))
      .map((s) => toSkillSummary(s.skill));

    return {
      candidate,
      theyTeachMe,
      iTeachThem,
      score: computeScore(theyTeachMe.length, myLearn.size, iTeachThem.length, myTeach.size),
    };
  });
}