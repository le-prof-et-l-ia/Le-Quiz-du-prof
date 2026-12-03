import { useMemo } from 'react';
import { COULEURS_EQUIPES } from '../types';

export const PALETTE_CHOIX = [
  { bg: '#dc4537', ring: 'ring-red-300', label: 'Triangle' },
  { bg: '#2563eb', ring: 'ring-blue-300', label: 'Losange' },
  { bg: '#d97706', ring: 'ring-amber-300', label: 'Cercle' },
  { bg: '#15803d', ring: 'ring-emerald-300', label: 'Carré' },
  { bg: '#7c3aed', ring: 'ring-violet-300', label: 'Pentagone' },
  { bg: '#0d9488', ring: 'ring-teal-300', label: 'Hexagone' },
];

export function FormeChoix({ index, className = 'h-5 w-5' }: { index: number; className?: string }) {
  const idx = index % 6;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      {idx === 0 && <polygon points="12,3 22,20 2,20" />}
      {idx === 1 && <polygon points="12,2 22,12 12,22 2,12" />}
      {idx === 2 && <circle cx="12" cy="12" r="9" />}
      {idx === 3 && <rect x="4" y="4" width="16" height="16" rx="2" />}
      {idx === 4 && <polygon points="12,2 21,9 18,21 6,21 3,9" />}
      {idx === 5 && <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" />}
    </svg>
  );
}

export function TimerRing({ remaining, total }: { remaining: number; total: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const stroke = remaining <= 5 ? '#f87171' : remaining <= Math.ceil(total / 3) ? '#fbbf24' : '#6ee7b7';

  return (
    <div
      className={`relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 ${remaining <= 5 && remaining > 0 ? 'animate-pulse' : ''}`}
      role="timer"
      aria-label={`${remaining} secondes restantes`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="rgba(7,22,24,0.65)" stroke="rgba(255,255,255,0.16)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          style={{ transition: 'stroke-dashoffset 0.9s linear, stroke 0.3s' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-2xl font-extrabold text-white sm:text-3xl">
        {remaining}
      </span>
    </div>
  );
}

export function BadgeEquipe({ teamIndex, nom }: { teamIndex: number | null; nom?: string }) {
  if (teamIndex === null || teamIndex < 0) return null;
  const info = COULEURS_EQUIPES[teamIndex % COULEURS_EQUIPES.length];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-xs"
      style={{ backgroundColor: info.bg }}
    >
      {nom || info.nom}
    </span>
  );
}

export function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: `${((i * 19) % 25) / 10}s`,
        color: ['#fbbf24', '#34d399', '#60a5fa', '#f87171', '#c084fc'][i % 5],
        size: 8 + (i % 6),
      })),
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-10" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece rounded-xs"
          style={{
            left: p.left,
            animationDelay: p.delay,
            backgroundColor: p.color,
            width: `${p.size}px`,
            height: `${Math.round(p.size * 0.6)}px`,
          }}
        />
      ))}
    </div>
  );
}

const SERVER_KEY = 'le-quiz-du-prof-server-url';
const DEFAULT_SERVER_URL = (import.meta.env.VITE_DEFAULT_SERVER_URL || '').trim().replace(/\/$/, '');

export function aServeurParDefaut(): boolean {
  return Boolean(DEFAULT_SERVER_URL);
}

export function lireUrlServeur(): string {
  try {
    return localStorage.getItem(SERVER_KEY) || '';
  } catch {
    return '';
  }
}

export function sauvegarderUrlServeur(url: string): void {
  try {
    const clean = url.trim().replace(/\/$/, '');
    if (clean) localStorage.setItem(SERVER_KEY, clean);
    else localStorage.removeItem(SERVER_KEY);
  } catch {
    // Ignore
  }
}

/** Construit les adresses HTTP et WebSocket vers le Worker local (via Vite) ou un Worker Cloudflare externe. */
export function resoudreEndpointsServeur(urlPersonnalisee?: string): { httpBase: string; wsBase: string } {
  const saisie = (urlPersonnalisee ?? lireUrlServeur()).trim().replace(/\/$/, '');
  const estHoteLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  const raw = saisie || (!estHoteLocal || import.meta.env.PROD ? DEFAULT_SERVER_URL : '');

  if (!raw) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return {
      httpBase: '',
      wsBase: `${proto}//${window.location.host}`,
    };
  }
  const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  const httpBase = u.toString().replace(/\/$/, '');
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsBase = u.toString().replace(/\/$/, '');
  return { httpBase, wsBase };
}
