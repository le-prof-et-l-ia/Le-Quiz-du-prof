import {
  Question,
  QuestionAudioEcoute,
  QuestionCategories,
  QuestionChasseFaute,
  QuestionCurseur,
  QuestionEpingleImage,
  QuestionLettresMelangees,
  QuestionMultiplier,
  QuestionNuageMots,
  QuestionOrdre,
  QuestionPaires,
  QuestionPhraseTrous,
  QuestionQcmMultiple,
  QuestionQcmUnique,
  QuestionRevelationProgressive,
  QuestionSondage,
  QuestionTexteCourt,
  QuestionType,
  QuestionVraiFaux,
  QuizDocument,
} from '../types';
import { creerId } from './textUtils';

const VALID_TYPES = new Set<QuestionType>([
  'qcm_unique',
  'qcm_multiple',
  'vrai_faux',
  'ordre',
  'paires',
  'categories',
  'texte_court',
  'phrase_trous',
  'lettres_melangees',
  'chasse_faute',
  'epingle_image',
  'curseur',
  'revelation_progressive',
  'audio_ecoute',
  'sondage',
  'nuage_mots',
]);

const VALID_MULTIPLIERS = new Set<QuestionMultiplier>(['normal', 'double', 'pari']);

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim())).filter(Boolean);
}

