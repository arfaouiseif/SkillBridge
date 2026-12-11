// Cleans a name typed by a user: composed Unicode, straight apostrophes, single spaces, trimmed
export function cleanSkillName(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// The form used to detect duplicates and to search: no accents, lower case
export function normalizeSkillName(raw: string): string {
  return cleanSkillName(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Letters (any alphabet), digits, spaces and a few symbols: "C++", "Node.js", "Photoshop"
export const SKILL_NAME_REGEX = /^[\p{L}\p{M}\p{N} +#.\-'/]+$/u;

// A short starting list: extend it with the words you want to refuse
const BLOCKED_WORDS = new Set(['porn', 'porno', 'xxx', 'nude', 'escort', 'casino','sex','fuck']);

// Compares whole words, so a harmless name that merely contains a blocked sequence is not refused
export function containsBlockedWord(normalizedName: string): boolean {
  return normalizedName.split(/[^\p{L}\p{N}]+/u).some((word) => BLOCKED_WORDS.has(word));
}