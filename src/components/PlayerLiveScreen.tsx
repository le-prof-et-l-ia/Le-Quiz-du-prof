import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Flame, ShieldCheck, Trophy, XCircle, Zap } from 'lucide-react';
import {
  FinalSummaryPayload,
  PublicQuestionPayload,
  RoomSettings,
} from '../types';
import { sonsJeu } from '../lib/sound';
import { BadgeEquipe, TimerRing, resoudreEndpointsServeur } from './GamePrimitives';
import PlayerInputs from './PlayerInputs';

interface PlayerLiveScreenProps {
  pin: string;
  pseudo: string;
  onQuitter: () => void;
}

type PlayerPhase = 'connecting' | 'lobby' | 'betting' | 'question' | 'submitted' | 'result' | 'leaderboard' | 'podium' | 'error';

interface PlayerResultMsg {
  aDesPoints: boolean;
  estExacte: boolean;
  ratio: number;
  delta: number;
  bonusSerie: number;
  score: number;
  streak: number;
  rank: number | null;
  totalPlayers: number;
  answered: boolean;
  explication?: string;
}

export default function PlayerLiveScreen({ pin, pseudo, onQuitter }: PlayerLiveScreenProps) {
  const [phase, setPhase] = useState<PlayerPhase>('connecting');
  const [erreur, setErreur] = useState('');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [teamIndex, setTeamIndex] = useState<number | null>(null);
  const [settings, setSettings] = useState<RoomSettings | null>(null);

  const [question, setQuestion] = useState<PublicQuestionPayload | null>(null);
  const [locked, setLocked] = useState(false);
  const [remaining, setRemaining] = useState(20);
  const [betChoice, setBetChoice] = useState<'prudent' | 'quitte_ou_double' | null>(null);
  const [playerResult, setPlayerResult] = useState<PlayerResultMsg | null>(null);
  const [leaderboardRank, setLeaderboardRank] = useState<{
    rank: number;
    total: number;
    gapAhead: number | null;
    aheadName: string | null;
  } | null>(null);
  const [finalSummary, setFinalSummary] = useState<FinalSummaryPayload | null>(null);
  const [playerId, setPlayerId] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const myIdRef = useRef('');

  useEffect(() => {
    const tokenKey = `lequizduprof_token_${pin}`;
    let storedToken = '';
    try {
      storedToken = sessionStorage.getItem(tokenKey) || '';
      if (!storedToken) {
        storedToken =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(tokenKey, storedToken);
      }
    } catch {
      // Ignore
    }

    let cancelled = false;
    const { wsBase } = resoudreEndpointsServeur();
    const url = `${wsBase}/ws?room=${encodeURIComponent(pin)}&role=player&name=${encodeURIComponent(pseudo)}&playerToken=${encodeURIComponent(storedToken)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.addEventListener('message', (ev) => {
      if (cancelled) return;
      const msg = JSON.parse(ev.data);
      switch (msg.type) {
        case 'PLAYER_WELCOME':
          try {
            sessionStorage.setItem(tokenKey, msg.playerToken);
          } catch {
            // Ignore
          }
          setPlayerId(msg.player.id);
          myIdRef.current = msg.player.id;
          setScore(msg.player.score);
          setStreak(msg.player.streak);
          setTeamIndex(msg.player.teamIndex);
          setSettings(msg.settings);

          if (msg.phase === 'betting' && msg.roundPublic) {
            setQuestion(msg.roundPublic.question);
            setLocked(msg.roundPublic.locked);
            setBetChoice(msg.roundPublic.bet);
            setRemaining(7);
            setPhase('betting');
          } else if (msg.phase === 'question' && msg.roundPublic) {
            setQuestion(msg.roundPublic.question);
            setLocked(msg.roundPublic.locked);
            setRemaining(msg.roundPublic.question?.dureeSecondes || 20);
            setPhase(msg.roundPublic.hasAnswered ? 'submitted' : 'question');
          } else if (msg.phase === 'reveal' || msg.phase === 'leaderboard') {
            setPhase('leaderboard');
          } else {
            setPhase('lobby');
          }
          break;

        case 'ROOM_CONFIGURED':
          setSettings(msg.settings);
          if (Array.isArray(msg.players)) {
            const me = msg.players.find((p: { id: string; teamIndex: number | null }) => p.id === myIdRef.current);
            if (me) setTeamIndex(me.teamIndex);
          }
          break;

        case 'TEAM_UPDATED':
          setTeamIndex(msg.teamIndex);
          break;

        case 'BETTING_OPEN':
          setQuestion(msg.question);
          setLocked(msg.locked);
          setBetChoice(null);
          setPlayerResult(null);
          setLeaderboardRank(null);
          setRemaining(7);
          setPhase('betting');
          break;

        case 'BET_ACK':
          setBetChoice(msg.bet);
          break;

        case 'QUESTION_OPEN':
          setQuestion(msg.question);
          setLocked(msg.locked);
          setPlayerResult(null);
          setLeaderboardRank(null);
          setRemaining(msg.question?.dureeSecondes || 20);
          setPhase('question');
          break;

        case 'ANSWERS_UNLOCKED':
          setLocked(false);
          break;

        case 'ANSWER_ACK':
          setPhase('submitted');
          break;

        case 'PLAYER_RESULT':
          setScore(msg.score);
          setStreak(msg.streak);
          setPlayerResult(msg);
          setPhase('result');
          if (msg.aDesPoints) {
            if (msg.estExacte || msg.delta > 0) sonsJeu.bonneReponse();
            else sonsJeu.mauvaiseReponse();
          }
          break;

        case 'LEADERBOARD_SHOW':
          if (Array.isArray(msg.leaderboard)) {
            const list = msg.leaderboard as Array<{ id: string; name: string; score: number }>;
            const idx = list.findIndex((p) => p.id === myIdRef.current);
            if (idx >= 0) {
              const me = list[idx];
              const ahead = idx > 0 ? list[idx - 1] : null;
              setLeaderboardRank({
                rank: idx + 1,
                total: list.length,
                gapAhead: ahead ? Math.max(0, ahead.score - me.score) : null,
                aheadName: ahead ? ahead.name : null,
              });
            }
          }
          setPhase('leaderboard');
          break;

        case 'FINAL_PODIUM':
          setFinalSummary(msg);
          setPhase('podium');
          break;

        case 'KICKED':
          setErreur('Vous avez été retiré de cette salle par l’enseignant.');
          setPhase('error');
          break;
      }
    });

    ws.addEventListener('close', (ev) => {
      if (cancelled || ev.code === 4003) return;
      setPhase((current) => {
        if (current === 'connecting') {
          setErreur('Impossible de rejoindre cette salle : vérifiez le code PIN à 6 chiffres.');
          return 'error';
        }
        return current;
      });
    });

    return () => {
      cancelled = true;
      ws.close();
    };
  }, [pin, pseudo]);

  useEffect(() => {
    if (phase !== 'question' && phase !== 'betting') return;
    const timer = setInterval(() => {
      setRemaining((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, question?.id]);

  const monRangFinal = finalSummary ? finalSummary.leaderboard.findIndex((p) => p.id === playerId) + 1 : 0;

  return (
    <div className="stage-backdrop flex min-h-screen flex-col text-white">
      <header className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/25 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-bold">{pseudo}</span>
          {settings?.modeEquipes && <BadgeEquipe teamIndex={teamIndex} />}
        </div>
        <div className="flex items-center gap-2.5">
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-black text-ink">
              <Flame className="h-3.5 w-3.5" /> {streak}
            </span>
          )}
          <span className="rounded-xl bg-white/15 px-3 py-1 font-mono text-sm font-extrabold text-mint">
            {score} pts
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6">
        <AnimatePresence mode="wait">
        <motion.div
          key={`${phase}-${question?.id || ''}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
        {phase === 'connecting' && (
          <div className="rounded-3xl bg-white/10 p-8 text-center">Connexion à la salle {pin}…</div>
        )}

        {phase === 'error' && (
          <div className="space-y-4 rounded-3xl bg-white/95 p-6 text-center text-ink">
            <p className="font-bold text-bad">{erreur}</p>
            <button
              type="button"
              onClick={onQuitter}
              className="rounded-xl bg-deep px-5 py-2.5 text-sm font-bold text-cream cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}

        {phase === 'lobby' && (
          <div className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-8 text-center backdrop-blur-xs">
            <h1 className="font-serif text-3xl font-bold">Vous êtes prêt !</h1>
            <p className="text-sm text-white/80">
              Regardez l’écran projeté : la partie va démarrer dans quelques instants.
            </p>
          </div>
        )}

        {phase === 'betting' && question && (
          <div className="space-y-5 rounded-3xl bg-white/95 p-6 text-center text-ink shadow-2xl">
            <div className="flex items-center justify-center gap-3">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">Manche pari</span>
              <TimerRing remaining={remaining} total={7} />
            </div>
            <h2 className="font-serif text-2xl font-bold">Choisissez votre stratégie</h2>
            {question.themePari && <p className="text-sm font-semibold text-deep">Thème : {question.themePari}</p>}
            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => wsRef.current?.send(JSON.stringify({ type: 'PLACE_BET', bet: 'prudent' }))}
                className={`tactile-btn flex items-center justify-between rounded-2xl bg-deep p-4 text-left text-white cursor-pointer ${
                  betChoice === 'prudent' ? 'ring-4 ring-accent' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck className="h-5 w-5 text-mint" /> Pari prudent
                  </div>
                  <div className="text-xs text-white/75">+500 pts si juste · 0 pt si faux</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => wsRef.current?.send(JSON.stringify({ type: 'PLACE_BET', bet: 'quitte_ou_double' }))}
                className={`tactile-btn flex items-center justify-between rounded-2xl bg-accent p-4 text-left text-white cursor-pointer ${
                  betChoice === 'quitte_ou_double' ? 'ring-4 ring-deep' : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-bold">
                    <Zap className="h-5 w-5" /> Quitte ou double !
                  </div>
                  <div className="text-xs text-white/90">+1 500 pts si juste · -500 pts si faux</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {phase === 'question' && question && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-bold leading-snug text-white/95">{question.titre}</h2>
              <TimerRing remaining={remaining} total={question.dureeSecondes} />
            </div>
            <PlayerInputs
              key={question.id}
              question={question}
              locked={locked}
              remaining={remaining}
              onDraftChange={(payload) => {
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({ type: 'DRAFT_ANSWER', payload }));
                }
              }}
              onSubmit={(payload) => {
                wsRef.current?.send(JSON.stringify({ type: 'SUBMIT_ANSWER', payload }));
              }}
            />
          </div>
        )}

        {phase === 'submitted' && (
          <div className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-mint" />
            <h2 className="font-serif text-2xl font-bold">Réponse enregistrée !</h2>
            <p className="text-sm text-white/80">En attente de la révélation des résultats au tableau…</p>
          </div>
        )}

        {phase === 'result' && playerResult && (
          <div
            className={`space-y-4 rounded-3xl p-7 text-center shadow-2xl ${
              !playerResult.aDesPoints
                ? 'bg-white/95 text-ink'
                : playerResult.estExacte
                ? 'bg-emerald-600 text-white'
                : playerResult.delta > 0
                ? 'bg-amber-500 text-ink'
                : 'bg-red-600 text-white'
            }`}
          >
            {!playerResult.aDesPoints ? (
              <>
                <CheckCircle2 className="mx-auto h-12 w-12 text-deep" />
                <h2 className="font-serif text-2xl font-bold">Merci pour votre participation !</h2>
              </>
            ) : playerResult.estExacte ? (
              <>
                <CheckCircle2 className="mx-auto h-12 w-12" />
                <h2 className="font-serif text-3xl font-bold">Bravo !</h2>
                <p className="font-mono text-2xl font-black">+{playerResult.delta} pts</p>
              </>
            ) : playerResult.delta > 0 ? (
              <>
                <CheckCircle2 className="mx-auto h-12 w-12" />
                <h2 className="font-serif text-2xl font-bold">Presque ! Points partiels</h2>
                <p className="font-mono text-2xl font-black">+{playerResult.delta} pts</p>
              </>
            ) : (
              <>
                <XCircle className="mx-auto h-12 w-12" />
                <h2 className="font-serif text-2xl font-bold">
                  {playerResult.answered ? 'Dommage !' : 'Temps écoulé'}
                </h2>
                <p className="font-mono text-xl font-bold">
                  {playerResult.delta < 0 ? `${playerResult.delta} pts` : '0 pt'}
                </p>
              </>
            )}

            {playerResult.rank && (
              <p className="text-sm font-semibold opacity-90">
                Classement actuel : {playerResult.rank}e sur {playerResult.totalPlayers}
              </p>
            )}
            {playerResult.explication && (
              <p className="rounded-xl bg-black/15 px-4 py-2.5 text-xs font-medium">{playerResult.explication}</p>
            )}
          </div>
        )}

        {phase === 'leaderboard' && (
          <div className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-8 text-center">
            <Trophy className="mx-auto h-10 w-10 text-amber-300" />
            <h2 className="font-serif text-2xl font-bold">Regardez le classement au tableau !</h2>
            {leaderboardRank ? (
              <p className="text-base font-bold text-mint">
                Vous êtes {leaderboardRank.rank === 1 ? '1er' : `${leaderboardRank.rank}e`} sur {leaderboardRank.total}
                {leaderboardRank.rank === 1
                  ? ' · En tête du classement !'
                  : leaderboardRank.aheadName && leaderboardRank.gapAhead !== null
                  ? ` · À ${leaderboardRank.gapAhead} pt${leaderboardRank.gapAhead > 1 ? 's' : ''} de ${leaderboardRank.aheadName}`
                  : ''}
              </p>
            ) : null}
            <p className="text-sm text-white/80">Votre score : {score} pts</p>
          </div>
        )}

        {phase === 'podium' && finalSummary && (
          <div className="space-y-4 rounded-3xl bg-white/95 p-7 text-center text-ink shadow-2xl">
            <Trophy className="mx-auto h-12 w-12 text-amber-500" />
            <h2 className="font-serif text-3xl font-bold">Partie terminée !</h2>
            <p className="text-lg font-bold text-deep">
              Vous terminez {monRangFinal > 0 ? `${monRangFinal}e` : ''} avec {score} points
            </p>
            <button
              type="button"
              onClick={onQuitter}
              className="rounded-xl bg-deep px-5 py-2.5 text-sm font-bold text-cream cursor-pointer"
            >
              Retour à l’accueil
            </button>
          </div>
        )}
        </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
