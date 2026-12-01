// Spots names that are the same person written slightly differently,
// e.g. "Harry Potter", "hary potter", "Harry Poter", "The Rock" / "Rock".

export function normalizeName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents: "Beyoncé" → "beyonce"
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ') // drop punctuation: "Dr. Seuss" → "dr  seuss"
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, ''); // "The Grinch" → "grinch"
}

// Tidies what the player typed, for storing: trims and collapses spaces.
export function cleanName(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

// Number of typos between two strings: a missing, extra, wrong, or swapped letter each count as one.
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); // swapped letters: "Sherk" → "Shrek"
      }
    }
  }
  return d[a.length][b.length];
}

// How many typos to forgive: none for short names ("Bart" vs "Bert" are different people).
function allowedTypos(length: number): number {
  if (length <= 4) return 0;
  if (length <= 8) return 1;
  if (length <= 15) return 2;
  return 3;
}

export function isExactDuplicate(a: string, b: string): boolean {
  const x = normalizeName(a);
  const y = normalizeName(b);
  return x === y || x.replace(/ /g, '') === y.replace(/ /g, '');
}

export function isSimilar(a: string, b: string): boolean {
  if (isExactDuplicate(a, b)) return true;
  const x = normalizeName(a).replace(/ /g, '');
  const y = normalizeName(b).replace(/ /g, '');
  const limit = allowedTypos(Math.min(x.length, y.length));
  if (limit === 0 || Math.abs(x.length - y.length) > limit) return false;
  return editDistance(x, y) <= limit;
}
