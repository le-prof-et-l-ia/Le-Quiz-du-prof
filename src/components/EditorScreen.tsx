import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  FileArchive,
  FileJson,
  ImagePlus,
  Play,
  Plus,
  Save,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  FAMILLES_QUESTIONS,
  META_TYPES_QUESTIONS,
  PublicQuestionPayload,
  Question,
  QuestionMultiplier,
  QuestionType,
  QuizDocument,
} from '../types';
import { exporterQuizJson, exporterQuizZip } from '../lib/archive';
import { compresserImageEnDataUri, enregistrerMediaDansQuiz, resoudreMediaSrc } from '../lib/mediaUtils';
import { creerId } from '../lib/textUtils';
import { creerQuestionParDefaut, validerQuizDocument } from '../lib/validation';
import AppHeader from './AppHeader';
import ChampNombre from './ChampNombre';
import PlayerInputs from './PlayerInputs';
import QuestionEditorFields from './QuestionEditorFields';

function construireApercuPublic(q: Question, medias?: Record<string, string>): PublicQuestionPayload {
  const base: PublicQuestionPayload = {
    id: q.id,
    type: q.type,
    titre: q.titre || 'Question sans titre',
    dureeSecondes: q.dureeSecondes,
    multiplicateur: q.multiplicateur,
    themePari: q.themePari,
    imageIllustration: resoudreMediaSrc(q.imageIllustration, medias),
  };

  switch (q.type) {
    case 'qcm_unique':
      return { ...base, choix: q.choix, masquerChoixSurTelephone: q.masquerChoixSurTelephone };
    case 'qcm_multiple':
    case 'sondage':
      return { ...base, choix: q.choix };
    case 'vrai_faux':
      return { ...base, libelleVrai: q.libelleVrai, libelleFaux: q.libelleFaux };
    case 'ordre':
      return { ...base, elementsMelanges: [...q.elementsDansOrdre].reverse() };
    case 'paires':
      return {
        ...base,
        colonneGauche: q.paires.map((p) => p.gauche),
        colonneDroiteMelangee: [...q.paires.map((p) => p.droite)].reverse(),
      };
    case 'categories':
      return { ...base, categories: q.categories, elementsAClasser: q.elements.map((e) => e.texte) };
    case 'texte_court':
      return base;
    case 'phrase_trous':
      return {
        ...base,
        texteAvecTrous: q.texteAvecTrous,
        modeTrous: q.modeTrous,
        optionsParTrou: q.trous.map((t) => [t.reponse, ...t.distracteurs]),
        etiquettesMelangees: Array.from(
          new Set([...q.trous.map((t) => t.reponse), ...q.trous.flatMap((t) => t.distracteurs), ...(q.intrusGlobaux || [])])
        ),
      };
    case 'lettres_melangees':
      return {
        ...base,
        jetonsMelanges: [...(q.decoupage && q.decoupage.length >= 2 ? q.decoupage : Array.from(q.cible.replace(/\s+/g, '')))].reverse(),
        indice: q.indice,
      };
    case 'chasse_faute':
      return { ...base, segments: q.segments };
    case 'epingle_image':
      return { ...base, imageCible: resoudreMediaSrc(q.imageCible, medias) || '' };
    case 'curseur':
      return { ...base, min: q.min, max: q.max, pas: q.pas, unite: q.unite };
    case 'revelation_progressive':
      return { ...base, modeRevelation: q.modeRevelation, modeReponse: q.modeReponse, choix: q.choix };
    case 'audio_ecoute':
      return {
        ...base,
        verrouillerPendantEcouteSecondes: q.verrouillerPendantEcouteSecondes,
        modeReponse: q.modeReponse,
        choix: q.choix,
      };
    case 'nuage_mots':
      return { ...base, maxMotsParJoueur: q.maxMotsParJoueur };
  }
}

interface EditorScreenProps {
  quizInitial: QuizDocument;
  onRetourAccueil: () => void;
  onSauvegarder: (quiz: QuizDocument) => Promise<void>;
  onLancerDirect: (quiz: QuizDocument) => void;
}

