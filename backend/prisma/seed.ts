import { PrismaClient, SkillCategory, SkillLevel, SkillMode, ReviewTag } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { normalizeSkillName } from '../src/skills';

const prisma = new PrismaClient();

const B: SkillLevel = 'beginner';
const I: SkillLevel = 'intermediate';
const A: SkillLevel = 'advanced';

// Skills catalogue, grouped by category (matches the enum in schema.prisma)
const catalogue: Record<SkillCategory, string[]> = {
  tech: ['Python', 'JavaScript', 'Angular', 'Excel', 'Networking', 'Linux', 'Git'],
  design: ['Photoshop', 'Figma', 'Video editing', 'Drawing'],
  languages: ['English', 'French', 'Arabic', 'German', 'Spanish'],
  diy: ['Painting walls', 'Basic plumbing', 'Basic electricity', 'Furniture assembly', 'Tiling'],
  daily_life: ['Cooking', 'Sewing', 'Gardening', 'Bike repair'],
  academic: ['Math', 'Physics', 'Essay writing', 'Study methods'],
  music_arts: ['Guitar', 'Piano', 'Calligraphy', 'Photography'],
  career: ['CV writing', 'Interview prep', 'Public speaking', 'Time management'],
};

type Entry = [string, SkillLevel];

interface SeedUser {
  name: string;
  university: string;
  year: number;
  city: string;
  bio: string;
  teach: Entry[];
  learn: Entry[];
}

