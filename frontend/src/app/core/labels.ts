import { SkillCategory, SkillLevel, SkillMode , SessionStatus, ReviewTag } from './models/api.models';

export const LEVEL_LABELS: Record<SkillLevel, string> = {
  beginner: 'débutant',
  intermediate: 'intermédiaire',
  advanced: 'avancé',
};

export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  tech: 'Code',
  design: 'Design',
  diy: 'Bricolage',
  languages: 'Langues',
  music_arts: 'Musique',
  daily_life: 'Quotidien',
  academic: 'Études',
  career: 'Carrière',
};

export const MODE_LABELS: Record<SkillMode, string> = {
  online: 'en ligne',
  in_person: 'sur place',
  both: 'en ligne ou sur place',
};


export const STATUS_LABELS: Record<SessionStatus, string> = {
  pending: 'En attente',
  accepted: 'Confirmée',
  declined: 'Refusée',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

export const TAG_LABELS: Record<ReviewTag, string> = {
  clear_explanations: 'Explications claires',
  patient: 'Patience',
  well_prepared: 'Session bien préparée',
  friendly: 'Convivialité',
  flexible: 'Flexibilité',
  practical: 'Exemples concrets',
};