function asNumber(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function creerQuestionParDefaut(type: QuestionType): Question {
  const base = {
    id: creerId('q'),
    titre: '',
    explication: '',
    dureeSecondes: 20,
    multiplicateur: 'normal' as QuestionMultiplier,
  };

  switch (type) {
    case 'qcm_unique':
      return { ...base, type, titre: 'Nouvelle question QCM', choix: ['Option A', 'Option B', 'Option C', 'Option D'], indexCorrect: 0 };
    case 'qcm_multiple':
      return { ...base, type, titre: 'Cochez toutes les bonnes réponses', choix: ['Choix 1', 'Choix 2', 'Choix 3', 'Choix 4'], indicesCorrects: [0, 1], baremePartiel: true };
    case 'vrai_faux':
      return { ...base, type, titre: 'Affirmation à évaluer', libelleVrai: 'Vrai', libelleFaux: 'Faux', correct: true };
    case 'ordre':
      return { ...base, type, titre: 'Remettez ces éléments dans le bon ordre', dureeSecondes: 30, elementsDansOrdre: ['Étape 1', 'Étape 2', 'Étape 3', 'Étape 4'], baremePartiel: true };
    case 'paires':
      return {
        ...base,
        type,
        titre: 'Associez chaque élément à sa correspondance',
        dureeSecondes: 30,
        paires: [
          { gauche: 'Expression 1', droite: 'Sens 1' },
          { gauche: 'Expression 2', droite: 'Sens 2' },
          { gauche: 'Expression 3', droite: 'Sens 3' },
        ],
      };
    case 'categories':
      return {
        ...base,
        type,
        titre: 'Classez chaque mot dans la bonne catégorie',
        dureeSecondes: 30,
        categories: ['Catégorie A', 'Catégorie B'],
        elements: [
          { texte: 'Élément 1', categorieIndex: 0 },
          { texte: 'Élément 2', categorieIndex: 1 },
          { texte: 'Élément 3', categorieIndex: 0 },
          { texte: 'Élément 4', categorieIndex: 1 },
        ],
      };
    case 'texte_court':
      return {
        ...base,
        type,
        titre: 'Écrivez la réponse attendue',
        dureeSecondes: 25,
        reponsesAcceptees: ['réponse'],
        ignorerAccents: true,
        ignorerCasse: true,
        toleranceFauteFrappe: false,
      };
    case 'phrase_trous':
      return {
        ...base,
        type,
        titre: 'Complétez la phrase',
        dureeSecondes: 30,
        texteAvecTrous: 'Je suis allé {1} cinéma et j’ai pensé {2} toi.',
        modeTrous: 'menu',
        trous: [
          { reponse: 'au', distracteurs: ['à la', 'en'] },
          { reponse: 'à', distracteurs: ['de', 'pour'] },
        ],
        intrusGlobaux: [],
      };
    case 'lettres_melangees':
      return {
        ...base,
        type,
        titre: 'Recomposez ce mot à partir des lettres',
        dureeSecondes: 25,
        cible: 'BOULANGERIE',
        indice: 'On y achète du pain et des croissants.',
      };
    case 'chasse_faute':
      return {
        ...base,
        type,
        titre: 'Touchez le segment qui contient une erreur',
        dureeSecondes: 25,
        segments: ['Hier soir,', 'les étudiants', 'ont visité', 'leurs amies', 'qui était', 'très contentes.'],
        indexFaute: 4,
        correction: 'qui étaient',
      };
    case 'epingle_image':
      return {
        ...base,
        type,
        titre: 'Placez votre épingle sur la zone demandée',
        dureeSecondes: 25,
        imageCible: '',
        zone: { forme: 'cercle', x: 50, y: 50, rayon: 12 },
      };
    case 'curseur':
      return {
        ...base,
        type,
        titre: 'Estimez cette valeur chiffrée',
        dureeSecondes: 20,
        min: 0,
        max: 100,
        pas: 1,
        valeurExacte: 50,
        margeTolerance: 15,
        unite: '%',
      };
    case 'revelation_progressive':
      return {
        ...base,
        type,
        titre: 'De quoi s’agit-il ?',
        dureeSecondes: 30,
        modeRevelation: 'indices',
        indices: ['Indice 1 (difficile)', 'Indice 2 (intermédiaire)', 'Indice 3 (facile)'],
        modeReponse: 'qcm',
        choix: ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D'],
        indexCorrect: 0,
      };
    case 'audio_ecoute':
      return {
        ...base,
        type,
        titre: 'Écoutez attentivement puis répondez',
        dureeSecondes: 25,
        tts: { texte: 'Bonjour, je voudrais un aller-retour pour Lyon, s’il vous plaît.', langue: 'fr-FR', vitesse: 1 },
        verrouillerPendantEcouteSecondes: 4,
        modeReponse: 'qcm',
        choix: ['À la gare', 'À la boulangerie', 'À la pharmacie', 'À la poste'],
        indexCorrect: 0,
      };
    case 'sondage':
      return {
        ...base,
        type,
        titre: 'Quel est votre avis ?',
        dureeSecondes: 20,
        choix: ['Tout à fait d’accord', 'Plutôt d’accord', 'Plutôt pas d’accord', 'Pas du tout d’accord'],
        afficherResultatsTempsReel: true,
      };
    case 'nuage_mots':
      return {
        ...base,
        type,
        titre: 'Citez un à trois mots qui vous viennent à l’esprit',
        dureeSecondes: 25,
        maxMotsParJoueur: 2,
      };
  }
}

export function validerQuestion(raw: unknown, index: number): { question?: Question; erreurs: string[] } {
  const num = index + 1;
  if (!raw || typeof raw !== 'object') {
    return { erreurs: [`Question ${num} : objet attendu.`] };
  }
  const obj = raw as Record<string, unknown>;
  const type = obj.type as QuestionType;
  if (!VALID_TYPES.has(type)) {
    return { erreurs: [`Question ${num} : type inconnu « ${String(obj.type)} ».`] };
  }

  const titre = asString(obj.titre);
  if (!titre) {
    return { erreurs: [`Question ${num} : l’énoncé (« titre ») est vide.`] };
  }

  const id = asString(obj.id) || creerId('q');
  const explication = asString(obj.explication) || undefined;
  const dureeSecondes = clamp(Math.round(asNumber(obj.dureeSecondes, 20)), 5, 180);
  const multiplicateur: QuestionMultiplier = VALID_MULTIPLIERS.has(obj.multiplicateur as QuestionMultiplier)
    ? (obj.multiplicateur as QuestionMultiplier)
    : 'normal';
  const themePari = asString(obj.themePari) || undefined;
  const imageIllustration = asString(obj.imageIllustration) || undefined;

  const base = { id, type, titre, explication, dureeSecondes, multiplicateur, themePari, imageIllustration };

  switch (type) {
    case 'qcm_unique': {
      const choix = asStringArray(obj.choix);
      if (choix.length < 2 || choix.length > 6) {
        return { erreurs: [`Question ${num} (QCM unique) : il faut entre 2 et 6 choix.`] };
      }
      const indexCorrect = Math.trunc(asNumber(obj.indexCorrect, 0));
      if (indexCorrect < 0 || indexCorrect >= choix.length) {
        return { erreurs: [`Question ${num} (QCM unique) : indexCorrect (${indexCorrect}) hors limites.`] };
      }
      const q: QuestionQcmUnique = {
        ...base,
        type,
        choix,
        indexCorrect,
        masquerChoixSurTelephone: Boolean(obj.masquerChoixSurTelephone),
      };
      return { question: q, erreurs: [] };
    }

    case 'qcm_multiple': {
      const choix = asStringArray(obj.choix);
      if (choix.length < 2 || choix.length > 6) {
        return { erreurs: [`Question ${num} (QCM multiple) : il faut entre 2 et 6 choix.`] };
      }
      const indicesCorrects = Array.isArray(obj.indicesCorrects)
        ? Array.from(new Set(obj.indicesCorrects.map((n) => Math.trunc(Number(n))).filter((n) => n >= 0 && n < choix.length)))
        : [];
      if (indicesCorrects.length === 0) {
        return { erreurs: [`Question ${num} (QCM multiple) : indiquez au moins une bonne réponse.`] };
      }
      const q: QuestionQcmMultiple = {
        ...base,
        type,
        choix,
        indicesCorrects,
        baremePartiel: obj.baremePartiel !== false,
      };
      return { question: q, erreurs: [] };
    }

    case 'vrai_faux': {
      const q: QuestionVraiFaux = {
        ...base,
        type,
        libelleVrai: asString(obj.libelleVrai, 'Vrai') || 'Vrai',
        libelleFaux: asString(obj.libelleFaux, 'Faux') || 'Faux',
        correct: Boolean(obj.correct),
      };
      return { question: q, erreurs: [] };
    }

    case 'ordre': {
      const elementsDansOrdre = asStringArray(obj.elementsDansOrdre);
      if (elementsDansOrdre.length < 3 || elementsDansOrdre.length > 6) {
        return { erreurs: [`Question ${num} (Remise dans l’ordre) : il faut entre 3 et 6 éléments.`] };
      }
      const q: QuestionOrdre = { ...base, type, elementsDansOrdre, baremePartiel: obj.baremePartiel !== false };
      return { question: q, erreurs: [] };
    }

    case 'paires': {
      const rawPaires = Array.isArray(obj.paires) ? obj.paires : [];
      const paires = rawPaires
        .map((p) => {
          if (!p || typeof p !== 'object') return null;
          const rec = p as Record<string, unknown>;
          const gauche = asString(rec.gauche);
          const droite = asString(rec.droite);
          return gauche && droite ? { gauche, droite } : null;
        })
        .filter((p): p is { gauche: string; droite: string } => p !== null);
      if (paires.length < 3 || paires.length > 5) {
        return { erreurs: [`Question ${num} (Association de paires) : il faut entre 3 et 5 paires complètes.`] };
      }
      const q: QuestionPaires = { ...base, type, paires };
      return { question: q, erreurs: [] };
    }

    case 'categories': {
      const categories = asStringArray(obj.categories);
      if (categories.length < 2 || categories.length > 3) {
        return { erreurs: [`Question ${num} (Tri par catégories) : il faut 2 ou 3 catégories.`] };
      }
      const rawElements = Array.isArray(obj.elements) ? obj.elements : [];
      const elements = rawElements
        .map((e) => {
          if (!e || typeof e !== 'object') return null;
          const rec = e as Record<string, unknown>;
          const texte = asString(rec.texte);
          const categorieIndex = Math.trunc(asNumber(rec.categorieIndex, 0));
          if (!texte || categorieIndex < 0 || categorieIndex >= categories.length) return null;
          return { texte, categorieIndex };
        })
        .filter((e): e is { texte: string; categorieIndex: number } => e !== null);
      if (elements.length < 4 || elements.length > 8) {
        return { erreurs: [`Question ${num} (Tri par catégories) : il faut entre 4 et 8 étiquettes.`] };
      }
      const q: QuestionCategories = { ...base, type, categories, elements };
      return { question: q, erreurs: [] };
    }

    case 'texte_court': {
      const reponsesAcceptees = asStringArray(obj.reponsesAcceptees);
      if (reponsesAcceptees.length === 0) {
        return { erreurs: [`Question ${num} (Réponse courte) : indiquez au moins une réponse acceptée.`] };
      }
      const q: QuestionTexteCourt = {
        ...base,
        type,
        reponsesAcceptees,
        ignorerAccents: obj.ignorerAccents !== false,
        ignorerCasse: obj.ignorerCasse !== false,
        toleranceFauteFrappe: Boolean(obj.toleranceFauteFrappe),
      };
      return { question: q, erreurs: [] };
    }

    case 'phrase_trous': {
      const texteAvecTrous = asString(obj.texteAvecTrous);
      const rawTrous = Array.isArray(obj.trous) ? obj.trous : [];
      const trous = rawTrous
        .map((t) => {
          if (!t || typeof t !== 'object') return null;
          const rec = t as Record<string, unknown>;
          const reponse = asString(rec.reponse);
          const distracteurs = asStringArray(rec.distracteurs);
          return reponse ? { reponse, distracteurs } : null;
        })
        .filter((t): t is { reponse: string; distracteurs: string[] } => t !== null);
      if (!texteAvecTrous || trous.length < 1 || trous.length > 3) {
        return { erreurs: [`Question ${num} (Phrase à trous) : indiquez le texte et 1 à 3 trous ({1}, {2}…).`] };
      }
      const modeTrous = obj.modeTrous === 'etiquettes' ? 'etiquettes' : 'menu';
      if (modeTrous === 'menu' && trous.some((t) => t.distracteurs.length === 0)) {
        return { erreurs: [`Question ${num} (Phrase à trous) : en mode menu, chaque trou doit avoir au moins 1 distracteur.`] };
      }
      const q: QuestionPhraseTrous = {
        ...base,
        type,
        texteAvecTrous,
        modeTrous,
        trous,
        intrusGlobaux: asStringArray(obj.intrusGlobaux),
      };
      return { question: q, erreurs: [] };
    }

    case 'lettres_melangees': {
      const cible = asString(obj.cible);
      if (cible.replace(/\s+/g, '').length < 3) {
        return { erreurs: [`Question ${num} (Lettres mélangées) : le mot cible doit comporter au moins 3 caractères.`] };
      }
      const decoupage = asStringArray(obj.decoupage);
      const q: QuestionLettresMelangees = {
        ...base,
        type,
        cible,
        decoupage: decoupage.length >= 2 ? decoupage : undefined,
        indice: asString(obj.indice) || undefined,
      };
      return { question: q, erreurs: [] };
    }

    case 'chasse_faute': {
      const segments = asStringArray(obj.segments);
      if (segments.length < 3 || segments.length > 10) {
        return { erreurs: [`Question ${num} (Chasse à la faute) : il faut entre 3 et 10 segments.`] };
      }
      const indexFaute = Math.trunc(asNumber(obj.indexFaute, 0));
      if (indexFaute < 0 || indexFaute >= segments.length) {
        return { erreurs: [`Question ${num} (Chasse à la faute) : indexFaute hors limites.`] };
      }
      const q: QuestionChasseFaute = {
        ...base,
        type,
        segments,
        indexFaute,
        correction: asString(obj.correction) || undefined,
      };
      return { question: q, erreurs: [] };
    }

    case 'epingle_image': {
      const imageCible = asString(obj.imageCible) || imageIllustration || '';
      const rawZone = (obj.zone && typeof obj.zone === 'object' ? obj.zone : {}) as Record<string, unknown>;
      const forme = rawZone.forme === 'rectangle' ? 'rectangle' : 'cercle';
      const x = clamp(asNumber(rawZone.x, 50), 0, 100);
      const y = clamp(asNumber(rawZone.y, 50), 0, 100);
      const q: QuestionEpingleImage = {
        ...base,
        type,
        imageCible,
        zone:
          forme === 'cercle'
            ? { forme: 'cercle', x, y, rayon: clamp(asNumber(rawZone.rayon, 12), 2, 50) }
            : {
                forme: 'rectangle',
                x,
                y,
                largeur: clamp(asNumber(rawZone.largeur, 20), 3, 100),
                hauteur: clamp(asNumber(rawZone.hauteur, 20), 3, 100),
              },
      };
      return { question: q, erreurs: [] };
    }

    case 'curseur': {
      const min = asNumber(obj.min, 0);
      const max = asNumber(obj.max, 100);
      if (max <= min) {
        return { erreurs: [`Question ${num} (Curseur) : max doit être strictement supérieur à min.`] };
      }
      const pas = Math.max(0.01, asNumber(obj.pas, 1));
      const valeurExacte = clamp(asNumber(obj.valeurExacte, (min + max) / 2), min, max);
      const margeTolerance = Math.max(0, asNumber(obj.margeTolerance, (max - min) * 0.15));
      const q: QuestionCurseur = {
        ...base,
        type,
        min,
        max,
        pas,
        valeurExacte,
        margeTolerance,
        unite: asString(obj.unite) || undefined,
      };
      return { question: q, erreurs: [] };
    }

    case 'revelation_progressive': {
      const modeRevelation = obj.modeRevelation === 'image' ? 'image' : 'indices';
      const modeReponse = obj.modeReponse === 'texte' ? 'texte' : 'qcm';
      const indicesArr = asStringArray(obj.indices);
      const indices: [string, string, string] | undefined =
        modeRevelation === 'indices'
          ? [indicesArr[0] || 'Indice 1', indicesArr[1] || 'Indice 2', indicesArr[2] || 'Indice 3']
          : undefined;

      const choix = modeReponse === 'qcm' ? asStringArray(obj.choix) : undefined;
      const indexCorrect = modeReponse === 'qcm' ? Math.trunc(asNumber(obj.indexCorrect, 0)) : undefined;
      const reponsesAcceptees = modeReponse === 'texte' ? asStringArray(obj.reponsesAcceptees) : undefined;

      if (modeReponse === 'qcm' && (!choix || choix.length < 2 || indexCorrect! < 0 || indexCorrect! >= choix.length)) {
        return { erreurs: [`Question ${num} (Révélation progressive) : il faut 2 à 6 choix et un indexCorrect valide.`] };
      }
      if (modeReponse === 'texte' && (!reponsesAcceptees || reponsesAcceptees.length === 0)) {
        return { erreurs: [`Question ${num} (Révélation progressive) : indiquez au moins une réponse acceptée.`] };
      }

      const q: QuestionRevelationProgressive = {
        ...base,
        type,
        modeRevelation,
        indices,
        modeReponse,
        choix,
        indexCorrect,
        reponsesAcceptees,
        ignorerAccents: obj.ignorerAccents !== false,
      };
      return { question: q, erreurs: [] };
    }

    case 'audio_ecoute': {
      const audioSource = asString(obj.audioSource) || undefined;
      const rawTts = obj.tts && typeof obj.tts === 'object' ? (obj.tts as Record<string, unknown>) : null;
      const ttsText = rawTts ? asString(rawTts.texte) : '';
      const tts = ttsText
        ? {
            texte: ttsText,
            langue: asString(rawTts?.langue, 'fr-FR') || 'fr-FR',
            vitesse: clamp(asNumber(rawTts?.vitesse, 1), 0.6, 1.5),
          }
        : undefined;
      if (!audioSource && !tts) {
        return { erreurs: [`Question ${num} (Écoute audio) : fournissez un fichier audio ou un texte pour la synthèse vocale.`] };
      }
      const modeReponse = obj.modeReponse === 'texte' ? 'texte' : 'qcm';
      const choix = modeReponse === 'qcm' ? asStringArray(obj.choix) : undefined;
      const indexCorrect = modeReponse === 'qcm' ? Math.trunc(asNumber(obj.indexCorrect, 0)) : undefined;
      const reponsesAcceptees = modeReponse === 'texte' ? asStringArray(obj.reponsesAcceptees) : undefined;

      if (modeReponse === 'qcm' && (!choix || choix.length < 2 || indexCorrect! < 0 || indexCorrect! >= choix.length)) {
        return { erreurs: [`Question ${num} (Écoute audio) : il faut 2 à 6 choix et un indexCorrect valide.`] };
      }
      if (modeReponse === 'texte' && (!reponsesAcceptees || reponsesAcceptees.length === 0)) {
        return { erreurs: [`Question ${num} (Écoute audio) : indiquez au moins une réponse acceptée.`] };
      }

      const q: QuestionAudioEcoute = {
        ...base,
        type,
        audioSource,
        tts,
        verrouillerPendantEcouteSecondes: clamp(Math.round(asNumber(obj.verrouillerPendantEcouteSecondes, 0)), 0, 30),
        modeReponse,
        choix,
        indexCorrect,
        reponsesAcceptees,
      };
      return { question: q, erreurs: [] };
    }

    case 'sondage': {
      const choix = asStringArray(obj.choix);
      if (choix.length < 2 || choix.length > 6) {
        return { erreurs: [`Question ${num} (Sondage) : il faut entre 2 et 6 options.`] };
      }
      const q: QuestionSondage = {
        ...base,
        type,
        choix,
        afficherResultatsTempsReel: obj.afficherResultatsTempsReel !== false,
      };
      return { question: q, erreurs: [] };
    }

    case 'nuage_mots': {
      const q: QuestionNuageMots = {
        ...base,
        type,
        maxMotsParJoueur: clamp(Math.round(asNumber(obj.maxMotsParJoueur, 2)), 1, 3),
      };
      return { question: q, erreurs: [] };
    }
  }
}

export function validerQuizDocument(raw: unknown): { quiz?: QuizDocument; erreurs: string[] } {
  const now = new Date().toISOString();
  let sourceObj: Record<string, unknown>;

  if (Array.isArray(raw)) {
    sourceObj = { titre: 'Quiz importé', questions: raw };
  } else if (raw && typeof raw === 'object') {
    sourceObj = raw as Record<string, unknown>;
  } else {
    return { erreurs: ['Le contenu JSON doit être un objet quiz ou une liste de questions.'] };
  }

  const rawQuestions = Array.isArray(sourceObj.questions) ? sourceObj.questions : [];
  if (rawQuestions.length === 0) {
    return { erreurs: ['Le quiz doit contenir au moins une question dans le tableau « questions ».'] };
  }

  const questions: Question[] = [];
  const erreurs: string[] = [];

  rawQuestions.forEach((rq, idx) => {
    const res = validerQuestion(rq, idx);
    if (res.erreurs.length > 0) {
      erreurs.push(...res.erreurs);
    } else if (res.question) {
      questions.push(res.question);
    }
  });

  if (erreurs.length > 0) {
    return { erreurs };
  }

  const mediasRaw = sourceObj.medias;
  const medias: Record<string, string> = {};
  if (mediasRaw && typeof mediasRaw === 'object') {
    for (const [k, v] of Object.entries(mediasRaw)) {
      if (typeof v === 'string' && v.startsWith('data:')) {
        medias[k] = v;
      }
    }
  }

  const quiz: QuizDocument = {
    format: 'le-quiz-du-prof-v1',
    id: asString(sourceObj.id) || creerId('quiz'),
    titre: asString(sourceObj.titre, 'Quiz sans titre') || 'Quiz sans titre',
    description: asString(sourceObj.description) || undefined,
    niveau: asString(sourceObj.niveau) || undefined,
    creeLe: asString(sourceObj.creeLe) || now,
    modifieLe: now,
    questions,
    medias: Object.keys(medias).length > 0 ? medias : undefined,
  };

  return { quiz, erreurs: [] };
}