// Fake users. Their teach/learn lists are designed to overlap, so matching has results.
const users: SeedUser[] = [
  { name: 'Sarah Ben Ali', university: "SUP'COM", year: 2, city: 'Tunis', bio: 'Design lover, learning to code.', teach: [['Photoshop', A], ['Figma', I]], learn: [['Python', B], ['Angular', B]] },
  { name: 'Karim Trabelsi', university: "SUP'COM", year: 3, city: 'Tunis', bio: 'Python and Linux enthusiast.', teach: [['Python', A], ['Linux', I]], learn: [['Photoshop', B], ['Guitar', B]] },
  { name: 'Amine Gharbi', university: 'ENIT', year: 2, city: 'Tunis', bio: 'I fix and build things around the house.', teach: [['Basic plumbing', A], ['Furniture assembly', A], ['Painting walls', I]], learn: [['Guitar', B], ['English', I]] },
  { name: 'Léa Mansour', university: 'INSAT', year: 3, city: 'Tunis', bio: 'Guitarist, always painting something.', teach: [['Guitar', A], ['Piano', I]], learn: [['Painting walls', B], ['Cooking', B]] },
  { name: 'Yasmine Jlassi', university: 'FST', year: 1, city: 'Tunis', bio: 'Cooking and sewing at home.', teach: [['Cooking', A], ['Sewing', I]], learn: [['English', I], ['Excel', B]] },
  { name: 'Omar Khelifi', university: 'ENIT', year: 4, city: 'Ariana', bio: 'Happy to help with English and maths.', teach: [['English', A], ['Math', I]], learn: [['Basic electricity', B], ['Bike repair', B]] },
  { name: 'Ines Bouazizi', university: 'ESPRIT', year: 2, city: 'Ariana', bio: 'Spreadsheets and productivity.', teach: [['Excel', A], ['Time management', I]], learn: [['Drawing', B], ['Cooking', B]] },
  { name: 'Mehdi Chaabane', university: "SUP'COM", year: 1, city: 'Tunis', bio: 'First-year, loves web dev.', teach: [['JavaScript', I], ['Git', I]], learn: [['Photography', B], ['Public speaking', B]] },
  { name: 'Nour Hamdi', university: 'Université de Carthage', year: 3, city: 'La Marsa', bio: 'French and writing tutor.', teach: [['French', A], ['Essay writing', A]], learn: [['Python', B], ['German', B]] },
  { name: 'Slim Ayari', university: 'ENSI', year: 2, city: 'Manouba', bio: 'Front-end developer in the making.', teach: [['Angular', I], ['JavaScript', A]], learn: [['Figma', B], ['Spanish', B]] },
  { name: 'Rania Dridi', university: 'INSAT', year: 4, city: 'Tunis', bio: 'Physics and maths help.', teach: [['Physics', A], ['Math', A]], learn: [['Gardening', B], ['Piano', B]] },
  { name: 'Youssef Maatoug', university: 'ESSECT', year: 3, city: 'Tunis', bio: 'Career coaching for students.', teach: [['Public speaking', A], ['Interview prep', A], ['CV writing', A]], learn: [['Linux', B], ['Networking', B]] },
  { name: 'Salma Ferchichi', university: 'ENIT', year: 1, city: 'Tunis', bio: 'Sketchbook always with me.', teach: [['Drawing', A], ['Calligraphy', A]], learn: [['JavaScript', B], ['Study methods', B]] },
  { name: 'Hedi Rekik', university: "SUP'COM", year: 2, city: 'Tunis', bio: 'Networks and Linux.', teach: [['Networking', A], ['Linux', A]], learn: [['German', I], ['Video editing', B]] },
  { name: 'Mariem Zouari', university: 'FSEG', year: 3, city: 'Sfax', bio: 'Garden and kitchen person.', teach: [['Gardening', A], ['Cooking', I]], learn: [['French', I], ['Excel', B]] },
  { name: 'Walid Cherif', university: 'ENIT', year: 3, city: 'Tunis', bio: 'Video editing and photography.', teach: [['Video editing', A], ['Photography', A]], learn: [['Math', I], ['Study methods', B]] },
  { name: 'Aya Belhaj', university: 'ISG', year: 2, city: 'Tunis', bio: 'Languages are my thing.', teach: [['German', A], ['Spanish', I]], learn: [['Sewing', B], ['Calligraphy', B]] },
  { name: 'Fedi Naceur', university: 'FST', year: 4, city: 'Bizerte', bio: 'Handy with electricity and bikes.', teach: [['Basic electricity', A], ['Bike repair', A], ['Tiling', I]], learn: [['Python', B], ['Git', B]] },
  { name: 'Hela Sassi', university: "SUP'COM", year: 3, city: 'Tunis', bio: 'Study methods and writing.', teach: [['Study methods', A], ['Essay writing', I]], learn: [['Basic plumbing', B], ['Painting walls', B]] },
  { name: 'Bilel Mejri', university: 'INSAT', year: 1, city: 'Bizerte', bio: 'Spanish speaker and pianist.', teach: [['Spanish', A], ['Piano', A]], learn: [['Public speaking', B], ['Interview prep', B]] },
];

// Practical skills are done in person, the others online
function modeFor(category: SkillCategory): SkillMode {
  return category === 'diy' || category === 'daily_life' ? 'in_person' : 'online';
}

function emailFor(name: string): string {
  const clean = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '.');
  return `${clean}@example.com`;
}
// Creates (or recreates) a conversation between two users.
// In `lines`, 'A' is the first name given and 'B' the second.
// The last `unreadLast` messages are left unread.
async function seedConversation(
  nameA: string,
  nameB: string,
  lines: ['A' | 'B', string][],
  unreadLast = 0,
) {
  const a = await prisma.user.findUniqueOrThrow({ where: { email: emailFor(nameA) } });
  const b = await prisma.user.findUniqueOrThrow({ where: { email: emailFor(nameB) } });
  const [userAId, userBId] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];

  await prisma.conversation.deleteMany({ where: { userAId, userBId } });
  const conversation = await prisma.conversation.create({ data: { userAId, userBId } });

  const now = Date.now();
  const rows = lines.map(([who, body], i) => {
    const createdAt = new Date(now - (lines.length - i) * 10 * 60 * 1000);
    const unread = i >= lines.length - unreadLast;
    return {
      conversationId: conversation.id,
      senderId: who === 'A' ? a.id : b.id,
      body,
      createdAt,
      readAt: unread ? null : createdAt,
    };
  });

  await prisma.message.createMany({ data: rows });
  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: rows[rows.length - 1].createdAt },
  });
}
const DEMO_NOTE = 'Demo session (seed)'; // marks the sessions created by the seed

