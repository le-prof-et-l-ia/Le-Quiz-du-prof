export function normaliserTexte(
  valeur: string,
  options: { ignorerAccents?: boolean; ignorerCasse?: boolean } = {}
): string {
  let res = valeur.trim().replace(/\s+/g, ' ');
  // Normalise les apostrophes courbes/droites et retire la ponctuation périphérique courante.
  res = res.replace(/[’‘`]/g, "'").replace(/^[.,;:!?«»"()]+|[.,;:!?«»"()]+$/g, '').trim();
  if (options.ignorerCasse !== false) {
    res = res.toLowerCase();
  }
  if (options.ignorerAccents) {
    res = res.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  return res;
}

export function distanceLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) dp[j] = j;
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function creerId(prefixe = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefixe}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefixe}_${Math.random().toString(36).slice(2, 10)}`;
}

export function slugifier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'quiz';
}

export function formaterPin(pin: string): string {
  const clean = pin.replace(/\s+/g, '');
  if (clean.length === 6) {
    return `${clean.slice(0, 3)} ${clean.slice(3)}`;
  }
  return clean;
}
