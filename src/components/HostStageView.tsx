import { motion } from 'motion/react';
import { Award, CheckCircle2, EyeOff, Flame, Lock, Sparkles, Trophy, Volume2, Zap } from 'lucide-react';
import {
  COULEURS_EQUIPES,
  FinalSummaryPayload,
  PublicQuestionPayload,
  Question,
  RoundResultsPayload,
} from '../types';
import { ConfettiBurst, FormeChoix, PALETTE_CHOIX } from './GamePrimitives';

interface HostStageQuestionProps {
  questionBrute: Question;
  questionPublique: PublicQuestionPayload;
  locked: boolean;
  clueStep: number;
  remaining: number;
  wordCloud: Array<{ mot: string; count: number }>;
  pollLive: number[] | null;
  onReplayAudio: () => void;
  onUnlockNow: () => void;
  onNextClue: () => void;
  onHideCloudWord: (mot: string) => void;
}

export function HostStageQuestion({
  questionBrute,
  questionPublique,
  locked,
  clueStep,
  remaining,
  wordCloud,
  pollLive,
  onReplayAudio,
  onUnlockNow,
  onNextClue,
  onHideCloudWord,
}: HostStageQuestionProps) {
  const totalSec = Math.max(5, questionPublique.dureeSecondes || 20);
  const elapsedFraction = Math.max(0, Math.min(1, (totalSec - remaining) / totalSec));
  const revealedTilesCount = Math.min(16, Math.floor(elapsedFraction * 14) + 2);
  const tileOrder = [5, 10, 2, 13, 7, 8, 0, 15, 3, 12, 6, 9, 1, 14, 4, 11];
  const openTiles = new Set(tileOrder.slice(0, revealedTilesCount));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/15 bg-white/96 p-7 text-ink shadow-2xl sm:p-10">
        <h2 className="text-center font-serif text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
          {questionPublique.titre}
        </h2>

        {questionPublique.imageIllustration && questionBrute.type !== 'revelation_progressive' && (
          <div className="mt-6 flex justify-center">
            <img
              src={questionPublique.imageIllustration}
              alt=""
              className="max-h-[46vh] rounded-2xl border border-line object-contain shadow-sm"
            />
          </div>
        )}

        {questionBrute.type === 'epingle_image' && questionPublique.imageCible && (
          <div className="mt-6 flex justify-center">
            <img
              src={questionPublique.imageCible}
              alt="Support visuel"
              className="max-h-[46vh] rounded-2xl border border-line object-contain shadow-sm"
            />
          </div>
        )}

        {questionBrute.type === 'revelation_progressive' && questionBrute.modeRevelation === 'image' && (
          <div className="mt-6 flex justify-center">
            <div className="relative overflow-hidden rounded-2xl border-4 border-deep shadow-lg">
              {questionPublique.imageIllustration && (
                <img src={questionPublique.imageIllustration} alt="" className="block max-h-[46vh] w-auto" />
              )}
              <div className="absolute inset-0 grid grid-cols-4 grid-rows-4">
                {Array.from({ length: 16 }, (_, idx) => {
                  const visible = openTiles.has(idx);
                  return (
                    <div
                      key={idx}
                      className={`grid place-items-center border border-white/15 font-mono text-2xl font-bold text-white/60 transition-opacity duration-500 ${
                        visible ? 'opacity-0' : 'bg-deep/95 opacity-100'
                      }`}
                    >
                      {idx + 1}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {questionBrute.type === 'revelation_progressive' && questionBrute.modeRevelation === 'indices' && (
          <div className="mt-7 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
              {(questionBrute.indices || ['', '', '']).map((ind, idx) => {
                const ouvert = idx <= clueStep;
                const pts = [1000, 700, 400][idx];
                return (
                  <div
                    key={idx}
                    className={`flex min-h-40 flex-col justify-between rounded-2xl border-2 p-6 transition-all sm:p-7 ${
                      ouvert ? 'border-deep bg-mint/40 text-ink shadow-sm' : 'border-dashed border-line bg-paper text-muted'
                    }`}
                  >
                    <div className="text-sm font-extrabold uppercase tracking-wider text-accent sm:text-base lg:text-lg">
                      Indice {idx + 1} · {pts} pts max
                    </div>
                    <p className="mt-3 text-xl font-bold leading-snug sm:text-2xl lg:text-3xl">
                      {ouvert ? ind : 'Indice masqué…'}
                    </p>
                  </div>
                );
              })}
            </div>
            {clueStep < 2 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onNextClue}
                  className="rounded-xl bg-deep px-6 py-3 text-base font-bold text-cream hover:bg-deeper sm:text-lg cursor-pointer"
                >
                  Dévoiler l’indice suivant ({[1000, 700, 400][clueStep + 1]} pts max)
                </button>
              </div>
            )}
          </div>
        )}

        {questionBrute.type === 'audio_ecoute' && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 rounded-2xl bg-paper p-5">
            <button
              type="button"
              onClick={onReplayAudio}
              className="inline-flex items-center gap-2 rounded-xl bg-deep px-5 py-3 text-base font-bold text-cream hover:bg-deeper sm:text-lg cursor-pointer"
            >
              <Volume2 className="h-5 w-5" /> Réécouter l’extrait
            </button>
            {locked && (
              <button
                type="button"
                onClick={onUnlockNow}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-base font-bold text-white hover:bg-accent-dark sm:text-lg cursor-pointer"
              >
                <Lock className="h-5 w-5" /> Déverrouiller les réponses maintenant
              </button>
            )}
          </div>
        )}

        {questionBrute.type === 'phrase_trous' && (
          <p className="mt-6 rounded-2xl bg-paper px-6 py-6 text-center text-2xl font-semibold leading-relaxed text-deep sm:text-3xl lg:text-4xl">
            {questionBrute.texteAvecTrous.replace(/\{(\d+)\}/g, ' ______ ')}
          </p>
        )}

        {questionBrute.type === 'chasse_faute' && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {questionBrute.segments.map((seg, i) => (
              <span
                key={i}
                className="rounded-xl border border-line bg-paper px-5 py-3 text-xl font-semibold text-ink sm:text-2xl lg:text-3xl"
              >
                {seg}
              </span>
            ))}
          </div>
        )}

        {questionBrute.type === 'nuage_mots' && (
          <div className="mt-6">
            <p className="mb-3 text-center text-sm font-semibold uppercase tracking-wider text-muted sm:text-base">
              Cliquez sur un mot pour le masquer instantanément
            </p>
            <div className="flex min-h-44 flex-wrap items-center justify-center gap-3.5 rounded-2xl bg-paper p-6">
              {wordCloud.length === 0 ? (
                <span className="text-lg text-muted">En attente des premiers mots…</span>
              ) : (
                wordCloud.map((item, idx) => {
                  const scale = Math.min(3.2, 1.4 + (item.count - 1) * 0.3);
                  return (
                    <button
                      key={item.mot}
                      type="button"
                      onClick={() => onHideCloudWord(item.mot)}
                      title="Masquer ce mot"
                      style={{ fontSize: `${scale}rem` }}
                      className={`group inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-bold transition-transform hover:scale-105 cursor-pointer ${
                        idx % 2 === 0 ? 'bg-deep text-cream' : 'bg-accent text-white'
                      }`}
                    >
                      <span>{item.mot}</span>
                      <EyeOff className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Choix visibles sur le grand écran pour QCM, Vrai/Faux, Sondage et sous-formats QCM */}
      {(questionPublique.choix || questionBrute.type === 'vrai_faux') && (
        <div className="grid gap-4 sm:grid-cols-2">
          {questionBrute.type === 'vrai_faux'
            ? [questionBrute.libelleVrai, questionBrute.libelleFaux].map((label, idx) => {
                const pal = PALETTE_CHOIX[idx];
                return (
                  <div
                    key={idx}
                    style={{ backgroundColor: pal.bg }}
                    className="tactile-btn flex items-center gap-4 rounded-2xl px-6 py-6 text-white shadow-lg"
                  >
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white/20">
                      <FormeChoix index={idx} className="h-7 w-7" />
                    </span>
                    <span className="text-2xl font-bold sm:text-3xl lg:text-4xl">{label}</span>
                  </div>
                );
              })
            : (questionPublique.choix || []).map((c, idx) => {
                const pal = PALETTE_CHOIX[idx % PALETTE_CHOIX.length];
                const liveCount = pollLive ? pollLive[idx] || 0 : null;
                return (
                  <div
                    key={idx}
                    style={{ backgroundColor: pal.bg }}
                    className="tactile-btn flex items-center justify-between gap-4 rounded-2xl px-6 py-5 text-white shadow-lg"
                  >
                    <div className="flex items-center gap-4">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/20">
                        <FormeChoix index={idx} className="h-6 w-6" />
                      </span>
                      <span className="text-xl font-bold sm:text-2xl lg:text-3xl">{c}</span>
                    </div>
                    {liveCount !== null && (
                      <span className="rounded-lg bg-black/25 px-3.5 py-1.5 font-mono text-xl font-extrabold sm:text-2xl">
                        {liveCount}
                      </span>
                    )}
                  </div>
                );
              })}
        </div>
      )}
    </div>
  );
}

export function HostStageResults({
  questionBrute,
  results,
}: {
  questionBrute: Question;
  results: RoundResultsPayload;
}) {
  const sol = results.solution;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-white/15 bg-white/96 p-7 text-ink shadow-2xl sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <h2 className="font-serif text-2xl font-bold text-ink sm:text-3xl lg:text-4xl">{questionBrute.titre}</h2>
          {results.aDesPoints && typeof results.agregats.tauxReussitePct === 'number' && (
            <span className="rounded-full bg-mint px-5 py-2 text-base font-bold text-deep sm:text-lg">
              {results.agregats.tauxReussitePct} % de réussite ({results.answeredCount}/{results.playersCount})
            </span>
          )}
        </div>

        {/* Visualisation selon le format */}
        {results.agregats.distribution && (questionBrute.type === 'qcm_unique' || questionBrute.type === 'qcm_multiple' || questionBrute.type === 'sondage' || ((questionBrute.type === 'revelation_progressive' || questionBrute.type === 'audio_ecoute') && questionBrute.modeReponse === 'qcm')) && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {(('choix' in questionBrute && questionBrute.choix) || []).map((label, idx) => {
              const count = results.agregats.distribution?.[idx] || 0;
              const maxCount = Math.max(1, ...(results.agregats.distribution || [1]));
              const pct = Math.round((count / maxCount) * 100);
              const isCorrect =
                questionBrute.type === 'sondage'
                  ? false
                  : Array.isArray(sol.indicesCorrects)
                  ? (sol.indicesCorrects as number[]).includes(idx)
                  : Number(sol.indexCorrect) === idx;
              const pal = PALETTE_CHOIX[idx % PALETTE_CHOIX.length];
              return (
                <div
                  key={idx}
                  className={`rounded-2xl border p-5 ${
                    isCorrect ? 'border-good bg-emerald-50 ring-2 ring-good/30' : 'border-line bg-paper'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-lg font-bold sm:text-xl lg:text-2xl">
                      <span
                        style={{ backgroundColor: pal.bg }}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white"
                      >
                        <FormeChoix index={idx} className="h-5 w-5" />
                      </span>
                      <span>{label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isCorrect && <CheckCircle2 className="h-6 w-6 text-good" />}
                      <span className="font-mono text-xl font-extrabold sm:text-2xl">{count}</span>
                    </div>
                  </div>
                  <div className="mt-3 h-3.5 overflow-hidden rounded-full bg-white">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: pal.bg }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {questionBrute.type === 'vrai_faux' && results.agregats.vraiFauxCounts && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              { label: questionBrute.libelleVrai, count: results.agregats.vraiFauxCounts.vrai, ok: Boolean(sol.correct), idx: 0 },
              { label: questionBrute.libelleFaux, count: results.agregats.vraiFauxCounts.faux, ok: !sol.correct, idx: 1 },
            ].map((item) => (
              <div
                key={item.idx}
                className={`flex items-center justify-between rounded-2xl border p-6 ${
                  item.ok ? 'border-good bg-emerald-50 ring-2 ring-good/30' : 'border-line bg-paper'
                }`}
              >
                <span className="text-2xl font-bold sm:text-3xl">{item.label}</span>
                <div className="flex items-center gap-2.5">
                  {item.ok && <CheckCircle2 className="h-7 w-7 text-good" />}
                  <span className="font-mono text-3xl font-extrabold">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {questionBrute.type === 'epingle_image' && (
          <div className="mt-6 flex flex-col items-center gap-3">
            <div className="relative inline-block overflow-hidden rounded-2xl border-2 border-deep">
              <EpingleResultsOverlay
                question={questionBrute}
                points={results.agregats.epinglePoints || []}
              />
            </div>
            <p className="text-sm text-muted">
              Vert : dans la cible · Rouge : hors cible ({(results.agregats.epinglePoints || []).length} épingles affichées)
            </p>
          </div>
        )}

        {questionBrute.type === 'curseur' && (
          <div className="mt-6 space-y-3 rounded-2xl bg-paper p-6">
            <div className="flex flex-wrap items-center justify-center gap-8 text-center">
              <div>
                <div className="text-sm uppercase text-muted sm:text-base">Valeur exacte</div>
                <div className="font-mono text-4xl font-extrabold text-good sm:text-5xl">
                  {String(sol.valeurExacte)} {questionBrute.unite}
                </div>
              </div>
              {results.agregats.curseurMoyenne !== null && (
                <div>
                  <div className="text-sm uppercase text-muted sm:text-base">Moyenne de la classe</div>
                  <div className="font-mono text-3xl font-bold text-deep sm:text-4xl">
                    {results.agregats.curseurMoyenne} {questionBrute.unite}
                  </div>
                </div>
              )}
              {results.agregats.curseurMediane !== null && (
                <div>
                  <div className="text-sm uppercase text-muted sm:text-base">Médiane</div>
                  <div className="font-mono text-3xl font-bold text-ink sm:text-4xl">
                    {results.agregats.curseurMediane} {questionBrute.unite}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {questionBrute.type === 'chasse_faute' && (
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {questionBrute.segments.map((seg, idx) => {
              const faute = idx === questionBrute.indexFaute;
              const votes = results.agregats.distribution?.[idx] || 0;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border px-4 py-2.5 text-lg font-semibold sm:text-2xl ${
                    faute ? 'border-good bg-emerald-100 text-emerald-950 ring-2 ring-good/40' : 'border-line bg-paper text-muted'
                  }`}
                >
                  <span>{seg}</span>
                  <span className="ml-2 rounded bg-white/80 px-2 py-0.5 font-mono text-sm">{votes}</span>
                </div>
              );
            })}
            {questionBrute.correction && (
              <p className="mt-3 w-full text-center text-xl font-bold text-good sm:text-2xl">
                Correction : « {questionBrute.correction} »
              </p>
            )}
          </div>
        )}

        {questionBrute.type === 'ordre' && (
          <ol className="mt-6 grid gap-3 sm:grid-cols-2">
            {questionBrute.elementsDansOrdre.map((el, i) => (
              <li
                key={i}
                className="flex items-center gap-3.5 rounded-xl border border-good/30 bg-emerald-50 p-4 text-lg font-semibold sm:text-xl lg:text-2xl"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-good text-base font-bold text-white">
                  {i + 1}
                </span>
                <span>{el}</span>
              </li>
            ))}
          </ol>
        )}

        {questionBrute.type === 'paires' && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {questionBrute.paires.map((p, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl border border-good/30 bg-emerald-50 px-5 py-3.5 text-lg font-semibold sm:text-xl"
              >
                <span>{p.gauche}</span>
                <span className="text-good">→</span>
                <span>{p.droite}</span>
              </div>
            ))}
          </div>
        )}

        {questionBrute.type === 'categories' && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {questionBrute.categories.map((cat, cIdx) => (
              <div key={cIdx} className="rounded-2xl border border-line bg-paper p-4">
                <div className="mb-2.5 text-lg font-bold text-deep sm:text-xl">{cat}</div>
                <div className="flex flex-wrap gap-2">
                  {questionBrute.elements
                    .filter((e) => e.categorieIndex === cIdx)
                    .map((e, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-emerald-100 px-3 py-1.5 text-base font-semibold text-emerald-950 sm:text-lg"
                      >
                        {e.texte}
                      </span>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {(questionBrute.type === 'texte_court' ||
          questionBrute.type === 'lettres_melangees' ||
          questionBrute.type === 'phrase_trous' ||
          ((questionBrute.type === 'revelation_progressive' || questionBrute.type === 'audio_ecoute') &&
            questionBrute.modeReponse === 'texte')) && (
          <div className="mt-6 space-y-3 rounded-2xl bg-emerald-50 p-6 text-center">
            <div className="text-sm font-bold uppercase tracking-wider text-good sm:text-base">Réponse attendue</div>
            <div className="text-3xl font-extrabold text-emerald-950 sm:text-4xl lg:text-5xl">
              {questionBrute.type === 'lettres_melangees'
                ? questionBrute.cible
                : questionBrute.type === 'phrase_trous'
                ? questionBrute.trous.map((t) => t.reponse).join(' · ')
                : (questionBrute.reponsesAcceptees || []).join(' / ')}
            </div>
            {results.agregats.reponsesTexteFrequentes && results.agregats.reponsesTexteFrequentes.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                {results.agregats.reponsesTexteFrequentes.map((r, i) => (
                  <span
                    key={i}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-bold sm:text-base ${
                      r.ok ? 'bg-good text-white' : 'bg-white text-muted border border-line'
                    }`}
                  >
                    {r.texte} ({r.count})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {questionBrute.type === 'nuage_mots' && (
          <div className="mt-6 flex flex-wrap justify-center gap-3 rounded-2xl bg-paper p-6">
            {(results.agregats.nuageMots || []).map((m) => (
              <span key={m.mot} className="rounded-xl bg-deep px-4 py-2 text-lg font-bold text-cream sm:text-2xl">
                {m.mot} <span className="opacity-70">×{m.count}</span>
              </span>
            ))}
          </div>
        )}

        {results.explication && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-mint/45 px-6 py-4 text-lg font-medium leading-relaxed text-deep sm:text-xl lg:text-2xl">
            <strong>À retenir :</strong> {results.explication}
          </div>
        )}
      </div>
    </div>
  );
}

function EpingleResultsOverlay({
  question,
  points,
}: {
  question: Extract<Question, { type: 'epingle_image' }>;
  points: Array<{ x: number; y: number; ok: boolean }>;
}) {
  const z = question.zone;
  // L'image résolue est passée via un événement ou stockée ; ici on utilise un data-attribut si media:
  return (
    <div className="relative inline-block min-h-48 min-w-64 bg-paper">
      {question.imageCible && !question.imageCible.startsWith('media:') && (
        <img src={question.imageCible} alt="Résultats sur image" className="block max-h-80 w-auto" />
      )}
      {z.forme === 'cercle' ? (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-emerald-500 bg-emerald-400/25"
          style={{
            left: `${z.x}%`,
            top: `${z.y}%`,
            width: `${(z.rayon || 12) * 2}%`,
            aspectRatio: '1 / 1',
          }}
        />
      ) : (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border-4 border-emerald-500 bg-emerald-400/25"
          style={{
            left: `${z.x}%`,
            top: `${z.y}%`,
            width: `${z.largeur || 20}%`,
            height: `${z.hauteur || 20}%`,
          }}
        />
      )}
      {points.map((pt, i) => (
        <span
          key={i}
          className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-xs ${
            pt.ok ? 'bg-emerald-500' : 'bg-red-500'
          }`}
          style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
        />
      ))}
    </div>
  );
}

export function HostLeaderboardView({
  leaderboard,
  teamLeaderboard,
}: {
  leaderboard: RoundResultsPayload['leaderboard'];
  teamLeaderboard: RoundResultsPayload['teamLeaderboard'];
}) {
  return (
    <div className="space-y-6">
      {teamLeaderboard.length > 0 && (
        <div className="rounded-3xl border border-white/15 bg-white/95 p-7 text-ink shadow-2xl">
          <h2 className="mb-4 font-serif text-3xl font-bold sm:text-4xl">Classement des équipes (score moyen)</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {teamLeaderboard.map((t, idx) => {
              const info = COULEURS_EQUIPES[t.teamIndex % COULEURS_EQUIPES.length];
              return (
                <div key={t.teamIndex} className="rounded-2xl border border-line bg-paper p-5">
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-full px-3 py-1 text-sm font-bold text-white"
                      style={{ backgroundColor: info.bg }}
                    >
                      #{idx + 1} · {t.name}
                    </span>
                    <span className="text-sm text-muted">{t.membersCount} j.</span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-extrabold text-ink sm:text-3xl">{t.scoreMoyen} pts</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-white/15 bg-white/95 p-7 text-ink shadow-2xl">
        <h2 className="mb-4 font-serif text-3xl font-bold sm:text-4xl">Top joueurs</h2>
        <div className="space-y-2.5">
          {leaderboard.slice(0, 8).map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-2xl border border-line bg-paper px-5 py-3.5"
            >
              <div className="flex items-center gap-3.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-deep font-mono text-base font-bold text-cream">
                  {idx + 1}
                </span>
                <span className="text-xl font-bold sm:text-2xl">{p.name}</span>
                {p.streak >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
                    <Flame className="h-4 w-4" /> {p.streak}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3.5 font-mono">
                {p.delta !== 0 && (
                  <span className={`text-base font-bold sm:text-lg ${p.delta > 0 ? 'text-good' : 'text-bad'}`}>
                    {p.delta > 0 ? `+${p.delta}` : p.delta}
                  </span>
                )}
                <span className="text-2xl font-extrabold text-ink sm:text-3xl">{p.score}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HostFinalPodiumView({ summary }: { summary: FinalSummaryPayload }) {
  const top3 = summary.leaderboard.slice(0, 3);
  const ordrePodium = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="relative space-y-6">
      <ConfettiBurst />

      <div className="relative z-20 rounded-3xl border border-white/15 bg-white/96 p-7 text-center text-ink shadow-2xl sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-5 py-1.5 text-base font-bold text-amber-900">
          <Trophy className="h-5 w-5" /> Podium final
        </div>
        <h2 className="mt-3 font-serif text-3xl font-bold sm:text-5xl">Félicitations à tous les participants !</h2>

        <div className="mt-8 grid items-end gap-5 sm:grid-cols-3">
          {ordrePodium.map((p, idx) => {
            const rang = summary.leaderboard.findIndex((x) => x.id === p.id) + 1;
            const hauteur = rang === 1 ? 'min-h-48 bg-amber-100 border-amber-400' : rang === 2 ? 'min-h-40 bg-slate-100 border-slate-300' : 'min-h-32 bg-orange-50 border-orange-300';
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 28, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.45, delay: (3 - rang) * 0.14 + idx * 0.04 }}
                className={`flex flex-col justify-between rounded-2xl border-2 p-6 shadow-md ${hauteur}`}
              >
                <div className="font-mono text-3xl font-black text-deep">#{rang}</div>
                <div className="my-2 text-2xl font-extrabold text-ink sm:text-3xl">{p.name}</div>
                <div className="font-mono text-2xl font-black text-accent sm:text-3xl">{p.score} pts</div>
              </motion.div>
            );
          })}
        </div>

        {/* Mentions ludiques */}
        <div className="mt-8 grid gap-4 text-left sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-paper p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase text-accent">
              <Zap className="h-4 w-4" /> Réflexe éclair
            </div>
            <p className="mt-1.5 text-xl font-bold sm:text-2xl">
              {summary.mentions.reflexeEclair ? summary.mentions.reflexeEclair.name : '—'}
            </p>
            <p className="text-sm text-muted sm:text-base">
              {summary.mentions.reflexeEclair ? `${summary.mentions.reflexeEclair.avgLatencyMs} ms en moyenne` : 'Non attribué'}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase text-deep">
              <Flame className="h-4 w-4" /> Série impériale
            </div>
            <p className="mt-1.5 text-xl font-bold sm:text-2xl">
              {summary.mentions.serieImperiale ? summary.mentions.serieImperiale.name : '—'}
            </p>
            <p className="text-sm text-muted sm:text-base">
              {summary.mentions.serieImperiale ? `${summary.mentions.serieImperiale.bestStreak} bonnes réponses de suite` : 'Aucune série ≥ 2'}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase text-good">
              <Award className="h-4 w-4" /> Plus belle remontée
            </div>
            <p className="mt-1.5 text-xl font-bold sm:text-2xl">
              {summary.mentions.plusBelleRemontee ? summary.mentions.plusBelleRemontee.name : '—'}
            </p>
            <p className="text-sm text-muted sm:text-base">
              {summary.mentions.plusBelleRemontee
                ? `+${summary.mentions.plusBelleRemontee.gain} place(s) depuis la mi-partie`
                : 'Classement stable'}
            </p>
          </div>
        </div>
      </div>

      {summary.teamLeaderboard.length > 0 && (
        <div className="relative z-20 rounded-3xl border border-white/15 bg-white/95 p-7 text-ink shadow-xl">
          <h3 className="mb-3 flex items-center gap-2 font-serif text-2xl font-bold sm:text-3xl">
            <Sparkles className="h-6 w-6 text-accent" /> Classement final des équipes
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {summary.teamLeaderboard.map((t, i) => (
              <div key={t.teamIndex} className="rounded-xl border border-line bg-paper p-4">
                <div className="text-base font-bold sm:text-lg">
                  #{i + 1} · {t.name}
                </div>
                <div className="font-mono text-xl font-extrabold text-deep sm:text-2xl">{t.scoreMoyen} pts / joueur</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