export default function EditorScreen({
  quizInitial,
  onRetourAccueil,
  onSauvegarder,
  onLancerDirect,
}: EditorScreenProps) {
  const [quiz, setQuiz] = useState<QuizDocument>(quizInitial);
  const [indexActif, setIndexActif] = useState(0);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewMsg, setPreviewMsg] = useState('');
  const [statutSave, setStatutSave] = useState('');
  const [erreurs, setErreurs] = useState<string[]>([]);
  const illustrationInputRef = useRef<HTMLInputElement>(null);

  const questionActive = quiz.questions[indexActif] || quiz.questions[0];

  function updateQuestion(updated: Question) {
    setQuiz((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === indexActif ? updated : q)),
    }));
  }

  function ajouterQuestion(type: QuestionType) {
    const nouvelle = creerQuestionParDefaut(type);
    setQuiz((prev) => ({ ...prev, questions: [...prev.questions, nouvelle] }));
    setIndexActif(quiz.questions.length);
    setShowTypeModal(false);
  }

  function deplacerQuestion(idx: number, direction: -1 | 1) {
    const cible = idx + direction;
    if (cible < 0 || cible >= quiz.questions.length) return;
    const next = [...quiz.questions];
    [next[idx], next[cible]] = [next[cible], next[idx]];
    setQuiz((prev) => ({ ...prev, questions: next }));
    setIndexActif(cible);
  }

  function dupliquerQuestion(idx: number) {
    const copie: Question = { ...structuredClone(quiz.questions[idx]), id: creerId('q') };
    const next = [...quiz.questions];
    next.splice(idx + 1, 0, copie);
    setQuiz((prev) => ({ ...prev, questions: next }));
    setIndexActif(idx + 1);
  }

  function supprimerQuestion(idx: number) {
    if (quiz.questions.length <= 1) return;
    const next = quiz.questions.filter((_, i) => i !== idx);
    setQuiz((prev) => ({ ...prev, questions: next }));
    setIndexActif(Math.min(indexActif, next.length - 1));
  }

  async function handleIllustrationUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !questionActive) return;
    const dataUri = await compresserImageEnDataUri(file);
    const { mediaRef, medias } = enregistrerMediaDansQuiz(quiz, dataUri);
    setQuiz((prev) => ({
      ...prev,
      medias,
      questions: prev.questions.map((q, i) => (i === indexActif ? { ...q, imageIllustration: mediaRef } : q)),
    }));
  }

  async function handleEnregistrer(lancerEnsuite = false) {
    const res = validerQuizDocument(quiz);
    if (res.erreurs.length > 0 || !res.quiz) {
      setErreurs(res.erreurs);
      return;
    }
    setErreurs([]);
    await onSauvegarder(res.quiz);
    setQuiz(res.quiz);
    setStatutSave('Enregistré !');
    setTimeout(() => setStatutSave(''), 2000);
    if (lancerEnsuite) {
      onLancerDirect(res.quiz);
    }
  }

  const metaActuelle = META_TYPES_QUESTIONS.find((m) => m.type === questionActive?.type);
  const srcIllustration = resoudreMediaSrc(questionActive?.imageIllustration, quiz.medias);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <AppHeader
        onAccueil={onRetourAccueil}
        actions={
          <>
            <button
              type="button"
              onClick={onRetourAccueil}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-deep cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Retour
            </button>
            <button
              type="button"
              onClick={() => exporterQuizJson(quiz)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-deep cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5" /> .json
            </button>
            <button
              type="button"
              onClick={() => exporterQuizZip(quiz)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-deep cursor-pointer"
            >
              <FileArchive className="h-3.5 w-3.5" /> .quiz.zip
            </button>
            <button
              type="button"
              onClick={() => handleEnregistrer(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-deep px-3.5 py-1.5 text-xs font-semibold text-cream hover:bg-deeper cursor-pointer"
            >
              {statutSave ? <Check className="h-3.5 w-3.5 text-mint" /> : <Save className="h-3.5 w-3.5" />}
              {statutSave || 'Enregistrer'}
            </button>
            <button
              type="button"
              onClick={() => handleEnregistrer(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-1.5 text-xs font-bold text-white hover:bg-accent-dark cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Lancer en direct
            </button>
          </>
        }
      />

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {erreurs.length > 0 && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-bold">Veuillez corriger les points suivants avant d’enregistrer :</p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {erreurs.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {/* En-tête du quiz */}
        <section className="grid gap-3 rounded-2xl border border-line bg-cream p-5 shadow-xs sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label htmlFor="quiz-titre" className="mb-1 block text-xs font-semibold text-muted">
              Titre du quiz
            </label>
            <input
              id="quiz-titre"
              type="text"
              value={quiz.titre}
              onChange={(e) => setQuiz((prev) => ({ ...prev, titre: e.target.value }))}
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2 font-serif text-lg font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quiz-niveau" className="mb-1 block text-xs font-semibold text-muted">
              Niveau
            </label>
            <input
              id="quiz-niveau"
              type="text"
              value={quiz.niveau || ''}
              onChange={(e) => setQuiz((prev) => ({ ...prev, niveau: e.target.value || undefined }))}
              placeholder="B1–B2"
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="quiz-desc" className="mb-1 block text-xs font-semibold text-muted">
              Description (optionnelle)
            </label>
            <input
              id="quiz-desc"
              type="text"
              value={quiz.description || ''}
              onChange={(e) => setQuiz((prev) => ({ ...prev, description: e.target.value || undefined }))}
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
            />
          </div>
        </section>

        {/* Corps éditeur : colonne questions + panneau de détail */}
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
                Questions ({quiz.questions.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowTypeModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-white hover:bg-accent-dark cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Ajouter
              </button>
            </div>

            <div className="space-y-2">
              {quiz.questions.map((q, idx) => {
                const actif = idx === indexActif;
                const meta = META_TYPES_QUESTIONS.find((m) => m.type === q.type);
                return (
                  <div
                    key={q.id}
                    onClick={() => setIndexActif(idx)}
                    className={`group rounded-2xl border p-3 transition-all cursor-pointer ${
                      actif
                        ? 'border-deep bg-white shadow-sm ring-2 ring-deep/15'
                        : 'border-line bg-cream hover:border-deep/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-accent">
                          #{idx + 1} · {meta?.label || q.type}
                        </span>
                        <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                          {q.titre || 'Question sans titre'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-75 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deplacerQuestion(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="rounded p-1 hover:bg-paper disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deplacerQuestion(idx, 1);
                          }}
                          disabled={idx === quiz.questions.length - 1}
                          className="rounded p-1 hover:bg-paper disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dupliquerQuestion(idx);
                          }}
                          className="rounded p-1 hover:bg-paper cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        {quiz.questions.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              supprimerQuestion(idx);
                            }}
                            className="rounded p-1 hover:bg-red-50 hover:text-bad cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {questionActive && (
            <section className="space-y-5 rounded-3xl border border-line bg-cream p-6 shadow-xs lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-accent">
                    Question {indexActif + 1} · {metaActuelle?.label}
                  </span>
                  <p className="text-xs text-muted">{metaActuelle?.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewMsg('');
                      setShowPreview(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-deep/30 bg-mint/40 px-2.5 py-1 text-xs font-bold text-deep hover:bg-mint cursor-pointer"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Aperçu joueur
                  </button>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                    Chrono (s)
                    <ChampNombre
                      key={questionActive.id}
                      min={5}
                      max={180}
                      value={questionActive.dureeSecondes}
                      onChange={(dureeSecondes) =>
                        updateQuestion({
                          ...questionActive,
                          dureeSecondes,
                        })
                      }
                      title="Durée entre 5 et 180 secondes (ajustée automatiquement en quittant le champ)"
                      className="w-16 rounded-lg border bg-white px-2 py-1 text-sm text-ink"
                    />
                  </label>

                  {metaActuelle?.aDesPoints && (
                    <select
                      value={questionActive.multiplicateur}
                      onChange={(e) =>
                        updateQuestion({
                          ...questionActive,
                          multiplicateur: e.target.value as QuestionMultiplier,
                        })
                      }
                      className="rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink"
                    >
                      <option value="normal">Points normaux</option>
                      <option value="double">Points doublés (×2)</option>
                      <option value="pari">Manche pari (prudent / quitte ou double)</option>
                    </select>
                  )}
                </div>
              </div>

              {questionActive.multiplicateur === 'pari' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted">
                    Indice thématique affiché avant le pari (optionnel)
                  </label>
                  <input
                    type="text"
                    value={questionActive.themePari || ''}
                    onChange={(e) =>
                      updateQuestion({ ...questionActive, themePari: e.target.value || undefined })
                    }
                    placeholder="Ex. Subjonctif présent ou histoire de France…"
                    className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Énoncé de la question</label>
                <textarea
                  rows={2}
                  value={questionActive.titre}
                  onChange={(e) => updateQuestion({ ...questionActive, titre: e.target.value })}
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-base font-semibold"
                />
              </div>

              {questionActive.type !== 'epingle_image' && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => illustrationInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-deep cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {srcIllustration ? 'Changer l’image d’illustration' : 'Ajouter une image d’illustration'}
                  </button>
                  <input
                    ref={illustrationInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleIllustrationUpload}
                    className="hidden"
                  />
                  {srcIllustration && (
                    <>
                      <img src={srcIllustration} alt="Aperçu" className="h-12 rounded-lg border border-line object-cover" />
                      <button
                        type="button"
                        onClick={() => updateQuestion({ ...questionActive, imageIllustration: undefined })}
                        className="text-xs font-semibold text-bad hover:underline cursor-pointer"
                      >
                        Retirer l’image
                      </button>
                    </>
                  )}
                </div>
              )}

              <QuestionEditorFields
                question={questionActive}
                quiz={quiz}
                onChangeQuestion={updateQuestion}
                onUpdateMedias={(medias) => setQuiz((prev) => ({ ...prev, medias }))}
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Explication pédagogique affichée à la révélation (optionnelle)
                </label>
                <input
                  type="text"
                  value={questionActive.explication || ''}
                  onChange={(e) =>
                    updateQuestion({ ...questionActive, explication: e.target.value || undefined })
                  }
                  placeholder="Règle, contexte ou anecdote…"
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Modale d'aperçu smartphone interactif */}
      {showPreview && questionActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="stage-backdrop flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/20 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 bg-black/25 px-5 py-3.5">
              <span className="text-sm font-bold text-mint">Aperçu écran smartphone</span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 overflow-y-auto p-5">
              <h3 className="font-serif text-lg font-bold leading-snug">{questionActive.titre}</h3>
              {previewMsg ? (
                <div className="space-y-3 rounded-2xl bg-white/95 p-5 text-center text-ink">
                  <p className="font-bold text-good">Réponse de test capturée !</p>
                  <pre className="overflow-x-auto rounded-xl bg-paper p-2 text-left text-xs text-muted">{previewMsg}</pre>
                  <button
                    type="button"
                    onClick={() => setPreviewMsg('')}
                    className="rounded-xl bg-deep px-4 py-2 text-xs font-bold text-cream cursor-pointer"
                  >
                    Tester à nouveau
                  </button>
                </div>
              ) : (
                <PlayerInputs
                  key={questionActive.id}
                  question={construireApercuPublic(questionActive, quiz.medias)}
                  locked={false}
                  onSubmit={(payload) => setPreviewMsg(JSON.stringify(payload, null, 2))}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modale de sélection des 16 types de questions */}
      {showTypeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-line bg-cream shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="font-serif text-xl font-bold text-ink">Choisir un format de question</h2>
              <button
                type="button"
                onClick={() => setShowTypeModal(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-paper cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-6 overflow-y-auto p-6">
              {FAMILLES_QUESTIONS.map((fam) => {
                const items = META_TYPES_QUESTIONS.filter((m) => m.famille === fam.id);
                return (
                  <div key={fam.id} className="space-y-2.5">
                    <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-bold ${fam.couleur}`}>
                      {fam.label}
                    </span>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => ajouterQuestion(item.type)}
                          className="flex flex-col items-start rounded-2xl border border-line bg-white p-3.5 text-left transition-all hover:border-deep hover:shadow-sm cursor-pointer"
                        >
                          <span className="font-semibold text-sm text-ink">{item.label}</span>
                          <span className="mt-1 text-xs text-muted">{item.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
