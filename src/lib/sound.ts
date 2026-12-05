export type PisteMusique =
  | 'salon'
  | 'question'
  | 'question_ludique_1'
  | 'question_ludique_2'
  | 'suspense'
  | 'podium';
export type StyleMusiqueQuestion =
  | 'auto'
  | 'alternance'
  | 'question_ludique_1'
  | 'question_ludique_2'
  | 'question'
  | 'suspense'
  | 'salon';

const MUTE_SFX_KEY = 'le-quiz-du-prof-mute';
const MUTE_MUSIC_KEY = 'le-quiz-du-prof-music-mute';
const VOLUME_MUSIC_KEY = 'le-quiz-du-prof-music-volume';
const STYLE_MUSIC_KEY = 'le-quiz-du-prof-music-style';

const FICHIERS_PISTES: Record<PisteMusique, string> = {
  salon: './sons/salle-attente.mp3',
  question: './sons/question-rythme.mp3',
  question_ludique_1: './sons/question-ludique-1.mp3',
  question_ludique_2: './sons/question-ludique-2.mp3',
  suspense: './sons/suspense-pari.mp3',
  podium: './sons/podium-fanfare.mp3',
};

let sharedCtx: AudioContext | null = null;
let lastJoinSoundAt = 0;

export function estSonCoupe(): boolean {
  try {
    return localStorage.getItem(MUTE_SFX_KEY) === '1';
  } catch {
    return false;
  }
}

