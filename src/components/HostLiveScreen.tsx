import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  Expand,
  Music,
  Play,
  Shrink,
  SkipForward,
  SlidersHorizontal,
  Trophy,
  UserX,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  COULEURS_EQUIPES,
  FinalSummaryPayload,
  META_TYPES_QUESTIONS,
  PublicPlayer,
  PublicQuestionPayload,
  QuizDocument,
  RoomSettings,
  RoundResultsPayload,
} from '../types';
import { arreterSyntheseVocale, lireSyntheseVocale, resoudreMediaSrc } from '../lib/mediaUtils';
import {
  StyleMusiqueQuestion,
  choisirPisteQuestion,
  definirMusiqueCoupee,
  definirSonCoupe,
  definirStyleMusiqueQuestion,
  definirVolumeMusique,
  estMusiqueCoupee,
  estSonCoupe,
  lireStyleMusiqueQuestion,
  lireVolumeMusique,
  musiqueFond,
  sonsJeu,
} from '../lib/sound';
import { formaterPin } from '../lib/textUtils';
import { BadgeEquipe, TimerRing, resoudreEndpointsServeur } from './GamePrimitives';
import {
  HostFinalPodiumView,
  HostLeaderboardView,
  HostStageQuestion,
  HostStageResults,
  PreviousStandings,
} from './HostStageView';

interface HostLiveScreenProps {
  quiz: QuizDocument;
  onQuitter: () => void;
}

type HostPhase = 'setup' | 'lobby' | 'betting' | 'question' | 'reveal' | 'leaderboard' | 'podium';

