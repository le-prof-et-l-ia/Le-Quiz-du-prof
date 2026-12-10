import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, RotateCcw, Send } from 'lucide-react';
import { PublicQuestionPayload } from '../types';
import { FormeChoix, PALETTE_CHOIX } from './GamePrimitives';

interface PlayerInputsProps {
  question: PublicQuestionPayload;
  locked: boolean;
  remaining?: number;
  onDraftChange?: (payload: Record<string, unknown>) => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}

export default function PlayerInputs({ question, locked, remaining, onDraftChange, onSubmit }: PlayerInputsProps) {
  const [multiIndices, setMultiIndices] = useState<number[]>([]);
  const [ordreChoisis, setOrdreChoisis] = useState<string[]>([]);
  const [gaucheActive, setGaucheActive] = useState<number>(0);
  const [pairesChoisies, setPairesChoisies] = useState<Record<number, string>>({});
  const [affectationsCat, setAffectationsCat] = useState<Record<string, number>>({});
  const [texte, setTexte] = useState('');
  const [trousReponses, setTrousReponses] = useState<string[]>(() =>
    new Array((question.optionsParTrou || []).length || (question.texteAvecTrous?.match(/\{\d+\}/g) || []).length).fill('')
  );
  const [trouActif, setTrouActif] = useState(0);
  const [jetonsChoisis, setJetonsChoisis] = useState<number[]>([]);
  const [segmentChoisi, setSegmentChoisi] = useState<number | null>(null);
  const [pinPos, setPinPos] = useState<{ x: number; y: number } | null>(null);
  const [curseurVal, setCurseurVal] = useState<number>(() => {
    const min = question.min ?? 0;
    const max = question.max ?? 100;
    const pas = question.pas && question.pas > 0 ? question.pas : 1;
    return Math.min(max, Math.max(min, min + Math.round((max - min) / 2 / pas) * pas));
  });
  const [motsNuage, setMotsNuage] = useState<string[]>(() =>
    new Array(question.maxMotsParJoueur || 2).fill('')
  );

  const autoSubmittedRef = useRef(false);
  const onSubmitRef = useRef(onSubmit);
  const onDraftChangeRef = useRef(onDraftChange);
  onSubmitRef.current = onSubmit;
  onDraftChangeRef.current = onDraftChange;

  useEffect(() => {
    autoSubmittedRef.current = false;
  }, [question.id]);

  // Synchronise régulièrement la dernière position du curseur avec le serveur (filet de sécurité en fin de manche).
  useEffect(() => {
    if (question.type !== 'curseur' || locked || !onDraftChangeRef.current) return;
    const timer = setTimeout(() => {
      onDraftChangeRef.current?.({ valeur: curseurVal });
    }, 200);
    return () => clearTimeout(timer);
  }, [question.type, question.id, locked, curseurVal]);

  // Valide automatiquement la position actuelle du curseur à la fin du temps imparti.
  useEffect(() => {
    if (question.type !== 'curseur' || locked) return;
    if (remaining === undefined || remaining > 0 || autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    onSubmitRef.current({ valeur: curseurVal });
  }, [question.type, locked, remaining, curseurVal]);

  const elementsRestantsOrdre = useMemo(() => {
    const deja = new Set(ordreChoisis);
    return (question.elementsMelanges || []).filter((el) => !deja.has(el));
  }, [question.elementsMelanges, ordreChoisis]);

  if (locked) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-white/15 bg-white/10 p-8 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15">
          <Lock className="h-7 w-7 text-mint" />
        </span>
        <h2 className="font-serif text-2xl font-bold">Écoutez l’extrait…</h2>
        <p className="text-sm text-white/80">Les boutons de réponse se déverrouilleront automatiquement juste après.</p>
      </div>
    );
  }

  switch (question.type) {
    case 'qcm_unique':
    case 'sondage':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {(question.choix || []).map((c, idx) => {
            const pal = PALETTE_CHOIX[idx % PALETTE_CHOIX.length];
            const label = question.masquerChoixSurTelephone ? `Choix ${idx + 1}` : c;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSubmit({ index: idx })}
                style={{ backgroundColor: pal.bg }}
                className="tactile-btn flex min-h-20 items-center gap-3.5 rounded-2xl px-4 py-4 text-left text-white shadow-lg cursor-pointer"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20">
                  <FormeChoix index={idx} className="h-6 w-6" />
                </span>
                <span className="text-lg font-bold leading-snug">{label}</span>
              </button>
            );
          })}
        </div>
      );

    case 'qcm_multiple':
      return (
        <div className="space-y-4">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-mint">
            Cochez une ou plusieurs réponses puis validez
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(question.choix || []).map((c, idx) => {
              const pal = PALETTE_CHOIX[idx % PALETTE_CHOIX.length];
              const coche = multiIndices.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setMultiIndices((prev) =>
                      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                    )
                  }
                  style={{ backgroundColor: pal.bg }}
                  className={`tactile-btn flex min-h-18 items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left text-white cursor-pointer ${
                    coche ? 'ring-4 ring-white' : 'opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/20">
                      <FormeChoix index={idx} className="h-5 w-5" />
                    </span>
                    <span className="text-base font-bold">{c}</span>
                  </div>
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-white ${
                      coche ? 'bg-white text-ink' : 'bg-transparent'
                    }`}
                  >
                    {coche && <Check className="h-4 w-4" />}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={multiIndices.length === 0}
            onClick={() => onSubmit({ indices: multiIndices })}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Valider mes choix ({multiIndices.length})
          </button>
        </div>
      );

    case 'vrai_faux':
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { label: question.libelleVrai || 'Vrai', valeur: true, idx: 0 },
            { label: question.libelleFaux || 'Faux', valeur: false, idx: 1 },
          ].map((b) => {
            const pal = PALETTE_CHOIX[b.idx];
            return (
              <button
                key={b.idx}
                type="button"
                onClick={() => onSubmit({ valeur: b.valeur })}
                style={{ backgroundColor: pal.bg }}
                className="tactile-btn flex min-h-32 flex-col items-center justify-center gap-3 rounded-3xl p-6 text-white shadow-xl cursor-pointer"
              >
                <FormeChoix index={b.idx} className="h-9 w-9" />
                <span className="text-2xl font-extrabold">{b.label}</span>
              </button>
            );
          })}
        </div>
      );

    case 'ordre': {
      const total = (question.elementsMelanges || []).length;
      return (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/95 p-4 text-ink">
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase text-muted">
              <span>Votre ordre ({ordreChoisis.length}/{total})</span>
              {ordreChoisis.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOrdreChoisis([])}
                  className="inline-flex items-center gap-1 text-accent cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Recommencer
                </button>
              )}
            </div>
            <div className="space-y-2">
              {ordreChoisis.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted">
                  Touchez les étiquettes ci-dessous de la 1re à la dernière.
                </p>
              ) : (
                ordreChoisis.map((el, i) => (
                  <button
                    key={el}
                    type="button"
                    onClick={() => setOrdreChoisis((prev) => prev.filter((x) => x !== el))}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-deep/20 bg-mint/40 px-3 py-2 text-left text-sm font-bold text-ink cursor-pointer"
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-deep text-xs text-cream">
                      {i + 1}
                    </span>
                    <span>{el}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="grid gap-2">
            {elementsRestantsOrdre.map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => setOrdreChoisis((prev) => [...prev, el])}
                className="rounded-xl border border-white/25 bg-white/15 px-4 py-3 text-left text-sm font-bold text-white hover:bg-white/25 cursor-pointer"
              >
                + {el}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={ordreChoisis.length !== total}
            onClick={() => onSubmit({ ordre: ordreChoisis })}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Valider cet ordre
          </button>
        </div>
      );
    }

    case 'paires': {
      const gauche = question.colonneGauche || [];
      const droite = question.colonneDroiteMelangee || [];
      const droitesUtilisees = new Set(Object.values(pairesChoisies));
      const complet = gauche.length > 0 && Object.keys(pairesChoisies).length === gauche.length;
      return (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/95 p-4 text-ink space-y-2">
            <p className="text-xs font-bold uppercase text-muted">
              1. Touchez une carte à gauche · 2. Touchez sa correspondance ci-dessous
            </p>
            {gauche.map((g, idx) => {
              const actif = gaucheActive === idx;
              const assoc = pairesChoisies[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setGaucheActive(idx)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-bold cursor-pointer ${
                    actif ? 'border-accent bg-amber-50 ring-2 ring-accent/30' : 'border-line bg-paper'
                  }`}
                >
                  <span>{g}</span>
                  <span className={`rounded-lg px-2.5 py-1 text-xs ${assoc ? 'bg-deep text-cream' : 'bg-white text-muted'}`}>
                    {assoc || 'À relier…'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {droite.map((d, idx) => {
              const prise = droitesUtilisees.has(d);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const next = { ...pairesChoisies };
                    // Retire une éventuelle ancienne association de cette même valeur droite
                    for (const [k, v] of Object.entries(next)) {
                      if (v === d) delete next[Number(k)];
                    }
                    next[gaucheActive] = d;
                    setPairesChoisies(next);
                    const prochainLibre = gauche.findIndex((_, i) => !next[i]);
                    if (prochainLibre >= 0) setGaucheActive(prochainLibre);
                  }}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer ${
                    prise ? 'bg-white/25 text-white/70' : 'bg-white text-ink shadow-sm'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!complet}
            onClick={() => onSubmit({ droites: gauche.map((_, i) => pairesChoisies[i]) })}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Valider les paires
          </button>
        </div>
      );
    }

    case 'categories': {
      const elements = question.elementsAClasser || [];
      const categories = question.categories || [];
      const courant = elements.find((el) => affectationsCat[el] === undefined) || null;
      const toutClasse = elements.length > 0 && Object.keys(affectationsCat).length === elements.length;
      return (
        <div className="space-y-4">
          {courant ? (
            <div className="rounded-2xl bg-white/95 p-5 text-center text-ink shadow-lg">
              <div className="text-xs font-bold uppercase text-muted">
                Étiquette {Object.keys(affectationsCat).length + 1} / {elements.length}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-deep">{courant}</div>
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-100 p-4 text-center text-sm font-bold text-emerald-950">
              Toutes les étiquettes sont classées !
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {categories.map((cat, cIdx) => {
              const pal = PALETTE_CHOIX[cIdx % PALETTE_CHOIX.length];
              const dansCat = elements.filter((el) => affectationsCat[el] === cIdx);
              return (
                <button
                  key={cIdx}
                  type="button"
                  disabled={!courant}
                  onClick={() => {
                    if (!courant) return;
                    setAffectationsCat((prev) => ({ ...prev, [courant]: cIdx }));
                  }}
                  style={{ backgroundColor: pal.bg }}
                  className="tactile-btn flex flex-col items-start rounded-2xl p-4 text-left text-white cursor-pointer disabled:opacity-80"
                >
                  <span className="text-base font-extrabold">{cat}</span>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {dansCat.map((el) => (
                      <span key={el} className="rounded-md bg-black/25 px-2 py-0.5 text-xs font-semibold">
                        {el}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            {Object.keys(affectationsCat).length > 0 && (
              <button
                type="button"
                onClick={() => setAffectationsCat({})}
                className="rounded-2xl bg-white/15 px-4 py-4 text-sm font-bold text-white cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              disabled={!toutClasse}
              onClick={() => onSubmit({ affectations: affectationsCat })}
              className="tactile-btn flex-1 rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Valider le tri
            </button>
          </div>
        </div>
      );
    }

    case 'texte_court':
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (texte.trim()) onSubmit({ texte: texte.trim() });
          }}
          className="space-y-4 rounded-3xl bg-white/95 p-5 text-ink shadow-xl"
        >
          <input
            type="text"
            autoFocus
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder="Tapez votre réponse ici…"
            className="w-full rounded-xl border-2 border-line bg-paper px-4 py-3.5 text-lg font-bold focus:border-deep"
          />
          <button
            type="submit"
            disabled={!texte.trim()}
            className="tactile-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            <Send className="h-5 w-5" /> Envoyer
          </button>
        </form>
      );

    case 'phrase_trous': {
      const parts = (question.texteAvecTrous || '').split(/(\{\d+\})/g);
      const nbTrous = (question.optionsParTrou || []).length;
      const complet = trousReponses.slice(0, nbTrous).every((r) => Boolean(r));
      return (
        <div className="space-y-4 rounded-3xl bg-white/95 p-5 text-ink shadow-xl">
          <div className="text-lg leading-loose font-semibold">
            {parts.map((part, idx) => {
              const m = part.match(/^\{(\d+)\}$/);
              if (!m) return <span key={idx}>{part}</span>;
              const tIdx = Number(m[1]) - 1;
              if (question.modeTrous === 'menu') {
                const opts = question.optionsParTrou?.[tIdx] || [];
                return (
                  <select
                    key={idx}
                    value={trousReponses[tIdx] || ''}
                    onChange={(e) => {
                      const next = [...trousReponses];
                      next[tIdx] = e.target.value;
                      setTrousReponses(next);
                    }}
                    className="mx-1 rounded-xl border-2 border-deep bg-mint/40 px-2.5 py-1 text-base font-bold text-deep"
                  >
                    <option value="">…</option>
                    {opts.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                );
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTrouActif(tIdx)}
                  className={`mx-1 rounded-xl border-2 px-3 py-0.5 font-bold cursor-pointer ${
                    trouActif === tIdx ? 'border-accent bg-amber-100' : 'border-deep bg-mint/40 text-deep'
                  }`}
                >
                  {trousReponses[tIdx] || `Trou ${tIdx + 1}`}
                </button>
              );
            })}
          </div>

          {question.modeTrous === 'etiquettes' && (
            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              {(question.etiquettesMelangees || []).map((etiq, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const next = [...trousReponses];
                    next[trouActif] = etiq;
                    setTrousReponses(next);
                    const suivant = next.findIndex((v) => !v);
                    if (suivant >= 0) setTrouActif(suivant);
                  }}
                  className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-bold hover:border-deep cursor-pointer"
                >
                  {etiq}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={!complet}
            onClick={() => onSubmit({ reponses: trousReponses })}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Valider la phrase
          </button>
        </div>
      );
    }

    case 'lettres_melangees': {
      const jetons = question.jetonsMelanges || [];
      const deja = new Set(jetonsChoisis);
      return (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white/95 p-5 text-center text-ink shadow-xl">
            {question.indice && <p className="mb-3 text-xs font-semibold text-muted">Indice : {question.indice}</p>}
            <div className="flex min-h-14 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper p-3">
              {jetonsChoisis.length === 0 ? (
                <span className="text-xs text-muted">Touchez les tuiles ci-dessous dans l’ordre</span>
              ) : (
                jetonsChoisis.map((jIdx, pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setJetonsChoisis((prev) => prev.filter((_, p) => p !== pos))}
                    className="rounded-xl bg-deep px-3 py-2 text-lg font-extrabold text-cream cursor-pointer"
                  >
                    {jetons[jIdx]}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {jetons.map((j, idx) => (
              <button
                key={idx}
                type="button"
                disabled={deja.has(idx)}
                onClick={() => setJetonsChoisis((prev) => [...prev, idx])}
                className="tactile-btn min-w-12 rounded-xl bg-white px-3.5 py-3 text-lg font-extrabold text-ink disabled:opacity-25 cursor-pointer"
              >
                {j}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {jetonsChoisis.length > 0 && (
              <button
                type="button"
                onClick={() => setJetonsChoisis([])}
                className="rounded-2xl bg-white/15 px-4 py-4 text-white cursor-pointer"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              disabled={jetonsChoisis.length !== jetons.length}
              onClick={() => onSubmit({ jetons: jetonsChoisis.map((i) => jetons[i]) })}
              className="tactile-btn flex-1 rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Valider le mot
            </button>
          </div>
        </div>
      );
    }

    case 'chasse_faute':
      return (
        <div className="space-y-4 rounded-3xl bg-white/95 p-5 text-ink shadow-xl">
          <p className="text-center text-xs font-bold uppercase text-muted">
            Touchez le segment qui contient l’erreur puis validez
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {(question.segments || []).map((seg, idx) => {
              const actif = segmentChoisi === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSegmentChoisi(idx)}
                  className={`rounded-xl border-2 px-3.5 py-2.5 text-base font-bold transition-all cursor-pointer ${
                    actif ? 'border-accent bg-amber-100 text-ink ring-2 ring-accent/30' : 'border-line bg-paper text-ink'
                  }`}
                >
                  {seg}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={segmentChoisi === null}
            onClick={() => segmentChoisi !== null && onSubmit({ indexSegment: segmentChoisi })}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Signaler ce segment
          </button>
        </div>
      );

    case 'epingle_image':
      return (
        <div className="space-y-4 rounded-3xl bg-white/95 p-4 text-ink shadow-xl">
          <p className="text-center text-xs font-bold uppercase text-muted">
            Touchez l’image pour poser votre épingle
          </p>
          {question.imageCible && (
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
                const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
                setPinPos({ x, y });
              }}
              className="relative mx-auto w-fit cursor-crosshair overflow-hidden rounded-2xl border border-line"
            >
              <img src={question.imageCible} alt="Image cible" className="block max-h-[min(38dvh,280px)] max-w-full w-auto select-none" />
              {pinPos && (
                <span
                  className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-accent shadow-lg"
                  style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
                />
              )}
            </div>
          )}
          <button
            type="button"
            disabled={!pinPos}
            onClick={() => pinPos && onSubmit(pinPos)}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Valider mon épingle
          </button>
        </div>
      );

    case 'curseur': {
      const min = question.min ?? 0;
      const max = question.max ?? 100;
      const pas = question.pas ?? 1;
      return (
        <div className="space-y-5 rounded-3xl bg-white/95 p-6 text-center text-ink shadow-xl">
          <div className="font-mono text-4xl font-black text-deep">
            {curseurVal} {question.unite}
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={pas}
            value={curseurVal}
            onChange={(e) => setCurseurVal(Number(e.target.value))}
            className="w-full accent-accent cursor-pointer"
          />
          <div className="flex justify-between text-xs font-semibold text-muted">
            <span>
              {min} {question.unite}
            </span>
            <span>
              {max} {question.unite}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              autoSubmittedRef.current = true;
              onSubmit({ valeur: curseurVal });
            }}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white cursor-pointer"
          >
            Valider cette estimation
          </button>
          <p className="text-xs text-muted">
            À la fin du temps imparti, la position actuelle du curseur est validée automatiquement.
          </p>
        </div>
      );
    }

    case 'revelation_progressive':
    case 'audio_ecoute':
      if (question.modeReponse === 'texte') {
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (texte.trim()) onSubmit({ texte: texte.trim() });
            }}
            className="space-y-4 rounded-3xl bg-white/95 p-5 text-ink shadow-xl"
          >
            <input
              type="text"
              autoFocus
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              placeholder="Tapez votre réponse…"
              className="w-full rounded-xl border-2 border-line bg-paper px-4 py-3.5 text-lg font-bold"
            />
            <button
              type="submit"
              disabled={!texte.trim()}
              className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              Envoyer
            </button>
          </form>
        );
      }
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {(question.choix || []).map((c, idx) => {
            const pal = PALETTE_CHOIX[idx % PALETTE_CHOIX.length];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSubmit({ index: idx })}
                style={{ backgroundColor: pal.bg }}
                className="tactile-btn flex min-h-20 items-center gap-3.5 rounded-2xl px-4 py-4 text-left text-white shadow-lg cursor-pointer"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20">
                  <FormeChoix index={idx} className="h-6 w-6" />
                </span>
                <span className="text-lg font-bold">{c}</span>
              </button>
            );
          })}
        </div>
      );

    case 'nuage_mots': {
      const valides = motsNuage.map((m) => m.trim()).filter(Boolean);
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valides.length > 0) onSubmit({ mots: valides });
          }}
          className="space-y-3 rounded-3xl bg-white/95 p-5 text-ink shadow-xl"
        >
          <p className="text-xs font-bold uppercase text-muted">
            Proposez jusqu’à {question.maxMotsParJoueur || 2} mot(s)
          </p>
          {motsNuage.map((mot, idx) => (
            <input
              key={idx}
              type="text"
              maxLength={32}
              value={mot}
              onChange={(e) => {
                const next = [...motsNuage];
                next[idx] = e.target.value;
                setMotsNuage(next);
              }}
              placeholder={`Mot ${idx + 1}${idx === 0 ? '' : ' (optionnel)'}`}
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-semibold"
            />
          ))}
          <button
            type="submit"
            disabled={valides.length === 0}
            className="tactile-btn w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white disabled:opacity-40 cursor-pointer"
          >
            Envoyer au nuage
          </button>
        </form>
      );
    }
  }
}
