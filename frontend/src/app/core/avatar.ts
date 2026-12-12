// Backgrounds with enough contrast for light text (all above 4.5:1 on the initials)
export const AVATAR_COLORS = ['#12295A', '#27696A', '#C2412B', '#8A6516', '#5A6376'];

/** "Seifeddine Arfaoui" -> "SA", "Seif" -> "SE", "" -> "?" */
export function initialsOf(name: string): string {
  const words = name.trim().split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return '?';
  const chars = (word: string) => Array.from(word);
  const first = chars(words[0])[0];
  const second = words.length > 1 ? chars(words[words.length - 1])[0] : (chars(words[0])[1] ?? '');
  return (first + second).toUpperCase();
}

/** Same name, same colour, every time. */
export function colorFor(name: string): string {
  let hash = 0;
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}