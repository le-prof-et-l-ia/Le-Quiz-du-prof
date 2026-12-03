import { useEffect, useState } from 'react';
import { QuizDocument } from './types';
import { listerQuizzes, sauvegarderQuiz, supprimerQuiz } from './lib/storage';
import { creerId } from './lib/textUtils';
import { creerQuestionParDefaut } from './lib/validation';
import AiGeneratorModal from './components/AiGeneratorModal';
import EditorScreen from './components/EditorScreen';
import HomeScreen from './components/HomeScreen';
import HostLiveScreen from './components/HostLiveScreen';
import PlayerLiveScreen from './components/PlayerLiveScreen';

type VueApp =
  | { nom: 'accueil' }
  | { nom: 'editeur'; quiz: QuizDocument }
  | { nom: 'animateur'; quiz: QuizDocument }
  | { nom: 'joueur'; pin: string; pseudo: string };

export default function App() {
  const [quizzes, setQuizzes] = useState<QuizDocument[]>([]);
  const [chargement, setChargement] = useState(true);
  const [showAiModal, setShowAiModal] = useState(false);

  const pinInitial = (() => {
    try {
      return new URLSearchParams(window.location.search).get('pin') || '';
    } catch {
      return '';
    }
  })();

  const [vue, setVue] = useState<VueApp>({ nom: 'accueil' });

  async function recharger() {
    const liste = await listerQuizzes();
    setQuizzes(liste);
    setChargement(false);
  }

  useEffect(() => {
    recharger().catch(() => setChargement(false));
  }, []);

  async function handleSauvegarder(quiz: QuizDocument) {
    await sauvegarderQuiz(quiz);
    await recharger();
  }

  async function handleSupprimer(id: string) {
    await supprimerQuiz(id);
    await recharger();
  }

  async function handleNouveauQuiz() {
    const now = new Date().toISOString();
    const nouveau: QuizDocument = {
      format: 'le-quiz-du-prof-v1',
      id: creerId('quiz'),
      titre: 'Nouveau quiz pour la classe',
      niveau: 'B1–B2',
      creeLe: now,
      modifieLe: now,
      questions: [creerQuestionParDefaut('qcm_unique')],
    };
    await handleSauvegarder(nouveau);
    setVue({ nom: 'editeur', quiz: nouveau });
  }

  if (chargement) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper font-serif text-lg text-deep">
        Chargement de Le Quiz du prof…
      </div>
    );
  }

  if (vue.nom === 'editeur') {
    return (
      <EditorScreen
        quizInitial={vue.quiz}
        onRetourAccueil={() => setVue({ nom: 'accueil' })}
        onSauvegarder={handleSauvegarder}
        onLancerDirect={(q) => setVue({ nom: 'animateur', quiz: q })}
      />
    );
  }

  if (vue.nom === 'animateur') {
    return <HostLiveScreen quiz={vue.quiz} onQuitter={() => setVue({ nom: 'accueil' })} />;
  }

  if (vue.nom === 'joueur') {
    return (
      <PlayerLiveScreen
        pin={vue.pin}
        pseudo={vue.pseudo}
        onQuitter={() => setVue({ nom: 'accueil' })}
      />
    );
  }

  return (
    <>
      <HomeScreen
        quizzes={quizzes}
        pinInitial={pinInitial}
        onRejoindre={(pin, pseudo) => setVue({ nom: 'joueur', pin, pseudo })}
        onNouveauQuiz={handleNouveauQuiz}
        onOuvrirEditeur={(quiz) => setVue({ nom: 'editeur', quiz })}
        onLancerDirect={(quiz) => setVue({ nom: 'animateur', quiz })}
        onSauvegarderQuiz={handleSauvegarder}
        onSupprimerQuiz={handleSupprimer}
        onOuvrirAssistantIa={() => setShowAiModal(true)}
      />

      {showAiModal && (
        <AiGeneratorModal
          onFermer={() => setShowAiModal(false)}
          onQuizCree={async (quiz) => {
            await handleSauvegarder(quiz);
            setShowAiModal(false);
            setVue({ nom: 'editeur', quiz });
          }}
        />
      )}
    </>
  );
}
