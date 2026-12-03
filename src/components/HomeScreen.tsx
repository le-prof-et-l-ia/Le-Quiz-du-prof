import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileArchive,
  FileJson,
  FolderOpen,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { FAMILLES_QUESTIONS, META_TYPES_QUESTIONS, QuizDocument } from '../types';
import { exporterQuizJson, exporterQuizZip, importerFichierQuiz } from '../lib/archive';
import { creerQuizDemonstration } from '../lib/demoQuiz';
import { creerId } from '../lib/textUtils';
import AppHeader from './AppHeader';
import BulleAide from './BulleAide';
import { aServeurParDefaut, lireUrlServeur, sauvegarderUrlServeur } from './GamePrimitives';

interface HomeScreenProps {
  quizzes: QuizDocument[];
  pinInitial: string;
  onRejoindre: (pin: string, pseudo: string) => void;
  onNouveauQuiz: () => void;
  onOuvrirEditeur: (quiz: QuizDocument) => void;
  onLancerDirect: (quiz: QuizDocument) => void;
  onSauvegarderQuiz: (quiz: QuizDocument) => Promise<void>;
  onSupprimerQuiz: (id: string) => Promise<void>;
  onOuvrirAssistantIa: () => void;
}

export default function HomeScreen({
  quizzes,
  pinInitial,
  onRejoindre,
  onNouveauQuiz,
  onOuvrirEditeur,
  onLancerDirect,
  onSauvegarderQuiz,
  onSupprimerQuiz,
  onOuvrirAssistantIa,
}: HomeScreenProps) {
  const [pin, setPin] = useState(pinInitial);
  const [pseudo, setPseudo] = useState('');
  const [erreurJoueur, setErreurJoueur] = useState('');
  const [messageImport, setMessageImport] = useState<{ type: 'ok' | 'err'; texte: string } | null>(null);
  const [serverUrl, setServerUrl] = useState(() => lireUrlServeur());
  const [showServerPanel, setShowServerPanel] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanPin = pin.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanPin)) {
      setErreurJoueur('Le code PIN doit comporter exactement 6 chiffres.');
      return;
    }
    if (!pseudo.trim()) {
      setErreurJoueur('Indiquez votre prénom ou un pseudo pour entrer.');
      return;
    }
    setErreurJoueur('');
    onRejoindre(cleanPin, pseudo.trim());
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await importerFichierQuiz(file);
    if (res.erreurs.length > 0 || !res.quiz) {
      setMessageImport({ type: 'err', texte: res.erreurs.join(' ') });
      return;
    }
    const copie: QuizDocument = { ...res.quiz, id: creerId('quiz') };
    await onSauvegarderQuiz(copie);
    setMessageImport({
      type: 'ok',
      texte: `Quiz « ${copie.titre} » importé (${copie.questions.length} question${copie.questions.length > 1 ? 's' : ''}).`,
    });
  }

  async function handleDupliquer(quiz: QuizDocument) {
    const now = new Date().toISOString();
    const copie: QuizDocument = {
      ...quiz,
      id: creerId('quiz'),
      titre: `${quiz.titre} (copie)`,
      creeLe: now,
      modifieLe: now,
    };
    await onSauvegarderQuiz(copie);
  }

  async function handleRestaurerDemo() {
    await onSauvegarderQuiz(creerQuizDemonstration());
    setMessageImport({ type: 'ok', texte: 'Quiz de démonstration (16 formats) restauré.' });
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <AppHeader
        actions={
          <button
            type="button"
            onClick={() => setShowServerPanel((v) => !v)}
            className="rounded-lg border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-muted hover:border-deep hover:text-ink cursor-pointer"
          >
            {serverUrl ? 'Serveur distant configuré' : aServeurParDefaut() ? 'Serveur temps réel actif' : 'Serveur local (par défaut)'}
          </button>
        }
      />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {showServerPanel && (
          <section className="rounded-2xl border border-line bg-cream p-5 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="server-url" className="mb-1 block text-sm font-semibold text-ink">
                  Adresse personnalisée du serveur temps réel (laisser vide pour le serveur par défaut)
                </label>
                <input
                  id="server-url"
                  type="url"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="Ex. https://lequizduprof-salles.votre-sous-domaine.workers.dev"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sauvegarderUrlServeur(serverUrl);
                    setShowServerPanel(false);
                  }}
                  className="rounded-xl bg-deep px-4 py-2 text-sm font-semibold text-cream hover:bg-deeper cursor-pointer"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setServerUrl('');
                    sauvegarderUrlServeur('');
                    setShowServerPanel(false);
                  }}
                  className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-muted hover:text-ink cursor-pointer"
                >
                  Réinitialiser
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Section d'accueil à deux colonnes : Rejoindre (étudiant) / Créer & Animer (enseignant) */}
        <section className="grid gap-6 lg:grid-cols-12">
          {/* Carte joueur */}
          <div className="stage-backdrop relative overflow-hidden rounded-3xl p-6 text-white shadow-lg lg:col-span-5 sm:p-8">
            <div className="relative z-10 flex h-full flex-col justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-mint">
                  <Users className="h-3.5 w-3.5" />
                  Espace joueur
                </span>
                <h1 className="mt-4 font-serif text-3xl font-bold leading-tight">
                  Rejoindre une partie en direct
                </h1>
                <p className="mt-2 text-sm text-white/80">
                  Saisissez le code PIN projeté au tableau et choisissez votre pseudo. Aucun compte n’est demandé.
                </p>
              </div>

              <form onSubmit={handleJoinSubmit} className="space-y-3">
                <div>
                  <label htmlFor="join-pin" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mint">
                    Code PIN à 6 chiffres
                  </label>
                  <input
                    id="join-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^\d\s]/g, ''))}
                    placeholder="123 456"
                    className="w-full rounded-xl border border-white/25 bg-white/95 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-[0.2em] text-ink placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label htmlFor="join-pseudo" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-mint">
                    Votre pseudo
                  </label>
                  <input
                    id="join-pseudo"
                    type="text"
                    maxLength={28}
                    value={pseudo}
                    onChange={(e) => setPseudo(e.target.value)}
                    placeholder="Ex. Minh, Camille…"
                    className="w-full rounded-xl border border-white/25 bg-white/95 px-4 py-2.5 text-base font-medium text-ink placeholder:text-slate-400"
                  />
                </div>

                {erreurJoueur && (
                  <p className="rounded-lg bg-red-500/25 px-3 py-2 text-xs font-medium text-red-100">{erreurJoueur}</p>
                )}

                <button
                  type="submit"
                  className="tactile-btn mt-2 w-full rounded-xl bg-accent px-5 py-3.5 text-base font-bold text-white shadow-md hover:bg-accent-dark cursor-pointer"
                >
                  Entrer dans la salle
                </button>
              </form>
            </div>
          </div>

          {/* Carte enseignant */}
          <div className="flex flex-col justify-between rounded-3xl border border-line bg-cream p-6 shadow-xs lg:col-span-7 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-mint/60 px-3 py-1 text-xs font-semibold text-deep">
                  Atelier enseignant
                </span>
                <BulleAide titre="Créer un quiz en trois étapes" texteBouton="Comment créer un quiz ?" align="right">
                  <p>
                    <strong className="text-ink">1. Manuellement :</strong> cliquez sur <em>Nouveau quiz</em>, choisissez
                    vos formats parmi les 16 proposés et vérifiez le rendu sur téléphone avec l’aperçu intégré.
                  </p>
                  <p>
                    <strong className="text-ink">2. Avec une IA :</strong> cliquez sur <em>Générer avec une IA</em> pour
                    obtenir un prompt adapté à votre niveau CECRL, puis collez le résultat.
                  </p>
                  <p>
                    <strong className="text-ink">3. Depuis un fichier :</strong> importez un fichier <code>.quiz.zip</code>{' '}
                    ou <code>.json</code> préparé sur un autre poste.
                  </p>
                </BulleAide>
              </div>
              <h2 className="mt-4 font-serif text-3xl font-bold leading-tight text-ink">
                Préparer et animer vos quiz ludiques
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Seize formats interactifs (QCM, remise en ordre, paires, catégories, phrase à trous, épingle sur image,
                curseur, écoute audio, nuage de mots…) pensés pour la classe de langue, jusqu’à 200 participants.
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {FAMILLES_QUESTIONS.map((f) => (
                  <span key={f.id} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${f.couleur}`}>
                    {f.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onNouveauQuiz}
                  className="inline-flex items-center gap-2 rounded-xl bg-deep px-4 py-2.5 text-sm font-semibold text-cream shadow-xs hover:bg-deeper cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Nouveau quiz
                </button>
                <BulleAide titre="Créer un quiz de zéro" labelBouton="Aide sur Nouveau quiz" align="left">
                  <p>
                    Choisissez librement parmi 16 formats (QCM, ordre, paires, curseur, écoute audio, nuage de mots…),
                    ajoutez des images ou extraits audio et enregistrez dans ce navigateur.
                  </p>
                </BulleAide>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOuvrirAssistantIa}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-accent-dark cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Générer avec une IA
                </button>
                <BulleAide titre="Générer avec ChatGPT, Claude ou Gemini" labelBouton="Aide sur Générer avec une IA" align="center">
                  <p>
                    L’assistant prépare un prompt prêt à copier selon votre thème, votre niveau CECRL et les types de
                    questions souhaités, puis importe directement le fichier JSON produit.
                  </p>
                </BulleAide>
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-deep cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Importer (.json / .quiz.zip)
                </button>
                <BulleAide titre="Importer un quiz existant" labelBouton="Aide sur l’importation" align="left">
                  <p>
                    Charge un quiz sauvegardé depuis un autre ordinateur ou partagé par un collègue. Le format{' '}
                    <code>.quiz.zip</code> inclut automatiquement toutes les images et les fichiers audio.
                  </p>
                </BulleAide>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.zip,.quiz.json,.quiz.zip"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>

            {messageImport && (
              <div
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                  messageImport.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {messageImport.texte}
              </div>
            )}
          </div>
        </section>

        {/* Bibliothèque locale de l'enseignant */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold text-ink">Votre bibliothèque locale</h2>
              <p className="text-sm text-muted">
                Enregistrée uniquement dans ce navigateur : exportez vos quiz en fichier pour les lancer sur un autre
                ordinateur ou les partager.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <BulleAide
                titre="Préparer sur un poste et lancer sur un autre"
                texteBouton="Utiliser sur un autre ordinateur"
                align="left"
              >
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>
                    <strong className="text-ink">Sur votre ordinateur de préparation :</strong> cliquez sur{' '}
                    <strong className="text-ink">ZIP</strong> (avec images et audio) ou{' '}
                    <strong className="text-ink">JSON</strong> (texte seul) sur la carte du quiz, puis déposez le fichier
                    sur OneDrive, Google Drive, clé USB ou par courriel.
                  </li>
                  <li>
                    <strong className="text-ink">Sur l’ordinateur de la salle :</strong> ouvrez l’application, cliquez sur{' '}
                    <em>Importer (.json / .quiz.zip)</em>, puis sur <em>Lancer en direct</em> avec votre code enseignant.
                  </li>
                  <li>
                    <strong className="text-ink">Poste partagé :</strong> utilisez une fenêtre de navigation privée (ou
                    supprimez le quiz après le cours) pour ne rien laisser dans le navigateur de la salle.
                  </li>
                </ol>
              </BulleAide>
              <button
                type="button"
                onClick={handleRestaurerDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-muted hover:border-deep hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurer le quiz démo (16 formats)
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {quizzes.map((quiz) => {
              const typesPresents = Array.from(new Set(quiz.questions.map((q) => q.type)));
              return (
                <article
                  key={quiz.id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-cream p-5 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-serif text-xl font-bold text-ink">{quiz.titre}</h3>
                      {quiz.niveau && (
                        <span className="shrink-0 rounded-full bg-mint px-2.5 py-0.5 text-xs font-bold text-deep">
                          {quiz.niveau}
                        </span>
                      )}
                    </div>
                    {quiz.description && <p className="mt-1.5 text-sm text-muted">{quiz.description}</p>}

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span className="rounded-md bg-paper px-2 py-0.5 font-semibold text-ink">
                        {quiz.questions.length} question{quiz.questions.length > 1 ? 's' : ''}
                      </span>
                      {typesPresents.slice(0, 4).map((t) => (
                        <span key={t} className="rounded-md border border-line bg-white px-2 py-0.5">
                          {META_TYPES_QUESTIONS.find((m) => m.type === t)?.label || t}
                        </span>
                      ))}
                      {typesPresents.length > 4 && (
                        <span className="rounded-md border border-line bg-white px-2 py-0.5">
                          +{typesPresents.length - 4} autres formats
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onLancerDirect(quiz)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-sm font-bold text-white hover:bg-accent-dark cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Lancer en direct
                      </button>
                      <button
                        type="button"
                        onClick={() => onOuvrirEditeur(quiz)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:border-deep cursor-pointer"
                      >
                        <FolderOpen className="h-4 w-4" />
                        Modifier
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => exporterQuizJson(quiz)}
                        title="Exporter en JSON (texte seul, léger pour transférer ou modifier)"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-muted hover:bg-paper hover:text-ink cursor-pointer"
                      >
                        <FileJson className="h-4 w-4" />
                        <span>JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exporterQuizZip(quiz)}
                        title="Exporter en .quiz.zip (inclut images et audio pour lancer sur un autre ordinateur)"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-muted hover:bg-paper hover:text-ink cursor-pointer"
                      >
                        {quiz.medias && Object.keys(quiz.medias).length > 0 ? (
                          <FileArchive className="h-4 w-4" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span>ZIP</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDupliquer(quiz)}
                        title="Dupliquer ce quiz"
                        className="rounded-lg p-2 text-muted hover:bg-paper hover:text-ink cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Supprimer le quiz « ${quiz.titre} » ?`)) {
                            onSupprimerQuiz(quiz.id);
                          }
                        }}
                        title="Supprimer ce quiz"
                        className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-bad cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