export default function HostLiveScreen({ quiz, onQuitter }: HostLiveScreenProps) {
  const [teacherCode, setTeacherCode] = useState('');
  const [erreurCreation, setErreurCreation] = useState('');
  const [creating, setCreating] = useState(false);

  const [pin, setPin] = useState('');
  const [phase, setPhase] = useState<HostPhase>('setup');
  const [settings, setSettings] = useState<RoomSettings>({
    modeEquipes: false,
    nombreEquipes: 4,
    nomsEquipes: COULEURS_EQUIPES.slice(0, 4).map((c) => c.nom),
    activerBonusSerie: true,
  });
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [qrSvg, setQrSvg] = useState('');
  const [lienCopie, setLienCopie] = useState(false);
  const [lanHost, setLanHost] = useState('');
  const [lanCandidates, setLanCandidates] = useState<Array<{ iface: string; address: string }>>([]);

  const isLocalHost = useMemo(() => {
    const h = window.location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '::1';
  }, []);

  const [roundIndex, setRoundIndex] = useState(0);
  const [publicQuestion, setPublicQuestion] = useState<PublicQuestionPayload | null>(null);
  const [locked, setLocked] = useState(false);
  const [clueStep, setClueStep] = useState(0);
  const [remaining, setRemaining] = useState(20);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [expectedPlayersCount, setExpectedPlayersCount] = useState(0);
  const [wordCloud, setWordCloud] = useState<Array<{ mot: string; count: number }>>([]);
  const [pollLive, setPollLive] = useState<number[] | null>(null);
  const [results, setResults] = useState<RoundResultsPayload | null>(null);
  const [previousStandings, setPreviousStandings] = useState<PreviousStandings | null>(null);
  const [finalSummary, setFinalSummary] = useState<FinalSummaryPayload | null>(null);

  const [muted, setMuted] = useState(() => estSonCoupe());
  const [musicMuted, setMusicMuted] = useState(() => estMusiqueCoupee());
  const [musicVolume, setMusicVolume] = useState(() => lireVolumeMusique());
  const [styleQuestion, setStyleQuestion] = useState<StyleMusiqueQuestion>(() => lireStyleMusiqueQuestion());
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioMenuRef = useRef<HTMLDivElement | null>(null);
  const lastResultsRef = useRef<RoundResultsPayload | null>(null);
  const playersCountRef = useRef(0);
  const questionBrute = quiz.questions[roundIndex] || quiz.questions[0];

  useEffect(() => {
    if (!isLocalHost) return;
    let cancelled = false;
    fetch('/__lan-info', { cache: 'no-store' })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) return null;
        return res.json();
      })
      .then((data: { preferred?: string | null; addresses?: Array<{ iface: string; address: string }> } | null) => {
        if (cancelled || !data) return;
        if (typeof data.preferred === 'string' && data.preferred) {
          setLanHost(data.preferred);
        }
        if (Array.isArray(data.addresses)) {
          setLanCandidates(data.addresses);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isLocalHost]);

  const joinUrl = useMemo(() => {
    if (!pin) return '';
    const u = new URL(window.location.href);
    if (isLocalHost && lanHost) {
      u.hostname = lanHost;
    }
    u.search = `?pin=${pin}`;
    u.hash = '';
    return u.toString();
  }, [pin, isLocalHost, lanHost]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toString(joinUrl, { type: 'svg', margin: 1, width: 220 })
      .then((svg) => setQrSvg(svg))
      .catch(() => setQrSvg(''));
  }, [joinUrl]);

  useEffect(() => {
    return () => {
      musiqueFond.arreter();
      arreterSyntheseVocale();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // Fermeture du menu audio au clic extérieur ou avec Échap
  useEffect(() => {
    if (!showAudioMenu) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setShowAudioMenu(false);
      }
    }
    function onPointerDown(e: MouseEvent | TouchEvent) {
      if (audioMenuRef.current && !audioMenuRef.current.contains(e.target as Node)) {
        setShowAudioMenu(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [showAudioMenu]);

  // Pilotage automatique de la musique d'ambiance selon la phase de jeu
  useEffect(() => {
    if (musicMuted || phase === 'setup' || phase === 'reveal') {
      musiqueFond.jouer(null);
      return;
    }
    if (phase === 'lobby' || phase === 'leaderboard') {
      musiqueFond.jouer('salon');
      return;
    }
    if (phase === 'betting') {
      musiqueFond.jouer('suspense');
      return;
    }
    if (phase === 'podium') {
      musiqueFond.jouer('podium');
      return;
    }
    if (phase === 'question') {
      musiqueFond.jouer(choisirPisteQuestion(quiz.questions, roundIndex, styleQuestion));
    }
  }, [phase, roundIndex, musicMuted, styleQuestion, quiz.questions]);

  // Décompte visuel côté projecteur
  useEffect(() => {
    if (phase !== 'question' && phase !== 'betting') return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (phase === 'question') {
            sonsJeu.gongFin();
          }
          return 0;
        }
        if (phase === 'question' && prev <= 6) {
          sonsJeu.ticTac(prev <= 4);
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, roundIndex]);

  // Passage automatique de la phase pari vers la question après 7 s
  useEffect(() => {
    if (phase === 'betting' && remaining === 0) {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'END_BETTING' }));
      }
    }
  }, [phase, remaining]);

  // Déverrouillage automatique après écoute audio
  useEffect(() => {
    if (phase !== 'question' || !locked) return;
    const sec = questionBrute?.type === 'audio_ecoute' ? questionBrute.verrouillerPendantEcouteSecondes : 0;
    if (sec <= 0) return;
    const timer = setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'UNLOCK_ANSWERS' }));
      }
    }, sec * 1000);
    return () => clearTimeout(timer);
  }, [phase, locked, roundIndex, questionBrute]);

  // Révélation automatique lorsque le temps imparti est écoulé
  useEffect(() => {
    if (phase !== 'question' || remaining > 0) return;
    const timer = setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'REVEAL_ROUND' }));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [phase, roundIndex, remaining]);

  // Révélation automatique une fois que le dernier participant a répondu (le bouton manuel reste disponible en cas de déconnexion).
  useEffect(() => {
    if (phase !== 'question') return;
    const total = expectedPlayersCount > 0 ? expectedPlayersCount : players.length;
    if (total <= 0 || answeredCount < total) return;
    const timer = setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'REVEAL_ROUND' }));
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [phase, roundIndex, answeredCount, expectedPlayersCount, players.length]);

  function jouerAudioQuestion() {
    if (!questionBrute || questionBrute.type !== 'audio_ecoute') return;
    const src = resoudreMediaSrc(questionBrute.audioSource, quiz.medias);
    if (src) {
      if (audioRef.current) audioRef.current.pause();
      const audio = new Audio(src);
      audioRef.current = audio;
      audio.play().catch(() => undefined);
    } else if (questionBrute.tts?.texte) {
      lireSyntheseVocale(questionBrute.tts.texte, questionBrute.tts.langue, questionBrute.tts.vitesse);
    }
  }

  async function handleCreerSalle(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setErreurCreation('');
    try {
      const { httpBase, wsBase } = resoudreEndpointsServeur();
      const res = await fetch(`${httpBase}/api/create-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErreurCreation(data.error || 'Impossible de créer la salle.');
        setCreating(false);
        return;
      }

      setPin(data.pin);
      const ws = new WebSocket(
        `${wsBase}/ws?room=${encodeURIComponent(data.pin)}&role=host&hostSecret=${encodeURIComponent(data.hostSecret)}`
      );
      wsRef.current = ws;

      ws.addEventListener('open', () => {
        ws.send(JSON.stringify({ type: 'CONFIGURE_ROOM', settings }));
      });

      ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(ev.data);
        switch (msg.type) {
          case 'HOST_WELCOME':
            setPhase('lobby');
            playersCountRef.current = (msg.players || []).length;
            setPlayers(msg.players || []);
            break;
          case 'LOBBY_UPDATE':
            playersCountRef.current = (msg.players || []).length;
            setPlayers((prev) => {
              if ((msg.players || []).length > prev.length) {
                sonsJeu.arriveeJoueur();
              }
              return msg.players || [];
            });
            break;
          case 'ROOM_CONFIGURED':
            setSettings(msg.settings);
            playersCountRef.current = (msg.players || []).length;
            setPlayers(msg.players || []);
            break;
          case 'BETTING_OPEN':
            setRoundIndex(msg.roundIndex);
            setPublicQuestion(msg.question);
            setLocked(msg.locked);
            setClueStep(0);
            setAnsweredCount(0);
            setExpectedPlayersCount(playersCountRef.current);
            setRemaining(7);
            setPhase('betting');
            sonsJeu.lancementManche();
            break;
          case 'QUESTION_OPEN':
            setRoundIndex(msg.roundIndex);
            setPublicQuestion(msg.question);
            setLocked(msg.locked);
            setClueStep(msg.clueStep || 0);
            setAnsweredCount(0);
            setExpectedPlayersCount(playersCountRef.current);
            setWordCloud([]);
            setPollLive(null);
            setResults(null);
            setRemaining(Math.max(1, Number(msg.question?.dureeSecondes) || 20));
            setPhase('question');
            sonsJeu.lancementManche();
            setTimeout(() => jouerAudioQuestion(), 200);
            break;
          case 'ANSWERS_UNLOCKED':
            setLocked(false);
            break;
          case 'CLUE_UPDATED':
            setClueStep(msg.clueStep);
            break;
          case 'ROUND_PROGRESS':
            setAnsweredCount(msg.answeredCount);
            if (typeof msg.playersCount === 'number') {
              playersCountRef.current = msg.playersCount;
              setExpectedPlayersCount(msg.playersCount);
            }
            break;
          case 'WORD_CLOUD_UPDATE':
            setWordCloud(msg.mots || []);
            break;
          case 'POLL_LIVE':
            setPollLive(msg.distribution || null);
            break;
          case 'ROUND_RESULTS':
            lastResultsRef.current = msg;
            setResults(msg);
            setPhase('reveal');
            sonsJeu.revelation();
            break;
          case 'LEADERBOARD_SHOW':
            setPhase('leaderboard');
            sonsJeu.classement();
            break;
          case 'FINAL_PODIUM':
            setFinalSummary(msg);
            setPhase('podium');
            sonsJeu.podium();
            break;
        }
      });
    } catch (err) {
      setErreurCreation(
        `Serveur temps réel inaccessible (${err instanceof Error ? err.message : 'vérifiez qu’il est démarré'}).`
      );
    } finally {
      setCreating(false);
    }
  }

  function lancerManche(idx: number) {
    const q = quiz.questions[idx];
    if (!q || !wsRef.current) return;
    if (idx === 0) {
      setPreviousStandings(null);
      lastResultsRef.current = null;
    } else if (lastResultsRef.current) {
      const prevPlayers: PreviousStandings['players'] = {};
      lastResultsRef.current.leaderboard.forEach((entry, rankIdx) => {
        prevPlayers[entry.id] = { rank: rankIdx + 1, score: entry.score };
      });
      const prevTeams: PreviousStandings['teams'] = {};
      lastResultsRef.current.teamLeaderboard.forEach((entry, rankIdx) => {
        prevTeams[entry.teamIndex] = { rank: rankIdx + 1, scoreMoyen: entry.scoreMoyen };
      });
      setPreviousStandings({ players: prevPlayers, teams: prevTeams });
    }
    // Résout les références media:<id> uniquement pour les médias utilisés par cette question afin de garder l'envoi léger.
    const mediasUtiles: Record<string, string> = {};
    const collect = (ref?: string) => {
      if (ref && ref.startsWith('media:') && quiz.medias) {
        const key = ref.slice('media:'.length);
        if (quiz.medias[key]) mediasUtiles[key] = quiz.medias[key];
      }
    };
    collect(q.imageIllustration);
    if (q.type === 'epingle_image') collect(q.imageCible);

    wsRef.current.send(
      JSON.stringify({
        type: 'START_ROUND',
        roundIndex: idx,
        totalQuestions: quiz.questions.length,
        question: q,
        medias: mediasUtiles,
      })
    );
  }

  function basculerPleinEcran() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => undefined);
      setFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => undefined);
      setFullscreen(false);
    }
  }

  function toggleSon() {
    const next = !muted;
    setMuted(next);
    definirSonCoupe(next);
  }

  function toggleMusique() {
    const next = !musicMuted;
    setMusicMuted(next);
    definirMusiqueCoupee(next);
  }

  const carteAccesRapide =
    (phase === 'reveal' || phase === 'leaderboard') && joinUrl ? (
      <aside
        aria-label="Accès rapide à la salle"
        className="rounded-3xl border border-white/15 bg-white/96 p-4 text-center text-ink shadow-2xl"
      >
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Rejoindre la salle</p>
        <a
          href={joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ouvrir le lien d’accès à la salle (nouvel onglet)"
          title={joinUrl}
          className="group block"
        >
          {qrSvg && (
            <span
              data-testid="qr-acces-intermediaire"
              aria-hidden="true"
              className="mx-auto mt-2.5 block size-44 rounded-xl border border-line bg-white p-1.5 shadow-xs transition-transform group-hover:scale-[1.02] [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          )}
          <div className="mt-2.5 rounded-xl bg-paper px-3 py-1.5 font-mono text-xl font-black tracking-[0.14em] text-deep">
            {formaterPin(pin)}
          </div>
          <span className="mt-2 block break-all font-mono text-[11px] leading-snug text-deep underline underline-offset-2 group-hover:text-accent">
            {joinUrl.replace(/^https?:\/\//, '')}
          </span>
        </a>
      </aside>
    ) : null;

  if (phase === 'setup') {
    return (
      <div className="stage-backdrop flex min-h-screen items-center justify-center p-4 text-white">
        <form
          onSubmit={handleCreerSalle}
          className="w-full max-w-lg space-y-5 rounded-3xl border border-white/15 bg-cream p-7 text-ink shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <h1 className="font-serif text-2xl font-bold">Ouvrir une salle en direct</h1>
            <button
              type="button"
              onClick={onQuitter}
              className="rounded-lg border border-line px-3 py-1 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
            >
              Annuler
            </button>
          </div>

          <p className="text-sm text-muted">
            Quiz sélectionné : <strong className="text-ink">{quiz.titre}</strong> ({quiz.questions.length} questions).
          </p>

          <div>
            <label htmlFor="host-code" className="mb-1 block text-xs font-semibold text-muted">
              Code enseignant
            </label>
            <input
              id="host-code"
              type="password"
              autoComplete="off"
              required
              value={teacherCode}
              onChange={(e) => setTeacherCode(e.target.value)}
              placeholder="Saisissez le code enseignant"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-line bg-paper p-4">
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.modeEquipes}
                onChange={(e) => setSettings((s) => ({ ...s, modeEquipes: e.target.checked }))}
              />
              Jouer en mode équipes
            </label>

            {settings.modeEquipes && (
              <div className="flex items-center gap-3 pl-6 text-xs text-muted">
                Nombre d’équipes :
                <select
                  value={settings.nombreEquipes}
                  onChange={(e) => setSettings((s) => ({ ...s, nombreEquipes: Number(e.target.value) }))}
                  className="rounded-lg border border-line bg-white px-2.5 py-1 text-sm text-ink"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} équipes
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.activerBonusSerie}
                onChange={(e) => setSettings((s) => ({ ...s, activerBonusSerie: e.target.checked }))}
              />
              Activer le bonus de série (bonnes réponses consécutives)
            </label>
          </div>

          {erreurCreation && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-bad">
              {erreurCreation}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="tactile-btn w-full rounded-xl bg-accent px-5 py-3 text-base font-bold text-white hover:bg-accent-dark cursor-pointer"
          >
            {creating ? 'Ouverture de la salle…' : 'Générer le code PIN et le QR code'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="stage-backdrop flex min-h-screen flex-col text-white">
      {/* Barre de contrôle enseignant */}
      <header className="relative z-50 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-black/20 px-4 py-3 backdrop-blur-xs sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            onClick={onQuitter}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Quitter
          </button>
          <span className="font-serif text-base font-bold sm:text-lg">{quiz.titre}</span>
          <span className="shrink-0 whitespace-nowrap rounded-lg bg-white/15 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-mint">
            PIN : {formaterPin(pin)}
          </span>
        </div>

        <div ref={audioMenuRef} className="relative flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold">
            <Users className="h-3.5 w-3.5 text-mint" /> {players.length} joueur{players.length > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={toggleMusique}
            title={musicMuted ? 'Activer la musique' : 'Couper la musique'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold cursor-pointer ${
              musicMuted ? 'bg-white/10 text-white/60 hover:bg-white/20' : 'bg-mint/25 text-mint hover:bg-mint/35'
            }`}
          >
            <Music className="h-4 w-4" />
            <span className="hidden sm:inline">{musicMuted ? 'Musique coupée' : 'Musique'}</span>
          </button>
          <button
            type="button"
            onClick={toggleSon}
            title={muted ? 'Activer les bruitages' : 'Couper les bruitages'}
            className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowAudioMenu((v) => !v)}
            title="Réglages audio"
            className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={basculerPleinEcran}
            title="Plein écran"
            className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
          >
            {fullscreen ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
          </button>

          {showAudioMenu && (
            <div
              role="dialog"
              aria-label="Ambiance sonore"
              className="absolute right-0 top-12 z-50 w-72 space-y-3 rounded-2xl border border-line bg-cream p-4 text-ink shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-deep">Ambiance sonore</span>
                <button
                  type="button"
                  onClick={() => setShowAudioMenu(false)}
                  className="text-xs font-semibold text-muted hover:text-ink cursor-pointer"
                >
                  Fermer
                </button>
              </div>
              <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                <span>Musique de fond</span>
                <input type="checkbox" checked={!musicMuted} onChange={toggleMusique} />
              </label>
              <div>
                <div className="mb-1 flex justify-between text-xs text-muted">
                  <span>Volume musique</span>
                  <span className="font-mono font-bold">{Math.round(musicVolume * 100)} %</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setMusicVolume(v);
                    definirVolumeMusique(v);
                  }}
                  className="w-full accent-accent cursor-pointer"
                />
              </div>
              <label className="flex items-center justify-between text-sm font-semibold cursor-pointer">
                <span>Bruitages courts</span>
                <input type="checkbox" checked={!muted} onChange={toggleSon} />
              </label>
              <div>
                <label htmlFor="style-musique" className="mb-1 block text-xs font-semibold text-muted">
                  Ambiance des questions
                </label>
                <select
                  id="style-musique"
                  value={styleQuestion}
                  onChange={(e) => {
                    const val = e.target.value as StyleMusiqueQuestion;
                    setStyleQuestion(val);
                    definirStyleMusiqueQuestion(val);
                  }}
                  className="w-full rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="auto">Automatique (alternance ludique + suspense)</option>
                  <option value="alternance">Alternance ludique uniquement</option>
                  <option value="question_ludique_1">Quiz ludique 1</option>
                  <option value="question_ludique_2">Quiz ludique 2</option>
                  <option value="question">Rythme quiz dynamique (classique)</option>
                  <option value="suspense">Suspense dramatique</option>
                  <option value="salon">Groove salle d’attente</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </header>

      <main
        className={`relative z-0 mx-auto flex w-full max-w-[92rem] flex-1 flex-col justify-center px-4 sm:px-8 ${
          phase === 'leaderboard' || phase === 'question' ? 'py-2 sm:py-3' : 'py-5'
        }`}
      >
        <AnimatePresence mode="wait">
        <motion.div
          key={`${phase}-${roundIndex}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
        >
        {/* Salon d'attente */}
        {phase === 'lobby' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-between rounded-3xl border border-white/15 bg-white/95 p-6 text-center text-ink shadow-2xl lg:col-span-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted">Rejoindre sur téléphone</p>
                <div className="mt-2 rounded-2xl bg-paper px-6 py-3 font-mono text-4xl font-black tracking-[0.18em] text-deep sm:text-5xl">
                  {formaterPin(pin)}
                </div>
              </div>

              {qrSvg && (
                <div
                  className="my-4 rounded-2xl border border-line bg-white p-3 shadow-xs"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              )}

              {joinUrl && (
                <p className="mb-2 max-w-full break-all font-mono text-xs text-muted">{joinUrl}</p>
              )}

              {isLocalHost && lanHost && (
                <div className="mb-3 flex flex-col items-center gap-1.5 text-xs text-muted">
                  <span>Réseau Wi-Fi local (même Wi-Fi requis)</span>
                  {lanCandidates.length > 1 && (
                    <select
                      aria-label="Adresse réseau pour le QR code"
                      value={lanHost}
                      onChange={(e) => setLanHost(e.target.value)}
                      className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink"
                    >
                      {lanCandidates.map((c) => (
                        <option key={`${c.iface}-${c.address}`} value={c.address}>
                          {c.iface} ({c.address})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {isLocalHost && !lanHost && (
                <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Adresse locale localhost non joignable depuis un téléphone.
                </p>
              )}

              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(joinUrl);
                  } catch {
                    const ta = document.createElement('textarea');
                    ta.value = joinUrl;
                    ta.setAttribute('readonly', '');
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                  }
                  setLienCopie(true);
                  setTimeout(() => setLienCopie(false), 2000);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-deep cursor-pointer"
              >
                {lienCopie ? <Check className="h-3.5 w-3.5 text-good" /> : <Copy className="h-3.5 w-3.5" />}
                {lienCopie ? 'Lien direct copié !' : 'Copier le lien d’accès rapide'}
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-xs lg:col-span-7">
              <div>
                <div className="flex items-center justify-between">
                  <h1 className="font-serif text-2xl font-bold">
                    Salle d’attente ({players.length} participant{players.length > 1 ? 's' : ''})
                  </h1>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-mint">
                    {settings.modeEquipes ? `Mode ${settings.nombreEquipes} équipes` : 'Mode individuel'}
                  </span>
                </div>

                <div className="mt-4 flex max-h-80 flex-wrap gap-2 overflow-y-auto">
                  {players.length === 0 ? (
                    <p className="py-10 text-sm text-white/70">
                      En attente des premiers joueurs… Scannez le QR code ou entrez le code PIN.
                    </p>
                  ) : (
                    players.map((p) => (
                      <motion.div
                        key={p.id}
                        initial={{ scale: 0.82, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                        className="group inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-bold text-ink shadow-xs"
                      >
                        <span>{p.name}</span>
                        {settings.modeEquipes && <BadgeEquipe teamIndex={p.teamIndex} />}
                        <button
                          type="button"
                          onClick={() => wsRef.current?.send(JSON.stringify({ type: 'KICK_PLAYER', playerId: p.id }))}
                          title="Retirer ce joueur"
                          className="rounded-full p-0.5 text-muted opacity-40 hover:text-bad group-hover:opacity-100 cursor-pointer"
                        >
                          <UserX className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-white/15 pt-4">
                <button
                  type="button"
                  onClick={() => lancerManche(0)}
                  className="tactile-btn inline-flex items-center gap-2 rounded-2xl bg-accent px-7 py-3.5 text-lg font-bold text-white hover:bg-accent-dark cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" /> Démarrer le quiz
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Phase Pari préalable */}
        {phase === 'betting' && publicQuestion && (
          <div className="mx-auto max-w-4xl space-y-6 rounded-3xl border border-white/20 bg-white/95 p-8 text-center text-ink shadow-2xl sm:p-10">
            <span className="inline-block rounded-full bg-amber-100 px-5 py-1.5 text-base font-bold text-amber-900">
              Manche pari · Question {roundIndex + 1} / {quiz.questions.length}
            </span>
            <h2 className="font-serif text-3xl font-bold sm:text-5xl">Choisissez votre mise sur téléphone !</h2>
            {publicQuestion.themePari && (
              <p className="rounded-2xl bg-paper px-6 py-4 text-xl font-semibold text-deep sm:text-2xl">
                Thème : {publicQuestion.themePari}
              </p>
            )}
            <div className="flex items-center justify-center gap-5">
              <TimerRing remaining={remaining} total={7} />
              <button
                type="button"
                onClick={() => wsRef.current?.send(JSON.stringify({ type: 'END_BETTING' }))}
                className="rounded-xl bg-deep px-6 py-3.5 text-base font-bold text-cream hover:bg-deeper cursor-pointer"
              >
                Passer à la question maintenant
              </button>
            </div>
          </div>
        )}

        {/* Question en cours */}
        {phase === 'question' && publicQuestion && (
          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold sm:text-base lg:text-lg">
                  Question {roundIndex + 1} / {quiz.questions.length}
                </span>
                <span className="rounded-full bg-mint/20 px-4 py-1.5 text-sm font-bold text-mint sm:text-base lg:text-lg">
                  {META_TYPES_QUESTIONS.find((m) => m.type === questionBrute.type)?.label}
                </span>
                {questionBrute.multiplicateur === 'double' && (
                  <span className="rounded-full bg-amber-400 px-4 py-1.5 text-sm font-black text-ink sm:text-base">
                    POINTS DOUBLÉS ×2
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-white/10 px-5 py-2.5 text-center">
                  <div className="font-mono text-3xl font-extrabold sm:text-4xl">
                    {answeredCount} / {players.length}
                  </div>
                  <div className="text-xs uppercase tracking-wider text-white/75 sm:text-sm">réponses</div>
                </div>
                <TimerRing remaining={remaining} total={publicQuestion.dureeSecondes} />
                <button
                  type="button"
                  onClick={() => wsRef.current?.send(JSON.stringify({ type: 'REVEAL_ROUND' }))}
                  className="tactile-btn rounded-2xl bg-accent px-6 py-3.5 text-base font-bold text-white hover:bg-accent-dark cursor-pointer"
                >
                  Révéler les résultats
                </button>
              </div>
            </div>

            <HostStageQuestion
              questionBrute={questionBrute}
              questionPublique={publicQuestion}
              locked={locked}
              clueStep={clueStep}
              remaining={remaining}
              wordCloud={wordCloud}
              pollLive={pollLive}
              onReplayAudio={jouerAudioQuestion}
              onUnlockNow={() => wsRef.current?.send(JSON.stringify({ type: 'UNLOCK_ANSWERS' }))}
              onNextClue={() => wsRef.current?.send(JSON.stringify({ type: 'NEXT_CLUE' }))}
              onHideCloudWord={(mot) => wsRef.current?.send(JSON.stringify({ type: 'HIDE_CLOUD_WORD', mot }))}
            />
          </div>
        )}

        {/* Résultats de la manche */}
        {phase === 'reveal' && results && (
          <div className={carteAccesRapide ? 'grid items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)]' : ''}>
            {carteAccesRapide && <div className="order-2 lg:order-1">{carteAccesRapide}</div>}
            <div className={`space-y-4 ${carteAccesRapide ? 'order-1 lg:order-2' : ''}`}>
              <HostStageResults
                questionBrute={
                  questionBrute.type === 'epingle_image'
                    ? { ...questionBrute, imageCible: resoudreMediaSrc(questionBrute.imageCible, quiz.medias) || '' }
                    : questionBrute
                }
                results={results}
              />

              <div className="flex flex-wrap justify-end gap-3">
                {roundIndex < quiz.questions.length - 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => lancerManche(roundIndex + 1)}
                      className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-3 text-sm font-bold text-white hover:bg-white/25 cursor-pointer"
                    >
                      Passer à la question suivante <SkipForward className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => wsRef.current?.send(JSON.stringify({ type: 'SHOW_LEADERBOARD' }))}
                      className="tactile-btn inline-flex items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-base font-bold text-white hover:bg-accent-dark cursor-pointer"
                    >
                      <Trophy className="h-4 w-4" /> Classement provisoire
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => wsRef.current?.send(JSON.stringify({ type: 'FINISH_QUIZ' }))}
                    className="tactile-btn inline-flex items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-base font-bold text-white hover:bg-accent-dark cursor-pointer"
                  >
                    <Trophy className="h-4 w-4" /> Afficher le podium final
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Classement provisoire */}
        {phase === 'leaderboard' && results && (
          <div className={carteAccesRapide ? 'grid items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)]' : ''}>
            {carteAccesRapide && <div className="order-2 lg:order-1">{carteAccesRapide}</div>}
            <div className={`space-y-3 ${carteAccesRapide ? 'order-1 lg:order-2' : ''}`}>
              <HostLeaderboardView
                leaderboard={results.leaderboard}
                teamLeaderboard={results.teamLeaderboard}
                roundIndex={roundIndex}
                totalQuestions={quiz.questions.length}
                previousStandings={previousStandings}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => lancerManche(roundIndex + 1)}
                  className="tactile-btn inline-flex items-center gap-2 rounded-2xl bg-accent px-6 py-2.5 text-base font-bold text-white hover:bg-accent-dark cursor-pointer"
                >
                  Question suivante <SkipForward className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Podium final */}
        {phase === 'podium' && finalSummary && <HostFinalPodiumView summary={finalSummary} />}
        </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
