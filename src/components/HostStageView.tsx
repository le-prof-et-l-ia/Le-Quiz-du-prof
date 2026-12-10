import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Crown,
  EyeOff,
  Flame,
  Lock,
  Rocket,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  COULEURS_EQUIPES,
  FinalSummaryPayload,
  PublicQuestionPayload,
  Question,
  RoundResultsPayload,
} from '../types';
import { BadgeEquipe, ConfettiBurst, FormeChoix, PALETTE_CHOIX } from './GamePrimitives';

export interface PreviousStandings {
  players: Record<string, { rank: number; score: number }>;
  teams: Record<number, { rank: number; scoreMoyen: number }>;
}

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

  const showIllustration = Boolean(
    questionPublique.imageIllustration &&
      questionBrute.type !== 'revelation_progressive' &&
      questionBrute.type !== 'epingle_image'
  );
  const showEpingleImage = Boolean(questionBrute.type === 'epingle_image' && questionPublique.imageCible);
  const showProgressiveImage = Boolean(
    questionBrute.type === 'revelation_progressive' &&
      questionBrute.modeRevelation === 'image' &&
      questionPublique.imageIllustration
  );
  const hasImage = showIllustration || showEpingleImage || showProgressiveImage;

  const nbChoix =
    questionBrute.type === 'vrai_faux'
      ? 2
      : Array.isArray(questionPublique.choix)
      ? questionPublique.choix.length
      : 0;
  const choiceRows = nbChoix > 0 ? Math.ceil(nbChoix / 2) : 0;
  const hasExtraBody =
    questionBrute.type === 'audio_ecoute' ||
    questionBrute.type === 'phrase_trous' ||
    questionBrute.type === 'chasse_faute' ||
    questionBrute.type === 'nuage_mots' ||
    (questionBrute.type === 'revelation_progressive' && questionBrute.modeRevelation === 'indices');

  const reservedPx =
    380 +
    (choiceRows > 0 ? choiceRows * 84 + 4 : 0) +
    (questionBrute.type === 'nuage_mots' ? 220 : hasExtraBody ? 100 : 0);
  const maxCapPx = choiceRows >= 2 ? 360 : choiceRows === 1 ? 420 : 460;
  const imageMaxHeight = `clamp(120px, calc(100dvh - ${reservedPx}px), ${maxCapPx}px)`;

  return (
    <div className={hasImage ? 'space-y-3 sm:space-y-4' : 'space-y-6'}>
      <div
        className={`rounded-3xl border border-white/15 bg-white/96 text-ink shadow-2xl ${
          hasImage ? 'p-4 sm:p-6' : 'p-7 sm:p-10'
        }`}
      >
        <h2
          className={`text-center font-serif font-bold leading-tight ${
            hasImage ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-3xl sm:text-4xl lg:text-5xl'
          }`}
        >
          {questionPublique.titre}
        </h2>

        {showIllustration && (
          <div className={hasImage ? 'mt-3 sm:mt-4 flex justify-center' : 'mt-6 flex justify-center'}>
            <img
              src={questionPublique.imageIllustration}
              alt=""
              style={{ maxHeight: imageMaxHeight }}
              className="max-w-full w-auto rounded-2xl border border-line object-contain shadow-sm"
            />
          </div>
        )}

        {showEpingleImage && (
          <div className={hasImage ? 'mt-3 sm:mt-4 flex justify-center' : 'mt-6 flex justify-center'}>
            <img
              src={questionPublique.imageCible}
              alt="Support visuel"
              style={{ maxHeight: imageMaxHeight }}
              className="max-w-full w-auto rounded-2xl border border-line object-contain shadow-sm"
            />
          </div>
        )}

        {showProgressiveImage && (
          <div className={hasImage ? 'mt-3 sm:mt-4 flex justify-center' : 'mt-6 flex justify-center'}>
            <div className="relative inline-block max-w-full overflow-hidden rounded-2xl border-4 border-deep shadow-lg">
              {questionPublique.imageIllustration && (
                <img
                  src={questionPublique.imageIllustration}
                  alt=""
                  style={{ maxHeight: imageMaxHeight }}
                  className="block max-w-full w-auto object-contain"
                />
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
        <div className={`grid sm:grid-cols-2 ${hasImage ? 'gap-3' : 'gap-4'}`}>
          {questionBrute.type === 'vrai_faux'
            ? [questionBrute.libelleVrai, questionBrute.libelleFaux].map((label, idx) => {
                const pal = PALETTE_CHOIX[idx];
                return (
                  <div
                    key={idx}
                    style={{ backgroundColor: pal.bg }}
                    className={`tactile-btn flex items-center gap-4 rounded-2xl text-white shadow-lg ${
                      hasImage ? 'px-5 py-4' : 'px-6 py-6'
                    }`}
                  >
                    <span
                      className={`grid shrink-0 place-items-center rounded-xl bg-white/20 ${
                        hasImage ? 'h-11 w-11' : 'h-14 w-14'
                      }`}
                    >
                      <FormeChoix index={idx} className={hasImage ? 'h-6 w-6' : 'h-7 w-7'} />
                    </span>
                    <span
                      className={`font-bold ${
                        hasImage ? 'text-xl sm:text-2xl lg:text-3xl' : 'text-2xl sm:text-3xl lg:text-4xl'
                      }`}
                    >
                      {label}
                    </span>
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
                    className={`tactile-btn flex items-center justify-between gap-4 rounded-2xl text-white shadow-lg ${
                      hasImage ? 'px-5 py-3.5' : 'px-6 py-5'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`grid shrink-0 place-items-center rounded-xl bg-white/20 ${
                          hasImage ? 'h-10 w-10' : 'h-12 w-12'
                        }`}
                      >
                        <FormeChoix index={idx} className={hasImage ? 'h-5 w-5' : 'h-6 w-6'} />
                      </span>
                      <span
                        className={`font-bold ${
                          hasImage ? 'text-lg sm:text-xl lg:text-2xl' : 'text-xl sm:text-2xl lg:text-3xl'
                        }`}
                      >
                        {c}
                      </span>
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
        <img src={question.imageCible} alt="Résultats sur image" className="block max-h-[min(42dvh,320px)] max-w-full w-auto" />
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

function AnimatedScore({
  from,
  to,
  active,
  instant,
}: {
  from: number;
  to: number;
  active: boolean;
  instant: boolean;
}) {
  const [val, setVal] = useState(instant ? to : from);

  useEffect(() => {
    if (instant) {
      setVal(to);
      return;
    }
    if (!active) {
      setVal(from);
      return;
    }
    if (from === to) {
      setVal(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 650;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(from + (to - from) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, active, instant]);

  return <>{val}</>;
}

export function HostLeaderboardView({
  leaderboard,
  teamLeaderboard,
  roundIndex,
  totalQuestions,
  previousStandings,
}: {
  leaderboard: RoundResultsPayload['leaderboard'];
  teamLeaderboard: RoundResultsPayload['teamLeaderboard'];
  roundIndex: number;
  totalQuestions: number;
  previousStandings: PreviousStandings | null;
}) {
  const prefersReducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  const enriched = useMemo(
    () =>
      leaderboard.map((p, idx) => {
        const newRank = idx + 1;
        const prev = previousStandings?.players[p.id];
        const prevRank = prev ? prev.rank : newRank;
        const prevScore = prev ? prev.score : 0;
        const rankGain = prev ? prev.rank - newRank : 0;
        return {
          ...p,
          newRank,
          prevRank,
          prevScore,
          rankGain,
        };
      }),
    [leaderboard, previousStandings]
  );

  const hasRankOrScoreChange = useMemo(() => {
    if (!previousStandings || prefersReducedMotion) return false;
    return enriched.some((p) => p.prevRank !== p.newRank || p.prevScore !== p.score);
  }, [enriched, previousStandings, prefersReducedMotion]);

  const [settled, setSettled] = useState(!hasRankOrScoreChange);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    setShowAll(false);
    if (!hasRankOrScoreChange) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const timer = window.setTimeout(() => setSettled(true), 650);
    return () => window.clearTimeout(timer);
  }, [hasRankOrScoreChange, roundIndex, leaderboard]);

  const highlight = useMemo(() => {
    if (enriched.length === 0) return null;
    const leader = enriched[0];
    if (previousStandings) {
      const prevLeaderId = Object.entries(previousStandings.players).find(([, v]) => v.rank === 1)?.[0];
      if (prevLeaderId && prevLeaderId !== leader.id && leader.score > 0) {
        return { kind: 'crown' as const, text: `${leader.name} prend la tête du classement !` };
      }
    }
    const biggestClimber = [...enriched].sort((a, b) => b.rankGain - a.rankGain)[0];
    if (biggestClimber && biggestClimber.rankGain >= 2) {
      return {
        kind: 'rocket' as const,
        text: `${biggestClimber.name} grimpe de ${biggestClimber.rankGain} places !`,
      };
    }
    const hotStreaker = [...enriched].sort((a, b) => b.streak - a.streak)[0];
    if (hotStreaker && hotStreaker.streak >= 3) {
      return {
        kind: 'flame' as const,
        text: `${hotStreaker.name} enchaîne ${hotStreaker.streak} bonnes réponses !`,
      };
    }
    if (enriched.length >= 2 && leader.score > 0 && leader.score - enriched[1].score <= 300) {
      const gap = leader.score - enriched[1].score;
      return {
        kind: 'zap' as const,
        text: gap === 0 ? 'Égalité parfaite en tête !' : `Coude à coude en tête : ${gap} pt${gap > 1 ? 's' : ''} d’écart !`,
      };
    }
    return null;
  }, [enriched, previousStandings]);

  const orderedEntries = useMemo(() => {
    const base = settled
      ? enriched
      : [...enriched].sort((a, b) => a.prevRank - b.prevRank || a.newRank - b.newRank);
    return showAll ? base : base.slice(0, 10);
  }, [enriched, settled, showAll]);

  const dense = orderedEntries.length > 5;
  const maxScore = Math.max(1, enriched[0]?.score || 0);

  return (
    <div className={dense ? 'space-y-2.5' : 'space-y-4'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-serif text-2xl font-bold text-white sm:text-3xl">Tableau des scores</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-mint">
            <Trophy className="h-3.5 w-3.5" />
            Classement provisoire · Question {roundIndex + 1} / {totalQuestions}
          </span>
        </div>

        {highlight && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-amber-100 px-3.5 py-1.5 text-xs font-extrabold text-amber-950 shadow-lg sm:text-sm"
          >
            {highlight.kind === 'crown' && <Crown className="h-4 w-4 text-amber-600" />}
            {highlight.kind === 'rocket' && <Rocket className="h-4 w-4 text-accent" />}
            {highlight.kind === 'flame' && <Flame className="h-4 w-4 text-orange-600" />}
            {highlight.kind === 'zap' && <Zap className="h-4 w-4 text-amber-600" />}
            <span>{highlight.text}</span>
          </motion.div>
        )}
      </div>

      {teamLeaderboard.length > 0 && (
        <div className="rounded-3xl border border-white/15 bg-white/95 p-4 text-ink shadow-2xl">
          <h3 className="mb-2.5 font-serif text-xl font-bold sm:text-2xl">Classement des équipes (score moyen)</h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {teamLeaderboard.map((t, idx) => {
              const info = COULEURS_EQUIPES[t.teamIndex % COULEURS_EQUIPES.length];
              const prevTeam = previousStandings?.teams[t.teamIndex];
              const teamGain = prevTeam ? prevTeam.rank - (idx + 1) : 0;
              return (
                <motion.div
                  key={t.teamIndex}
                  layout={!prefersReducedMotion}
                  transition={{ type: 'spring', stiffness: 180, damping: 22 }}
                  className="rounded-2xl border border-line bg-paper p-3 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                      style={{ backgroundColor: info.bg }}
                    >
                      #{idx + 1} · {t.name}
                    </span>
                    <span className="text-xs font-semibold text-muted">{t.membersCount} j.</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <div className="font-mono text-xl font-extrabold text-ink sm:text-2xl">
                      {t.scoreMoyen} <span className="text-xs font-bold text-muted">pts</span>
                    </div>
                    {settled && teamGain !== 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                          teamGain > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {teamGain > 0 ? `▲ +${teamGain}` : `▼ ${Math.abs(teamGain)}`}
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={`rounded-3xl border border-white/15 bg-white/95 text-ink shadow-2xl ${
          dense ? 'p-3 sm:p-3.5' : 'p-5 sm:p-6'
        }`}
      >
        <div className={`flex flex-wrap items-center justify-between gap-2 ${dense ? 'mb-2' : 'mb-3.5'}`}>
          <h3 className={`font-serif font-bold ${dense ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}>
            {showAll || enriched.length <= 10 ? 'Classement individuel' : 'Top 10'}
          </h3>
          {enriched.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="rounded-xl border border-line bg-paper px-3 py-1 text-xs font-bold text-deep hover:border-deep cursor-pointer sm:text-sm"
            >
              {showAll ? 'Revenir au top 10' : `Afficher les ${enriched.length} participants`}
            </button>
          )}
        </div>

        {enriched.length === 0 ? (
          <p className="py-8 text-center text-base text-muted">Aucun participant classé pour l’instant.</p>
        ) : (
          <div className={dense ? 'space-y-1' : 'space-y-2.5'}>
            {orderedEntries.map((p) => {
              const displayedRank = settled ? p.newRank : p.prevRank;
              const displayedScore = settled ? p.score : p.prevScore;
              const barPct = maxScore > 0 && p.score > 0 ? Math.max(4, Math.round((displayedScore / maxScore) * 100)) : 0;

              const cardTheme =
                displayedRank === 1
                  ? 'border-amber-400 bg-gradient-to-r from-amber-50 via-amber-100/70 to-white ring-2 ring-amber-300/60 shadow-md'
                  : displayedRank === 2
                  ? 'border-slate-300 bg-gradient-to-r from-slate-100/90 to-white shadow-xs'
                  : displayedRank === 3
                  ? 'border-orange-300 bg-gradient-to-r from-orange-50/90 to-white shadow-xs'
                  : 'border-line bg-white';

              const rankBadgeTheme =
                displayedRank === 1
                  ? 'bg-amber-400 text-amber-950'
                  : displayedRank === 2
                  ? 'bg-slate-300 text-slate-900'
                  : displayedRank === 3
                  ? 'bg-orange-300 text-orange-950'
                  : 'bg-deep text-cream';

              return (
                <motion.div
                  key={p.id}
                  layout={!prefersReducedMotion}
                  transition={{ type: 'spring', stiffness: 170, damping: 22 }}
                  className={`relative overflow-hidden rounded-2xl border ${
                    dense ? 'px-3.5 py-1 pb-2' : 'px-4 py-3 pb-4 sm:px-5'
                  } ${cardTheme}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid shrink-0 place-items-center rounded-xl font-mono font-black shadow-xs ${
                          dense ? 'h-7 w-7 text-sm' : 'h-10 w-10 text-lg'
                        } ${rankBadgeTheme}`}
                      >
                        {displayedRank === 1 ? (
                          <Crown className={dense ? 'h-4 w-4' : 'h-5 w-5'} />
                        ) : (
                          displayedRank
                        )}
                      </span>
                      <span
                        className={`truncate font-extrabold ${
                          dense ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                        }`}
                      >
                        {p.name}
                      </span>
                      {p.teamIndex !== null && <BadgeEquipe teamIndex={p.teamIndex} />}
                      {p.streak >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                          <Flame className="h-3 w-3 text-orange-600" /> {p.streak}
                        </span>
                      )}
                      {settled && p.rankGain !== 0 && (
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-extrabold ${
                            p.rankGain > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.rankGain > 0 ? `▲ +${p.rankGain}` : `▼ ${Math.abs(p.rankGain)}`}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 font-mono">
                      {settled && p.delta !== 0 && (
                        <motion.span
                          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.25 }}
                          className={`rounded-lg px-2 py-0.5 font-extrabold ${
                            dense ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                          } ${p.delta > 0 ? 'bg-emerald-100 text-good' : 'bg-red-100 text-bad'}`}
                        >
                          {p.delta > 0 ? `+${p.delta}` : p.delta}
                        </motion.span>
                      )}
                      <span
                        className={`min-w-16 text-right font-black text-ink ${
                          dense ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
                        }`}
                      >
                        <AnimatedScore
                          from={p.prevScore}
                          to={p.score}
                          active={settled}
                          instant={prefersReducedMotion}
                        />
                      </span>
                    </div>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 h-1 bg-black/8">
                    <motion.div
                      initial={false}
                      animate={{ width: `${barPct}%` }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.65, ease: 'easeOut' }}
                      className={`h-full ${
                        displayedRank === 1
                          ? 'bg-amber-400'
                          : displayedRank === 2
                          ? 'bg-slate-400'
                          : displayedRank === 3
                          ? 'bg-orange-400'
                          : 'bg-deep'
                      }`}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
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