export function definirSonCoupe(coupe: boolean): void {
  try {
    localStorage.setItem(MUTE_SFX_KEY, coupe ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function estMusiqueCoupee(): boolean {
  try {
    return localStorage.getItem(MUTE_MUSIC_KEY) === '1';
  } catch {
    return false;
  }
}

export function definirMusiqueCoupee(coupe: boolean): void {
  try {
    localStorage.setItem(MUTE_MUSIC_KEY, coupe ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function lireVolumeMusique(): number {
  try {
    const raw = localStorage.getItem(VOLUME_MUSIC_KEY);
    if (raw === null) return 0.38;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.38;
  } catch {
    return 0.38;
  }
}

export function definirVolumeMusique(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  try {
    localStorage.setItem(VOLUME_MUSIC_KEY, String(clamped));
  } catch {
    // Ignore
  }
  musiqueFond.appliquerVolume(clamped);
}

const STYLES_MUSIQUE_VALIDES: ReadonlySet<string> = new Set<StyleMusiqueQuestion>([
  'auto',
  'alternance',
  'question_ludique_1',
  'question_ludique_2',
  'question',
  'suspense',
  'salon',
]);

export function lireStyleMusiqueQuestion(): StyleMusiqueQuestion {
  try {
    const val = localStorage.getItem(STYLE_MUSIC_KEY);
    if (val && STYLES_MUSIQUE_VALIDES.has(val)) {
      return val as StyleMusiqueQuestion;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function choisirPisteQuestion(
  questions: Array<{ type: string; multiplicateur?: string }>,
  roundIndex: number,
  style: StyleMusiqueQuestion
): PisteMusique | null {
  const courante = questions[roundIndex];
  if (courante?.type === 'audio_ecoute') {
    return null;
  }
  if (style === 'auto') {
    if (courante?.multiplicateur === 'pari' || courante?.multiplicateur === 'double') {
      return 'suspense';
    }
    let count = 0;
    for (let i = 0; i < roundIndex; i += 1) {
      const q = questions[i];
      if (!q || q.type === 'audio_ecoute') continue;
      if (q.multiplicateur === 'pari' || q.multiplicateur === 'double') continue;
      count += 1;
    }
    return count % 2 === 0 ? 'question_ludique_1' : 'question_ludique_2';
  }
  if (style === 'alternance') {
    let count = 0;
    for (let i = 0; i < roundIndex; i += 1) {
      const q = questions[i];
      if (!q || q.type === 'audio_ecoute') continue;
      count += 1;
    }
    return count % 2 === 0 ? 'question_ludique_1' : 'question_ludique_2';
  }
  return style;
}

export function definirStyleMusiqueQuestion(style: StyleMusiqueQuestion): void {
  try {
    localStorage.setItem(STYLE_MUSIC_KEY, style);
  } catch {
    // Ignore
  }
}

function getAudioCtx(): AudioContext | null {
  if (estSonCoupe()) return null;
  try {
    const Ctx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = sharedCtx || new Ctx();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => undefined);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function jouerNote(
  freq: number,
  duree: number,
  delai = 0,
  type: OscillatorType = 'sine',
  volume = 0.08,
  filtreHz?: number
): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delai;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duree);

  if (filtreHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filtreHz, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duree + 0.03);
}

export const sonsJeu = {
  arriveeJoueur() {
    const now = Date.now();
    if (now - lastJoinSoundAt < 120) return;
    lastJoinSoundAt = now;
    jouerNote(783.99, 0.09, 0, 'sine', 0.055);
    jouerNote(1046.5, 0.14, 0.055, 'sine', 0.05);
  },
  lancementManche() {
    jouerNote(440, 0.12, 0, 'triangle', 0.075);
    jouerNote(554.37, 0.12, 0.085, 'triangle', 0.075);
    jouerNote(659.25, 0.24, 0.17, 'triangle', 0.09);
  },
  ticTac(urgent = false) {
    if (urgent) {
      jouerNote(1180, 0.055, 0, 'triangle', 0.06);
      jouerNote(880, 0.04, 0.02, 'sine', 0.035);
    } else {
      jouerNote(880, 0.045, 0, 'triangle', 0.035);
    }
  },
  gongFin() {
    jouerNote(523.25, 0.45, 0, 'sine', 0.075);
    jouerNote(392.0, 0.55, 0.04, 'triangle', 0.055, 1100);
  },
  revelation() {
    jouerNote(523.25, 0.18, 0, 'triangle', 0.07);
    jouerNote(659.25, 0.18, 0.06, 'triangle', 0.07);
    jouerNote(783.99, 0.24, 0.12, 'triangle', 0.08);
    jouerNote(1046.5, 0.32, 0.18, 'sine', 0.065);
  },
  bonneReponse() {
    jouerNote(587.33, 0.11, 0, 'sine', 0.075);
    jouerNote(739.99, 0.11, 0.07, 'sine', 0.075);
    jouerNote(880, 0.15, 0.14, 'sine', 0.085);
    jouerNote(1174.66, 0.28, 0.21, 'triangle', 0.07);
  },
  mauvaiseReponse() {
    jouerNote(246.94, 0.18, 0, 'triangle', 0.065, 900);
    jouerNote(185.0, 0.3, 0.13, 'triangle', 0.06, 750);
  },
  classement() {
    // Arpège ascendant à l'ouverture du classement provisoire.
    jouerNote(523.25, 0.1, 0, 'triangle', 0.065);
    jouerNote(659.25, 0.1, 0.065, 'triangle', 0.07);
    jouerNote(783.99, 0.12, 0.13, 'triangle', 0.075);
    jouerNote(1046.5, 0.22, 0.195, 'sine', 0.07);
  },
  podium() {
    // Court roulement ascendant avant l'entrée des trompettes du podium.
    jouerNote(392.0, 0.09, 0, 'triangle', 0.06);
    jouerNote(440.0, 0.09, 0.07, 'triangle', 0.065);
    jouerNote(493.88, 0.09, 0.14, 'triangle', 0.07);
    jouerNote(523.25, 0.16, 0.21, 'triangle', 0.085);
  },
};

class GestionnaireMusiqueFond {
  private audio: HTMLAudioElement | null = null;
  private pisteActive: PisteMusique | null = null;
  private pisteSouhaitee: PisteMusique | null = null;
  private fadeTimer: number | null = null;
  private unlockListenerAttached = false;

  private clearFade() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private attacherDeblocageAutoplay() {
    if (this.unlockListenerAttached || typeof window === 'undefined') return;
    this.unlockListenerAttached = true;
    const reprendre = () => {
      this.unlockListenerAttached = false;
      window.removeEventListener('pointerdown', reprendre);
      window.removeEventListener('keydown', reprendre);
      if (this.pisteSouhaitee && !estMusiqueCoupee() && this.audio && this.audio.paused) {
        this.lancerAudio(this.pisteSouhaitee);
      }
    };
    window.addEventListener('pointerdown', reprendre, { once: true });
    window.addEventListener('keydown', reprendre, { once: true });
  }

  private lancerAudio(piste: PisteMusique) {
    this.clearFade();
    const cibleVol = lireVolumeMusique();

    if (this.audio && this.pisteActive === piste) {
      this.audio.volume = cibleVol;
      if (this.audio.paused) {
        this.audio.play().catch(() => this.attacherDeblocageAutoplay());
      }
      return;
    }

    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
      this.audio = null;
    }

    const audio = new Audio(FICHIERS_PISTES[piste]);
    audio.loop = piste !== 'podium';
    audio.preload = 'auto';
    audio.volume = 0;
    this.audio = audio;
    this.pisteActive = piste;

    audio
      .play()
      .then(() => {
        const debut = performance.now();
        const dureeFondu = 300;
        this.fadeTimer = window.setInterval(() => {
          if (!this.audio || this.audio !== audio) {
            this.clearFade();
            return;
          }
          const t = Math.min(1, (performance.now() - debut) / dureeFondu);
          audio.volume = Math.max(0, Math.min(1, lireVolumeMusique() * t));
          if (t >= 1) this.clearFade();
        }, 30);
      })
      .catch(() => {
        this.attacherDeblocageAutoplay();
      });
  }

  private fadeOutEtPause(onTermine?: () => void) {
    this.clearFade();
    const audio = this.audio;
    if (!audio || audio.paused) {
      this.audio = null;
      this.pisteActive = null;
      onTermine?.();
      return;
    }
    const volInitial = audio.volume;
    const debut = performance.now();
    const duree = 220;
    this.fadeTimer = window.setInterval(() => {
      if (!this.audio || this.audio !== audio) {
        this.clearFade();
        onTermine?.();
        return;
      }
      const t = Math.min(1, (performance.now() - debut) / duree);
      audio.volume = Math.max(0, volInitial * (1 - t));
      if (t >= 1) {
        this.clearFade();
        try {
          audio.pause();
        } catch {
          // Ignore
        }
        this.audio = null;
        this.pisteActive = null;
        onTermine?.();
      }
    }, 25);
  }

  jouer(piste: PisteMusique | null): void {
    this.pisteSouhaitee = piste;
    if (!piste || estMusiqueCoupee()) {
      this.fadeOutEtPause();
      return;
    }
    if (this.pisteActive === piste && this.audio && !this.audio.paused) {
      return;
    }
    if (this.audio && !this.audio.paused) {
      this.fadeOutEtPause(() => {
        if (this.pisteSouhaitee === piste && !estMusiqueCoupee()) {
          this.lancerAudio(piste);
        }
      });
      return;
    }
    this.lancerAudio(piste);
  }

  appliquerVolume(volume: number): void {
    if (this.audio && !this.audio.paused) {
      this.audio.volume = Math.max(0, Math.min(1, volume));
    }
  }

  arreter(): void {
    this.pisteSouhaitee = null;
    this.clearFade();
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
      this.audio = null;
    }
    this.pisteActive = null;
  }
}

export const musiqueFond = new GestionnaireMusiqueFond();
