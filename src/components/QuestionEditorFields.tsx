import { useRef } from 'react';
import { Check, Plus, Trash2, Upload, Volume2 } from 'lucide-react';
import { Question, QuizDocument } from '../types';
import {
  compresserImageEnDataUri,
  enregistrerMediaDansQuiz,
  lireFichierEnDataUri,
  lireSyntheseVocale,
  resoudreMediaSrc,
} from '../lib/mediaUtils';
import ChampNombre from './ChampNombre';

interface QuestionEditorFieldsProps {
  question: Question;
  quiz: QuizDocument;
  onChangeQuestion: (q: Question) => void;
  onUpdateMedias: (medias: Record<string, string>) => void;
}

export default function QuestionEditorFields({
  question,
  quiz,
  onChangeQuestion,
  onUpdateMedias,
}: QuestionEditorFieldsProps) {
  const imageCibleInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  async function handleImageCibleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || question.type !== 'epingle_image') return;
    const dataUri = await compresserImageEnDataUri(file);
    const { mediaRef, medias } = enregistrerMediaDansQuiz(quiz, dataUri);
    onUpdateMedias(medias);
    onChangeQuestion({ ...question, imageCible: mediaRef });
  }

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || question.type !== 'audio_ecoute') return;
    const dataUri = await lireFichierEnDataUri(file);
    const { mediaRef, medias } = enregistrerMediaDansQuiz(quiz, dataUri);
    onUpdateMedias(medias);
    onChangeQuestion({ ...question, audioSource: mediaRef });
  }

  switch (question.type) {
    case 'qcm_unique':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Choix (cliquez sur la coche pour marquer la bonne réponse)
            </span>
            {question.choix.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({ ...question, choix: [...question.choix, `Option ${question.choix.length + 1}`] })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold hover:border-deep cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter un choix
              </button>
            )}
          </div>
          <div className="space-y-2">
            {question.choix.map((c, idx) => {
              const estCorrect = question.indexCorrect === idx;
              return (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeQuestion({ ...question, indexCorrect: idx })}
                    title="Marquer comme bonne réponse"
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition-colors cursor-pointer ${
                      estCorrect
                        ? 'border-good bg-good text-white'
                        : 'border-line bg-white text-muted hover:border-good'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={c}
                    onChange={(e) => {
                      const next = [...question.choix];
                      next[idx] = e.target.value;
                      onChangeQuestion({ ...question, choix: next });
                    }}
                    className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  />
                  {question.choix.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = question.choix.filter((_, i) => i !== idx);
                        const nextCorrect =
                          question.indexCorrect >= next.length ? 0 : question.indexCorrect === idx ? 0 : question.indexCorrect > idx ? question.indexCorrect - 1 : question.indexCorrect;
                        onChangeQuestion({ ...question, choix: next, indexCorrect: nextCorrect });
                      }}
                      className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(question.masquerChoixSurTelephone)}
              onChange={(e) => onChangeQuestion({ ...question, masquerChoixSurTelephone: e.target.checked })}
            />
            Afficher uniquement les boutons de couleur sur les téléphones (texte au tableau seulement)
          </label>
        </div>
      );

    case 'qcm_multiple':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Choix (cochez toutes les bonnes réponses)
            </span>
            {question.choix.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({ ...question, choix: [...question.choix, `Choix ${question.choix.length + 1}`] })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold hover:border-deep cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter
              </button>
            )}
          </div>
          <div className="space-y-2">
            {question.choix.map((c, idx) => {
              const coche = question.indicesCorrects.includes(idx);
              return (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = coche
                        ? question.indicesCorrects.filter((i) => i !== idx)
                        : [...question.indicesCorrects, idx];
                      if (next.length > 0) {
                        onChangeQuestion({ ...question, indicesCorrects: next });
                      }
                    }}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border cursor-pointer ${
                      coche ? 'border-good bg-good text-white' : 'border-line bg-white text-muted'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={c}
                    onChange={(e) => {
                      const next = [...question.choix];
                      next[idx] = e.target.value;
                      onChangeQuestion({ ...question, choix: next });
                    }}
                    className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  />
                  {question.choix.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = question.choix.filter((_, i) => i !== idx);
                        const remapped = question.indicesCorrects
                          .filter((i) => i !== idx)
                          .map((i) => (i > idx ? i - 1 : i));
                        onChangeQuestion({
                          ...question,
                          choix: next,
                          indicesCorrects: remapped.length > 0 ? remapped : [0],
                        });
                      }}
                      className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={question.baremePartiel}
              onChange={(e) => onChangeQuestion({ ...question, baremePartiel: e.target.checked })}
            />
            Accorder des points partiels (avec malus par mauvaise case cochée)
          </label>
        </div>
      );

    case 'vrai_faux':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Libellé du premier bouton</label>
            <input
              type="text"
              value={question.libelleVrai}
              onChange={(e) => onChangeQuestion({ ...question, libelleVrai: e.target.value })}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => onChangeQuestion({ ...question, correct: true })}
              className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                question.correct ? 'border-good bg-good text-white' : 'border-line bg-white text-muted'
              }`}
            >
              {question.correct ? 'Bonne réponse' : 'Marquer comme juste'}
            </button>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Libellé du second bouton</label>
            <input
              type="text"
              value={question.libelleFaux}
              onChange={(e) => onChangeQuestion({ ...question, libelleFaux: e.target.value })}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => onChangeQuestion({ ...question, correct: false })}
              className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                !question.correct ? 'border-good bg-good text-white' : 'border-line bg-white text-muted'
              }`}
            >
              {!question.correct ? 'Bonne réponse' : 'Marquer comme juste'}
            </button>
          </div>
        </div>
      );

    case 'ordre':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Éléments saisis dans le bon ordre (du 1er au dernier)
            </span>
            {question.elementsDansOrdre.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({
                    ...question,
                    elementsDansOrdre: [...question.elementsDansOrdre, `Étape ${question.elementsDansOrdre.length + 1}`],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter
              </button>
            )}
          </div>
          {question.elementsDansOrdre.map((el, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-deep text-xs font-bold text-cream">
                {idx + 1}
              </span>
              <input
                type="text"
                value={el}
                onChange={(e) => {
                  const next = [...question.elementsDansOrdre];
                  next[idx] = e.target.value;
                  onChangeQuestion({ ...question, elementsDansOrdre: next });
                }}
                className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
              {question.elementsDansOrdre.length > 3 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({
                      ...question,
                      elementsDansOrdre: question.elementsDansOrdre.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={question.baremePartiel}
              onChange={(e) => onChangeQuestion({ ...question, baremePartiel: e.target.checked })}
            />
            Points proportionnels selon le nombre d’éléments bien placés
          </label>
        </div>
      );

    case 'paires':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Paires à relier (3 à 5)</span>
            {question.paires.length < 5 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({
                    ...question,
                    paires: [...question.paires, { gauche: 'Nouveau terme', droite: 'Correspondance' }],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter une paire
              </button>
            )}
          </div>
          {question.paires.map((p, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
              <input
                type="text"
                value={p.gauche}
                onChange={(e) => {
                  const next = [...question.paires];
                  next[idx] = { ...p, gauche: e.target.value };
                  onChangeQuestion({ ...question, paires: next });
                }}
                placeholder="Colonne gauche"
                className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={p.droite}
                onChange={(e) => {
                  const next = [...question.paires];
                  next[idx] = { ...p, droite: e.target.value };
                  onChangeQuestion({ ...question, paires: next });
                }}
                placeholder="Correspondance droite"
                className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
              {question.paires.length > 3 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({ ...question, paires: question.paires.filter((_, i) => i !== idx) })
                  }
                  className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      );

    case 'categories':
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Catégories (2 ou 3)</span>
              {question.categories.length < 3 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({ ...question, categories: [...question.categories, 'Catégorie C'] })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Catégorie
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {question.categories.map((cat, idx) => (
                <div key={idx} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={cat}
                    onChange={(e) => {
                      const next = [...question.categories];
                      next[idx] = e.target.value;
                      onChangeQuestion({ ...question, categories: next });
                    }}
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold"
                  />
                  {question.categories.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextCats = question.categories.filter((_, i) => i !== idx);
                        const nextEls = question.elements.map((el) => ({
                          ...el,
                          categorieIndex: el.categorieIndex >= nextCats.length ? 0 : el.categorieIndex,
                        }));
                        onChangeQuestion({ ...question, categories: nextCats, elements: nextEls });
                      }}
                      className="rounded-lg p-1.5 text-muted hover:text-bad cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">Étiquettes à classer (4 à 8)</span>
              {question.elements.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({
                      ...question,
                      elements: [...question.elements, { texte: `Élément ${question.elements.length + 1}`, categorieIndex: 0 }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Étiquette
                </button>
              )}
            </div>
            {question.elements.map((el, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                <input
                  type="text"
                  value={el.texte}
                  onChange={(e) => {
                    const next = [...question.elements];
                    next[idx] = { ...el, texte: e.target.value };
                    onChangeQuestion({ ...question, elements: next });
                  }}
                  className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
                <select
                  value={el.categorieIndex}
                  onChange={(e) => {
                    const next = [...question.elements];
                    next[idx] = { ...el, categorieIndex: Number(e.target.value) };
                    onChangeQuestion({ ...question, elements: next });
                  }}
                  className="rounded-xl border border-line bg-white px-3 py-2 text-sm"
                >
                  {question.categories.map((cat, cIdx) => (
                    <option key={cIdx} value={cIdx}>
                      {cat}
                    </option>
                  ))}
                </select>
                {question.elements.length > 4 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeQuestion({ ...question, elements: question.elements.filter((_, i) => i !== idx) })
                    }
                    className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      );

    case 'texte_court':
      return (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              Réponses acceptées (une par ligne ou séparées par des virgules)
            </label>
            <textarea
              rows={3}
              value={question.reponsesAcceptees.join('\n')}
              onChange={(e) =>
                onChangeQuestion({
                  ...question,
                  reponsesAcceptees: e.target.value
                    .split(/[\n,]+/)
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-muted">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={question.ignorerAccents}
                onChange={(e) => onChangeQuestion({ ...question, ignorerAccents: e.target.checked })}
              />
              Ignorer les accents
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={question.ignorerCasse}
                onChange={(e) => onChangeQuestion({ ...question, ignorerCasse: e.target.checked })}
              />
              Ignorer majuscules/minuscules
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={question.toleranceFauteFrappe}
                onChange={(e) => onChangeQuestion({ ...question, toleranceFauteFrappe: e.target.checked })}
              />
              Tolérer une faute de frappe (1 lettre)
            </label>
          </div>
        </div>
      );

    case 'phrase_trous':
      return (
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-muted">
                Texte avec marqueurs {'{1}'}, {'{2}'}, {'{3}'}
              </label>
              {question.trous.length < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextNum = question.trous.length + 1;
                    onChangeQuestion({
                      ...question,
                      texteAvecTrous: `${question.texteAvecTrous} {${nextNum}}`,
                      trous: [...question.trous, { reponse: 'mot', distracteurs: ['intrus 1', 'intrus 2'] }],
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Ajouter trou {'{' + (question.trous.length + 1) + '}'}
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={question.texteAvecTrous}
              onChange={(e) => onChangeQuestion({ ...question, texteAvecTrous: e.target.value })}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-3 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`mode-${question.id}`}
                checked={question.modeTrous === 'menu'}
                onChange={() => onChangeQuestion({ ...question, modeTrous: 'menu' })}
              />
              Menus déroulants
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`mode-${question.id}`}
                checked={question.modeTrous === 'etiquettes'}
                onChange={() => onChangeQuestion({ ...question, modeTrous: 'etiquettes' })}
              />
              Banque d’étiquettes à toucher
            </label>
          </div>

          {question.trous.map((t, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-line bg-paper p-3 sm:grid-cols-[auto_1fr_1fr_auto]">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-deep text-xs font-bold text-cream">
                {'{' + (idx + 1) + '}'}
              </span>
              <input
                type="text"
                value={t.reponse}
                onChange={(e) => {
                  const next = [...question.trous];
                  next[idx] = { ...t, reponse: e.target.value };
                  onChangeQuestion({ ...question, trous: next });
                }}
                placeholder="Bonne réponse"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm font-semibold"
              />
              <input
                type="text"
                value={t.distracteurs.join(', ')}
                onChange={(e) => {
                  const next = [...question.trous];
                  next[idx] = {
                    ...t,
                    distracteurs: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  };
                  onChangeQuestion({ ...question, trous: next });
                }}
                placeholder="Distracteurs séparés par virgule"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm"
              />
              {question.trous.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({ ...question, trous: question.trous.filter((_, i) => i !== idx) })
                  }
                  className="p-1.5 text-muted hover:text-bad cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      );

    case 'lettres_melangees':
      return (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">Mot ou expression cible</label>
              <input
                type="text"
                value={question.cible}
                onChange={(e) => onChangeQuestion({ ...question, cible: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Découpage en syllabes/blocs (optionnel, séparé par virgules)
              </label>
              <input
                type="text"
                value={(question.decoupage || []).join(', ')}
                onChange={(e) => {
                  const parts = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  onChangeQuestion({ ...question, decoupage: parts.length >= 2 ? parts : undefined });
                }}
                placeholder="Ex. BI, BLIO, THÈ, QUE"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Indice affiché sous le mot (optionnel)</label>
            <input
              type="text"
              value={question.indice || ''}
              onChange={(e) => onChangeQuestion({ ...question, indice: e.target.value || undefined })}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case 'chasse_faute':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Segments de la phrase (cliquez sur le segment fautif)
            </span>
            {question.segments.length < 10 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({ ...question, segments: [...question.segments, 'nouveau segment'] })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Segment
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {question.segments.map((seg, idx) => {
              const estFaute = question.indexFaute === idx;
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-1 rounded-xl border p-1.5 ${
                    estFaute ? 'border-bad bg-red-50' : 'border-line bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeQuestion({ ...question, indexFaute: idx })}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      estFaute ? 'bg-bad text-white' : 'bg-paper text-muted hover:text-ink'
                    }`}
                  >
                    {estFaute ? 'Faute' : `#${idx + 1}`}
                  </button>
                  <input
                    type="text"
                    value={seg}
                    onChange={(e) => {
                      const next = [...question.segments];
                      next[idx] = e.target.value;
                      onChangeQuestion({ ...question, segments: next });
                    }}
                    className="w-28 bg-transparent px-1 text-sm outline-none"
                  />
                  {question.segments.length > 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = question.segments.filter((_, i) => i !== idx);
                        const nextIdx = question.indexFaute >= next.length ? 0 : question.indexFaute;
                        onChangeQuestion({ ...question, segments: next, indexFaute: nextIdx });
                      }}
                      className="p-1 text-muted hover:text-bad cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Correction affichée à la révélation</label>
            <input
              type="text"
              value={question.correction || ''}
              onChange={(e) => onChangeQuestion({ ...question, correction: e.target.value || undefined })}
              placeholder="Forme correcte"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case 'epingle_image': {
      const src = resoudreMediaSrc(question.imageCible, quiz.medias);
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => imageCibleInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-deep px-3 py-2 text-xs font-semibold text-cream cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" /> Importer une image (compressée automatiquement)
            </button>
            <input
              ref={imageCibleInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageCibleUpload}
              className="hidden"
            />
            <select
              value={question.zone.forme}
              onChange={(e) => {
                const forme = e.target.value === 'rectangle' ? 'rectangle' : 'cercle';
                onChangeQuestion({
                  ...question,
                  zone:
                    forme === 'cercle'
                      ? { forme: 'cercle', x: question.zone.x, y: question.zone.y, rayon: 12 }
                      : { forme: 'rectangle', x: question.zone.x, y: question.zone.y, largeur: 22, hauteur: 18 },
                });
              }}
              className="rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="cercle">Zone circulaire</option>
              <option value="rectangle">Zone rectangulaire</option>
            </select>
            {question.zone.forme === 'cercle' ? (
              <label className="flex items-center gap-2 text-xs text-muted">
                Rayon ({question.zone.rayon ?? 12} %)
                <input
                  type="range"
                  min={4}
                  max={35}
                  value={question.zone.rayon ?? 12}
                  onChange={(e) =>
                    onChangeQuestion({
                      ...question,
                      zone: { ...question.zone, rayon: Number(e.target.value) },
                    })
                  }
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 text-xs text-muted">
                <label className="flex items-center gap-1">
                  L ({question.zone.largeur ?? 20} %)
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={question.zone.largeur ?? 20}
                    onChange={(e) =>
                      onChangeQuestion({
                        ...question,
                        zone: { ...question.zone, largeur: Number(e.target.value) },
                      })
                    }
                  />
                </label>
                <label className="flex items-center gap-1">
                  H ({question.zone.hauteur ?? 20} %)
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={question.zone.hauteur ?? 20}
                    onChange={(e) =>
                      onChangeQuestion({
                        ...question,
                        zone: { ...question.zone, hauteur: Number(e.target.value) },
                      })
                    }
                  />
                </label>
              </div>
            )}
          </div>

          {src ? (
            <div className="space-y-1">
              <p className="text-xs text-muted">
                Cliquez sur l’image pour placer le centre de la zone cible ({Math.round(question.zone.x)} %,{' '}
                {Math.round(question.zone.y)} %).
              </p>
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
                  const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
                  onChangeQuestion({ ...question, zone: { ...question.zone, x, y } });
                }}
                className="relative inline-block max-w-full cursor-crosshair overflow-hidden rounded-xl border border-line"
              >
                <img src={src} alt="Image cible" className="block max-h-80 w-auto select-none" />
                {question.zone.forme === 'cercle' ? (
                  <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-emerald-500 bg-emerald-400/25"
                    style={{
                      left: `${question.zone.x}%`,
                      top: `${question.zone.y}%`,
                      width: `${(question.zone.rayon ?? 12) * 2}%`,
                      aspectRatio: '1 / 1',
                    }}
                  />
                ) : (
                  <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border-4 border-emerald-500 bg-emerald-400/25"
                    style={{
                      left: `${question.zone.x}%`,
                      top: `${question.zone.y}%`,
                      width: `${question.zone.largeur ?? 20}%`,
                      height: `${question.zone.hauteur ?? 20}%`,
                    }}
                  />
                )}
              </div>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-paper p-4 text-xs text-muted">
              Importez une image (carte, plan, photo, schéma) ci-dessus pour définir la zone cible.
            </p>
          )}
        </div>
      );
    }

    case 'curseur':
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Minimum</label>
            <ChampNombre
              key={`${question.id}-min`}
              entier={false}
              value={question.min}
              onChange={(min) => onChangeQuestion({ ...question, min })}
              className="w-full rounded-xl border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Maximum</label>
            <ChampNombre
              key={`${question.id}-max`}
              entier={false}
              value={question.max}
              onChange={(max) => onChangeQuestion({ ...question, max })}
              className="w-full rounded-xl border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Pas</label>
            <ChampNombre
              key={`${question.id}-pas`}
              entier={false}
              min={0.01}
              value={question.pas}
              onChange={(pas) => onChangeQuestion({ ...question, pas })}
              className="w-full rounded-xl border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Valeur exacte</label>
            <ChampNombre
              key={`${question.id}-exacte`}
              entier={false}
              value={question.valeurExacte}
              onChange={(valeurExacte) => onChangeQuestion({ ...question, valeurExacte })}
              className="w-full rounded-xl border bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Marge de tolérance (±)</label>
            <ChampNombre
              key={`${question.id}-marge`}
              entier={false}
              min={0}
              value={question.margeTolerance}
              onChange={(margeTolerance) => onChangeQuestion({ ...question, margeTolerance })}
              className="w-full rounded-xl border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Unité (optionnel)</label>
            <input
              type="text"
              value={question.unite || ''}
              onChange={(e) => onChangeQuestion({ ...question, unite: e.target.value || undefined })}
              placeholder="Ex. %, millions, km"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case 'revelation_progressive':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`rev-${question.id}`}
                checked={question.modeRevelation === 'indices'}
                onChange={() =>
                  onChangeQuestion({
                    ...question,
                    modeRevelation: 'indices',
                    indices: question.indices || ['Indice 1', 'Indice 2', 'Indice 3'],
                  })
                }
              />
              3 indices successifs (1000 / 700 / 400 pts)
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`rev-${question.id}`}
                checked={question.modeRevelation === 'image'}
                onChange={() => onChangeQuestion({ ...question, modeRevelation: 'image' })}
              />
              Image masquée sous une grille 4×4
            </label>
          </div>

          {question.modeRevelation === 'indices' && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <input
                  key={i}
                  type="text"
                  value={question.indices?.[i] || ''}
                  onChange={(e) => {
                    const next: [string, string, string] = [
                      question.indices?.[0] || '',
                      question.indices?.[1] || '',
                      question.indices?.[2] || '',
                    ];
                    next[i] = e.target.value;
                    onChangeQuestion({ ...question, indices: next });
                  }}
                  placeholder={`Indice ${i + 1}`}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
              ))}
            </div>
          )}

          <div className="flex gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`rev-rep-${question.id}`}
                checked={question.modeReponse === 'qcm'}
                onChange={() =>
                  onChangeQuestion({
                    ...question,
                    modeReponse: 'qcm',
                    choix: question.choix || ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D'],
                    indexCorrect: question.indexCorrect ?? 0,
                  })
                }
              />
              Réponse en QCM
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`rev-rep-${question.id}`}
                checked={question.modeReponse === 'texte'}
                onChange={() =>
                  onChangeQuestion({
                    ...question,
                    modeReponse: 'texte',
                    reponsesAcceptees: question.reponsesAcceptees || ['réponse'],
                  })
                }
              />
              Réponse saisie au clavier
            </label>
          </div>

          {question.modeReponse === 'qcm' ? (
            <div className="space-y-2">
              {(question.choix || []).map((c, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeQuestion({ ...question, indexCorrect: idx })}
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border cursor-pointer ${
                      question.indexCorrect === idx ? 'border-good bg-good text-white' : 'border-line bg-white text-muted'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={c}
                    onChange={(e) => {
                      const next = [...(question.choix || [])];
                      next[idx] = e.target.value;
                      onChangeQuestion({ ...question, choix: next });
                    }}
                    className="flex-1 rounded-xl border border-line bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          ) : (
            <input
              type="text"
              value={(question.reponsesAcceptees || []).join(', ')}
              onChange={(e) =>
                onChangeQuestion({
                  ...question,
                  reponsesAcceptees: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Réponses acceptées séparées par une virgule"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          )}
        </div>
      );

    case 'audio_ecoute':
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-paper p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-deep px-3 py-1.5 text-xs font-semibold text-cream cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" /> Importer un MP3
              </button>
              <input ref={audioInputRef} type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
              {question.audioSource && (
                <button
                  type="button"
                  onClick={() => onChangeQuestion({ ...question, audioSource: undefined })}
                  className="text-xs font-semibold text-bad hover:underline cursor-pointer"
                >
                  Retirer le fichier audio
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Ou texte lu par la synthèse vocale du navigateur
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question.tts?.texte || ''}
                  onChange={(e) =>
                    onChangeQuestion({
                      ...question,
                      tts: e.target.value
                        ? { texte: e.target.value, langue: question.tts?.langue || 'fr-FR', vitesse: question.tts?.vitesse || 1 }
                        : undefined,
                    })
                  }
                  placeholder="Texte prononcé sur l’ordinateur de la salle…"
                  className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
                <select
                  value={question.tts?.langue || 'fr-FR'}
                  onChange={(e) =>
                    onChangeQuestion({
                      ...question,
                      tts: { texte: question.tts?.texte || '', langue: e.target.value, vitesse: question.tts?.vitesse || 1 },
                    })
                  }
                  className="rounded-xl border border-line bg-white px-2.5 py-2 text-xs"
                >
                  <option value="fr-FR">Français</option>
                  <option value="en-US">Anglais</option>
                  <option value="es-ES">Espagnol</option>
                  <option value="de-DE">Allemand</option>
                  <option value="cs-CZ">Tchèque</option>
                  <option value="vi-VN">Vietnamien</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (question.tts?.texte) {
                      lireSyntheseVocale(question.tts.texte, question.tts.langue, question.tts.vitesse);
                    }
                  }}
                  title="Tester l’écoute"
                  className="rounded-xl border border-line bg-white px-3 py-2 text-ink hover:border-deep cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted">
              Verrouiller les réponses pendant l’écoute (secondes) :
              <ChampNombre
                key={`${question.id}-lock`}
                min={0}
                max={30}
                value={question.verrouillerPendantEcouteSecondes}
                onChange={(verrouillerPendantEcouteSecondes) =>
                  onChangeQuestion({
                    ...question,
                    verrouillerPendantEcouteSecondes,
                  })
                }
                title="Durée entre 0 et 30 secondes"
                className="w-16 rounded-lg border bg-white px-2 py-1 text-sm"
              />
            </label>
          </div>

          <div className="space-y-2">
            {(question.choix || ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D']).map((c, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChangeQuestion({ ...question, modeReponse: 'qcm', indexCorrect: idx })}
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border cursor-pointer ${
                    (question.indexCorrect ?? 0) === idx
                      ? 'border-good bg-good text-white'
                      : 'border-line bg-white text-muted'
                  }`}
                >
                  <Check className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={c}
                  onChange={(e) => {
                    const next = [...(question.choix || ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D'])];
                    next[idx] = e.target.value;
                    onChangeQuestion({ ...question, modeReponse: 'qcm', choix: next });
                  }}
                  className="flex-1 rounded-xl border border-line bg-white px-3 py-1.5 text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      );

    case 'sondage':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Options de vote (sans points)</span>
            {question.choix.length < 6 && (
              <button
                type="button"
                onClick={() =>
                  onChangeQuestion({ ...question, choix: [...question.choix, `Option ${question.choix.length + 1}`] })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter
              </button>
            )}
          </div>
          {question.choix.map((c, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={c}
                onChange={(e) => {
                  const next = [...question.choix];
                  next[idx] = e.target.value;
                  onChangeQuestion({ ...question, choix: next });
                }}
                className="flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
              {question.choix.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeQuestion({ ...question, choix: question.choix.filter((_, i) => i !== idx) })
                  }
                  className="rounded-lg p-2 text-muted hover:text-bad cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
            <input
              type="checkbox"
              checked={question.afficherResultatsTempsReel !== false}
              onChange={(e) => onChangeQuestion({ ...question, afficherResultatsTempsReel: e.target.checked })}
            />
            Afficher l’évolution des barres en temps réel pendant le vote
          </label>
        </div>
      );

    case 'nuage_mots':
      return (
        <div>
          <label className="mb-1 block text-xs font-semibold text-muted">
            Nombre maximal de mots par participant (1 à 3)
          </label>
          <ChampNombre
            key={`${question.id}-maxmots`}
            min={1}
            max={3}
            value={question.maxMotsParJoueur}
            onChange={(maxMotsParJoueur) =>
              onChangeQuestion({
                ...question,
                maxMotsParJoueur,
              })
            }
            title="Entre 1 et 3 mots"
            className="w-28 rounded-xl border bg-white px-3 py-2 text-sm"
          />
        </div>
      );
  }
}
