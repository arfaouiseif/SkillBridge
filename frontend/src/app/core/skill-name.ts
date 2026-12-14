/** Name rules of POST /skills: spaces collapsed, 2 to 40 characters, letters, digits and + # . - ' / only. */

/** Trim, collapse spaces, and turn typographic apostrophes into plain ones. */
export function cleanSkillName(raw: string): string {
  return raw.replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ');
}

/** A French message when the name breaks a rule, null when it is fine (the server stays the final judge). */
export function skillNameError(raw: string): string | null {
  const name = cleanSkillName(raw);
  if (name.length < 2) return 'Au moins 2 caractères.';
  if (name.length > 40) return '40 caractères maximum.';
  if (!/^[\p{L}\p{N} +#.\-'/]+$/u.test(name)) return 'Lettres, chiffres et + # . - \' / uniquement.';
  return null;
}

/** Same idea as the server: lower case, no accents, spaces collapsed. */
export function normalizeName(raw: string): string {
  return cleanSkillName(raw).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}