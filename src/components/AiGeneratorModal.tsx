import { useState } from 'react';
import { Check, Copy, Sparkles, X } from 'lucide-react';
import { META_TYPES_QUESTIONS, QuestionType, QuizDocument } from '../types';
import { construirePromptIa } from '../lib/aiPrompt';
import { validerQuizDocument } from '../lib/validation';
import { creerId } from '../lib/textUtils';

interface AiGeneratorModalProps {
  onFermer: () => void;
  onQuizCree: (quiz: QuizDocument) => Promise<void>;
}

export default function AiGeneratorModal({ onFermer, onQuizCree }: AiGeneratorModalProps) {
  const [sujet, setSujet] = useState('');
  const [niveau, setNiveau] = useState('B1–B2');
  const [nombreQuestions, setNombreQuestions] = useState(10);
  const [typesSelectionnes, setTypesSelectionnes] = useState<QuestionType[]>([
    'qcm_unique',
    'qcm_multiple',
    'vrai_faux',
    'ordre',
    'paires',
    'phrase_trous',
    'chasse_faute',
    'curseur',
  ]);
  const [copie, setCopie] = useState(false);
  const [jsonColle, setJsonColle] = useState('');
  const [erreurs, setErreurs] = useState<string[]>([]);

  const prompt = construirePromptIa({
    sujet,
    niveau,
    nombreQuestions,
    typesSelectionnes,
  });

  function toggleType(t: QuestionType) {
    setTypesSelectionnes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function handleCopierPrompt() {
    await navigator.clipboard.writeText(prompt);
    setCopie(true);
    setTimeout(() => setCopie(false), 2000);
  }

  async function handleImporterJson() {
    const clean = jsonColle
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    if (!clean) {
      setErreurs(['Collez d’abord le JSON produit par votre IA.']);
      return;
    }
    try {
      const parsed = JSON.parse(clean);
      const res = validerQuizDocument(parsed);
      if (res.erreurs.length > 0 || !res.quiz) {
        setErreurs(res.erreurs);
        return;
      }
      const quiz: QuizDocument = { ...res.quiz, id: creerId('quiz') };
      await onQuizCree(quiz);
    } catch (err) {
      setErreurs([`JSON invalide : ${err instanceof Error ? err.message : 'erreur de syntaxe'}`]);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-line bg-cream shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-accent" />
            <h2 className="font-serif text-xl font-bold text-ink">Générer un quiz avec l’IA de votre choix</h2>
          </div>
          <button
            type="button"
            onClick={onFermer}
            className="rounded-lg p-1.5 text-muted hover:bg-paper hover:text-ink cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 overflow-y-auto p-6 lg:grid-cols-2">
          {/* Colonne 1 : Paramètres et prompt */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-deep">1. Préparer la consigne</h3>
            <div>
              <label htmlFor="ai-sujet" className="mb-1 block text-xs font-semibold text-muted">
                Sujet, leçon ou vocabulaire cible
              </label>
              <input
                id="ai-sujet"
                type="text"
                value={sujet}
                onChange={(e) => setSujet(e.target.value)}
                placeholder="Ex. Le subjonctif présent, la francophonie, l’environnement…"
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ai-niveau" className="mb-1 block text-xs font-semibold text-muted">
                  Niveau
                </label>
                <input
                  id="ai-niveau"
                  type="text"
                  value={niveau}
                  onChange={(e) => setNiveau(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ai-nb" className="mb-1 block text-xs font-semibold text-muted">
                  Nombre de questions
                </label>
                <input
                  id="ai-nb"
                  type="number"
                  min={2}
                  max={40}
                  value={nombreQuestions}
                  onChange={(e) => setNombreQuestions(Math.max(2, Math.min(40, Number(e.target.value) || 10)))}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">Formats souhaités ({typesSelectionnes.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setTypesSelectionnes(
                      typesSelectionnes.length === META_TYPES_QUESTIONS.length
                        ? ['qcm_unique', 'vrai_faux']
                        : META_TYPES_QUESTIONS.map((m) => m.type)
                    )
                  }
                  className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                >
                  {typesSelectionnes.length === META_TYPES_QUESTIONS.length ? 'Réduire' : 'Tout sélectionner'}
                </button>
              </div>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-line bg-white p-2.5">
                {META_TYPES_QUESTIONS.map((m) => {
                  const actif = typesSelectionnes.includes(m.type);
                  return (
                    <button
                      key={m.type}
                      type="button"
                      onClick={() => toggleType(m.type)}
                      className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        actif ? 'border-deep bg-deep text-cream' : 'border-line bg-paper text-muted hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopierPrompt}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-deep px-4 py-2.5 text-sm font-semibold text-cream hover:bg-deeper cursor-pointer"
            >
              {copie ? <Check className="h-4 w-4 text-mint" /> : <Copy className="h-4 w-4" />}
              {copie ? 'Consigne copiée !' : 'Copier la consigne pour Claude / ChatGPT / Gemini'}
            </button>
          </div>

          {/* Colonne 2 : Collage du JSON */}
          <div className="flex flex-col space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-deep">2. Coller le JSON généré</h3>
            <textarea
              value={jsonColle}
              onChange={(e) => {
                setJsonColle(e.target.value);
                setErreurs([]);
              }}
              placeholder='Collez ici la réponse JSON complète ({ "format": "le-quiz-du-prof-v1", ... })'
              className="min-h-[260px] flex-1 rounded-xl border border-line bg-white p-3 font-mono text-xs"
            />
            {erreurs.length > 0 && (
              <div className="max-h-28 overflow-y-auto rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                {erreurs.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={handleImporterJson}
              className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-dark cursor-pointer"
            >
              Créer le quiz et l’ouvrir dans l’éditeur
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
