export type QuestionType =
  | 'qcm_unique'
  | 'qcm_multiple'
  | 'vrai_faux'
  | 'ordre'
  | 'paires'
  | 'categories'
  | 'texte_court'
  | 'phrase_trous'
  | 'lettres_melangees'
  | 'chasse_faute'
  | 'epingle_image'
  | 'curseur'
  | 'revelation_progressive'
  | 'audio_ecoute'
  | 'sondage'
  | 'nuage_mots';

export type QuestionMultiplier = 'normal' | 'double' | 'pari';

export type QuestionFamilyId =
  | 'classiques'
  | 'manipulation'
  | 'saisie'
  | 'visuel_sonore'
  | 'respiration';

export interface QuestionBase {
  id: string;
  type: QuestionType;
  titre: string;
  explication?: string;
  dureeSecondes: number;
  multiplicateur: QuestionMultiplier;
  themePari?: string;
  imageIllustration?: string;
}

export interface QuestionQcmUnique extends QuestionBase {
  type: 'qcm_unique';
  choix: string[];
  indexCorrect: number;
  masquerChoixSurTelephone?: boolean;
}

export interface QuestionQcmMultiple extends QuestionBase {
  type: 'qcm_multiple';
  choix: string[];
  indicesCorrects: number[];
  baremePartiel: boolean;
}

export interface QuestionVraiFaux extends QuestionBase {
  type: 'vrai_faux';
  libelleVrai: string;
  libelleFaux: string;
  correct: boolean;
}

export interface QuestionOrdre extends QuestionBase {
  type: 'ordre';
  elementsDansOrdre: string[];
  baremePartiel: boolean;
}

export interface QuestionPaires extends QuestionBase {
  type: 'paires';
  paires: Array<{ gauche: string; droite: string }>;
}

export interface QuestionCategories extends QuestionBase {
  type: 'categories';
  categories: string[];
  elements: Array<{ texte: string; categorieIndex: number }>;
}

export interface QuestionTexteCourt extends QuestionBase {
  type: 'texte_court';
  reponsesAcceptees: string[];
  ignorerAccents: boolean;
  ignorerCasse: boolean;
  toleranceFauteFrappe: boolean;
}

export interface QuestionPhraseTrous extends QuestionBase {
  type: 'phrase_trous';
  texteAvecTrous: string;
  modeTrous: 'menu' | 'etiquettes';
  trous: Array<{ reponse: string; distracteurs: string[] }>;
  intrusGlobaux?: string[];
}

export interface QuestionLettresMelangees extends QuestionBase {
  type: 'lettres_melangees';
  cible: string;
  decoupage?: string[];
  indice?: string;
}

export interface QuestionChasseFaute extends QuestionBase {
  type: 'chasse_faute';
  segments: string[];
  indexFaute: number;
  correction?: string;
}

export interface ImageZone {
  forme: 'cercle' | 'rectangle';
  x: number;
  y: number;
  rayon?: number;
  largeur?: number;
  hauteur?: number;
}

export interface QuestionEpingleImage extends QuestionBase {
  type: 'epingle_image';
  imageCible: string;
  zone: ImageZone;
}

export interface QuestionCurseur extends QuestionBase {
  type: 'curseur';
  min: number;
  max: number;
  pas: number;
  valeurExacte: number;
  margeTolerance: number;
  unite?: string;
}

export interface QuestionRevelationProgressive extends QuestionBase {
  type: 'revelation_progressive';
  modeRevelation: 'image' | 'indices';
  indices?: [string, string, string];
  modeReponse: 'qcm' | 'texte';
  choix?: string[];
  indexCorrect?: number;
  reponsesAcceptees?: string[];
  ignorerAccents?: boolean;
}

export interface QuestionAudioEcoute extends QuestionBase {
  type: 'audio_ecoute';
  audioSource?: string;
  tts?: { texte: string; langue: string; vitesse?: number };
  verrouillerPendantEcouteSecondes: number;
  modeReponse: 'qcm' | 'texte';
  choix?: string[];
  indexCorrect?: number;
  reponsesAcceptees?: string[];
}

export interface QuestionSondage extends QuestionBase {
  type: 'sondage';
  choix: string[];
  afficherResultatsTempsReel?: boolean;
}

export interface QuestionNuageMots extends QuestionBase {
  type: 'nuage_mots';
  maxMotsParJoueur: number;
}