// A completed session in the past
async function seedCompletedSession(
  learnerName: string,
  teacherName: string,
  skillName: string,
  daysAgo: number,
) {
  const learner = await prisma.user.findUniqueOrThrow({ where: { email: emailFor(learnerName) } });
  const teacher = await prisma.user.findUniqueOrThrow({ where: { email: emailFor(teacherName) } });
  const skill = await prisma.skill.findUniqueOrThrow({ where: { name: skillName } });

  const endAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const startAt = new Date(endAt.getTime() - 60 * 60 * 1000);

  return prisma.session.create({
    data: {
      teacherId: teacher.id,
      learnerId: learner.id,
      skillId: skill.id,
      startAt,
      endAt,
      status: 'completed',
      message: DEMO_NOTE,
    },
  });
}

// A completed session and its review
async function seedReview(
  learnerName: string,
  teacherName: string,
  skillName: string,
  daysAgo: number,
  rating: number,
  comment: string,
  tags: ReviewTag[],
) {
  const session = await seedCompletedSession(learnerName, teacherName, skillName, daysAgo);
  await prisma.review.create({
    data: {
      sessionId: session.id,
      teacherId: session.teacherId,
      learnerId: session.learnerId,
      rating,
      comment,
      tags,
    },
  });
}


async function main() {
  // 1. Skills catalogue
  const skillByName = new Map<string, { id: number; category: SkillCategory }>();
  for (const [category, names] of Object.entries(catalogue) as [SkillCategory, string[]][]) {
    for (const name of names) {
      const skill = await prisma.skill.upsert({
        where: { name },
        update: { category, normalizedName: normalizeSkillName(name) },
        create: { name, category, normalizedName: normalizeSkillName(name) },
      });
      skillByName.set(name, { id: skill.id, category: skill.category });
    }
  }

  // 2. Users and their skills (the same password for all, handy for testing)
  const passwordHash = await bcrypt.hash('Password123!', 10);

  for (const [index, u] of users.entries()) {
    const email = emailFor(u.name);
    const user = await prisma.user.upsert({
      where: { email },
      update: { name: u.name, bio: u.bio, university: u.university, year: u.year, city: u.city },
      create: { name: u.name, email, passwordHash, bio: u.bio, university: u.university, year: u.year, city: u.city },
    });

    const rows = [
      ...u.teach.map(([name, level]) => ({ name, level, type: 'teach' as const })),
      ...u.learn.map(([name, level]) => ({ name, level, type: 'learn' as const })),
    ].map(({ name, level, type }) => {
      const skill = skillByName.get(name);
      if (!skill) throw new Error(`Unknown skill in seed: ${name}`);
      return { userId: user.id, skillId: skill.id, type, level, mode: modeFor(skill.category) };
    });
        // Two weekly windows per user, on different weekdays
    const windows = [
      { weekday: (index % 5) + 1, startMinute: 18 * 60, endMinute: 20 * 60 },
      { weekday: ((index + 2) % 5) + 1, startMinute: 17 * 60, endMinute: 19 * 60 },
    ];
    await prisma.availability.deleteMany({ where: { teacherId: user.id } });
    await prisma.availability.createMany({
      data: windows.map((w) => ({ ...w, teacherId: user.id })),
    });

    await prisma.userSkill.deleteMany({ where: { userId: user.id } });
    await prisma.userSkill.createMany({ data: rows });
  }
    // 3. Demo conversations
  await seedConversation('Sarah Ben Ali', 'Karim Trabelsi', [
    ['A', 'Hi Karim! I saw you teach Python and want to learn Photoshop.'],
    ['B', 'Hi Sarah! Yes, I would love a Photoshop session in exchange.'],
    ['A', 'Perfect. Are you free on Tuesday evening?'],
    ['B', 'Tuesday at 18:00 works for me.'],
  ]);
  await seedConversation(
    'Sarah Ben Ali',
    'Léa Mansour',
    [
      ['B', 'Hello Sarah, do you also do logo design?'],
      ['B', 'I am looking for help with a poster.'],
    ],
    2,
  );
  // 4. Demo completed sessions and reviews
  // Remove the previous demo sessions first (their reviews are removed with them)
  await prisma.session.deleteMany({ where: { message: DEMO_NOTE } });

  await seedReview('Nour Hamdi', 'Karim Trabelsi', 'Python', 21, 5, 'Very clear explanations, I finally understand loops.', ['clear_explanations', 'patient']);
  await seedReview('Fedi Naceur', 'Karim Trabelsi', 'Python', 14, 5, 'Practical and well prepared. We built a small script together.', ['well_prepared', 'practical']);
  await seedReview('Youssef Maatoug', 'Karim Trabelsi', 'Linux', 9, 4, 'Good session, a bit fast at the end.', ['clear_explanations']);

  await seedReview('Hela Sassi', 'Amine Gharbi', 'Basic plumbing', 18, 5, 'Fixed my leaking tap in one hour and showed me how.', ['practical', 'patient']);
  await seedReview('Léa Mansour', 'Amine Gharbi', 'Painting walls', 6, 4, 'Great tips for clean edges.', ['friendly']);

  await seedReview('Karim Trabelsi', 'Léa Mansour', 'Guitar', 16, 5, 'Patient and fun, I played my first song.', ['patient', 'friendly']);
  await seedReview('Amine Gharbi', 'Léa Mansour', 'Guitar', 11, 3, 'Nice person, but the session lacked structure.', []);
  await seedReview('Rania Dridi', 'Léa Mansour', 'Piano', 4, 4, 'Good pace for a beginner.', ['flexible']);

  await seedReview('Youssef Maatoug', 'Hedi Rekik', 'Networking', 12, 5, 'Excellent explanation of subnetting.', ['clear_explanations', 'well_prepared']);

  await seedReview('Ines Bouazizi', 'Yasmine Jlassi', 'Cooking', 20, 5, 'Delicious and easy to follow.', ['friendly', 'practical']);
  await seedReview('Léa Mansour', 'Yasmine Jlassi', 'Cooking', 8, 4, 'Lots of good tricks.', ['practical']);
  await seedReview('Aya Belhaj', 'Yasmine Jlassi', 'Sewing', 3, 5, 'Taught me to sew a button and hem trousers.', ['patient', 'practical']);

  await seedReview('Sarah Ben Ali', 'Slim Ayari', 'Angular', 13, 5, 'Made components and routing easy to understand.', ['clear_explanations', 'well_prepared']);
  await seedReview('Salma Ferchichi', 'Slim Ayari', 'JavaScript', 7, 4, 'Helpful, a few more examples would be nice.', ['flexible']);

  await seedReview('Mariem Zouari', 'Nour Hamdi', 'French', 5, 4, 'Clear and encouraging.', ['friendly']);

  // A completed session that Sarah has NOT reviewed yet: it lets you test the review itself
  await seedCompletedSession('Sarah Ben Ali', 'Karim Trabelsi', 'Python', 2);

  // Recompute every user's totals from the reviews table (also repairs them if they drift)
  const stats = await prisma.review.groupBy({
    by: ['teacherId'],
    _sum: { rating: true },
    _count: { _all: true },
  });
  await prisma.user.updateMany({ data: { ratingSum: 0, ratingCount: 0 } });
  for (const stat of stats) {
    await prisma.user.update({
      where: { id: stat.teacherId },
      data: { ratingSum: stat._sum.rating ?? 0, ratingCount: stat._count._all },
    });
  }
  console.log(`Seeded ${skillByName.size} skills and ${users.length} users.`);
}

main()

  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());