export type Question =
  | QuestionQcmUnique
  | QuestionQcmMultiple
  | QuestionVraiFaux
  | QuestionOrdre
  | QuestionPaires
  | QuestionCategories
  | QuestionTexteCourt
  | QuestionPhraseTrous
  | QuestionLettresMelangees
  | QuestionChasseFaute
  | QuestionEpingleImage
  | QuestionCurseur
  | QuestionRevelationProgressive
  | QuestionAudioEcoute
  | QuestionSondage
  | QuestionNuageMots;

export interface QuizDocument {
  format: 'le-quiz-du-prof-v1';
  id: string;
  titre: string;
  description?: string;
  niveau?: string;
  creeLe: string;
  modifieLe: string;
  questions: Question[];
  medias?: Record<string, string>;
}

export interface RoomSettings {
  modeEquipes: boolean;
  nombreEquipes: number;
  nomsEquipes: string[];
  activerBonusSerie: boolean;
}

export interface QuestionTypeMeta {
  type: QuestionType;
  label: string;
  famille: QuestionFamilyId;
  description: string;
  aDesPoints: boolean;
}

export const FAMILLES_QUESTIONS: Array<{ id: QuestionFamilyId; label: string; couleur: string }> = [
  { id: 'classiques', label: 'Classiques de rapidité', couleur: 'bg-blue-100 text-blue-900 border-blue-200' },
  { id: 'manipulation', label: 'Manipulation et association', couleur: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  { id: 'saisie', label: 'Saisie et texte à trous', couleur: 'bg-amber-100 text-amber-900 border-amber-200' },
  { id: 'visuel_sonore', label: 'Visuel, chiffré et sonore', couleur: 'bg-purple-100 text-purple-900 border-purple-200' },
  { id: 'respiration', label: 'Respiration sans points', couleur: 'bg-rose-100 text-rose-900 border-rose-200' },
];

export const META_TYPES_QUESTIONS: QuestionTypeMeta[] = [
  {
    type: 'qcm_unique',
    label: 'QCM à réponse unique',
    famille: 'classiques',
    description: 'De 2 à 6 choix avec couleurs et formes géométriques.',
    aDesPoints: true,
  },
  {
    type: 'qcm_multiple',
    label: 'QCM à réponses multiples',
    famille: 'classiques',
    description: 'Plusieurs bonnes cases à cocher avant de valider.',
    aDesPoints: true,
  },
  {
    type: 'vrai_faux',
    label: 'Duel binaire',
    famille: 'classiques',
    description: 'Deux grands boutons personnalisables (Vrai/Faux, Masculin/Féminin…).',
    aDesPoints: true,
  },
  {
    type: 'ordre',
    label: 'Remise dans l’ordre',
    famille: 'manipulation',
    description: 'Reconstituer une phrase, une chronologie ou une gradation.',
    aDesPoints: true,
  },
  {
    type: 'paires',
    label: 'Association de paires',
    famille: 'manipulation',
    description: 'Relier 3 à 5 paires (expression ↔ sens, mot ↔ synonyme…).',
    aDesPoints: true,
  },
  {
    type: 'categories',
    label: 'Tri par catégories',
    famille: 'manipulation',
    description: 'Classer chaque étiquette dans 2 ou 3 colonnes.',
    aDesPoints: true,
  },
  {
    type: 'texte_court',
    label: 'Réponse courte au clavier',
    famille: 'saisie',
    description: 'Saisie libre avec tolérance paramétrable sur accents et fautes.',
    aDesPoints: true,
  },
  {
    type: 'phrase_trous',
    label: 'Phrase à trous',
    famille: 'saisie',
    description: 'Compléter 1 à 3 blancs par menu déroulant ou banque d’étiquettes.',
    aDesPoints: true,
  },
  {
    type: 'lettres_melangees',
    label: 'Lettres ou syllabes mélangées',
    famille: 'saisie',
    description: 'Recomposer un mot ou une expression sans aide du clavier.',
    aDesPoints: true,
  },
  {
    type: 'chasse_faute',
    label: 'Chasse à la faute',
    famille: 'saisie',
    description: 'Toucher le segment de la phrase qui contient l’erreur.',
    aDesPoints: true,
  },
  {
    type: 'epingle_image',
    label: 'Épingle sur image',
    famille: 'visuel_sonore',
    description: 'Poser une épingle sur une carte, un schéma ou une scène.',
    aDesPoints: true,
  },
  {
    type: 'curseur',
    label: 'Curseur d’estimation',
    famille: 'visuel_sonore',
    description: 'Estimer une valeur chiffrée avec points dégressifs selon l’écart.',
    aDesPoints: true,
  },
  {
    type: 'revelation_progressive',
    label: 'Révélation progressive',
    famille: 'visuel_sonore',
    description: 'Image dévoilée case par case ou 3 indices successifs.',
    aDesPoints: true,
  },
  {
    type: 'audio_ecoute',
    label: 'Question sur écoute audio',
    famille: 'visuel_sonore',
    description: 'Extrait MP3 ou synthèse vocale avec verrouillage optionnel.',
    aDesPoints: true,
  },
  {
    type: 'sondage',
    label: 'Sondage en direct',
    famille: 'respiration',
    description: 'Vote d’opinion sans points pour lancer un débat.',
    aDesPoints: false,
  },
  {
    type: 'nuage_mots',
    label: 'Nuage de mots',
    famille: 'respiration',
    description: 'Collecte instantanée de mots avec modération en un clic.',
    aDesPoints: false,
  },
];

export const COULEURS_EQUIPES = [
  { nom: 'Équipe Corail', bg: '#e04838', badge: 'bg-red-600 text-white' },
  { nom: 'Équipe Saphir', bg: '#2563eb', badge: 'bg-blue-600 text-white' },
  { nom: 'Équipe Émeraude', bg: '#15803d', badge: 'bg-emerald-700 text-white' },
  { nom: 'Équipe Ambre', bg: '#d97706', badge: 'bg-amber-600 text-white' },
  { nom: 'Équipe Prune', bg: '#7c3aed', badge: 'bg-violet-600 text-white' },
  { nom: 'Équipe Turquoise', bg: '#0d9488', badge: 'bg-teal-600 text-white' },
  { nom: 'Équipe Indigo', bg: '#4338ca', badge: 'bg-indigo-700 text-white' },
  { nom: 'Équipe Framboise', bg: '#be185d', badge: 'bg-pink-700 text-white' },
];

export interface PublicPlayer {
  id: string;
  name: string;
  teamIndex: number | null;
  score: number;
  streak: number;
  connected: boolean;
}

export interface PublicQuestionPayload {
  id: string;
  type: QuestionType;
  titre: string;
  dureeSecondes: number;
  multiplicateur: QuestionMultiplier;
  themePari?: string;
  imageIllustration?: string;
  choix?: string[];
  masquerChoixSurTelephone?: boolean;
  libelleVrai?: string;
  libelleFaux?: string;
  elementsMelanges?: string[];
  colonneGauche?: string[];
  colonneDroiteMelangee?: string[];
  categories?: string[];
  elementsAClasser?: string[];
  texteAvecTrous?: string;
  modeTrous?: 'menu' | 'etiquettes';
  optionsParTrou?: string[][];
  etiquettesMelangees?: string[];
  jetonsMelanges?: string[];
  indice?: string;
  segments?: string[];
  imageCible?: string;
  min?: number;
  max?: number;
  pas?: number;
  unite?: string;
  modeRevelation?: 'image' | 'indices';
  modeReponse?: 'qcm' | 'texte';
  verrouillerPendantEcouteSecondes?: number;
  maxMotsParJoueur?: number;
}

export interface RoundResultsPayload {
  questionId: string;
  typeQuestion: QuestionType;
  explication?: string;
  answeredCount: number;
  playersCount: number;
  aDesPoints: boolean;
  solution: Record<string, unknown>;
  agregats: {
    distribution?: number[];
    vraiFauxCounts?: { vrai: number; faux: number };
    epinglePoints?: Array<{ x: number; y: number; ok: boolean }>;
    curseurValeurs?: number[];
    curseurMoyenne?: number | null;
    curseurMediane?: number | null;
    reponsesTexteFrequentes?: Array<{ texte: string; count: number; ok: boolean }>;
    nuageMots?: Array<{ mot: string; count: number }>;
    tauxReussitePct?: number;
  };
  leaderboard: Array<{
    id: string;
    name: string;
    teamIndex: number | null;
    score: number;
    streak: number;
    delta: number;
  }>;
  teamLeaderboard: Array<{
    teamIndex: number;
    name: string;
    scoreMoyen: number;
    scoreTotal: number;
    membersCount: number;
  }>;
}

export interface FinalSummaryPayload {
  leaderboard: Array<{
    id: string;
    name: string;
    teamIndex: number | null;
    score: number;
    bestStreak: number;
    avgLatencyMs: number | null;
    rankGain: number;
  }>;
  teamLeaderboard: Array<{
    teamIndex: number;
    name: string;
    scoreMoyen: number;
    scoreTotal: number;
    membersCount: number;
  }>;
  mentions: {
    reflexeEclair: { name: string; avgLatencyMs: number } | null;
    serieImperiale: { name: string; bestStreak: number } | null;
    plusBelleRemontee: { name: string; gain: number } | null;
  };
}
