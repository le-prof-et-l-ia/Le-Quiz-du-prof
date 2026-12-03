import { QuizDocument } from '../types';

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

// Carte schématique stylisée de la France (sans nom de ville) pour l'exercice Épingle sur image : Lyon ≈ (68%, 62%).
export const SVG_CARTE_FRANCE = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="560" viewBox="0 0 600 560">
  <defs>
    <linearGradient id="mer" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#dbeafe"/>
      <stop offset="100%" stop-color="#bfdbfe"/>
    </linearGradient>
    <linearGradient id="terre" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f7f4e9"/>
      <stop offset="100%" stop-color="#ece5d3"/>
    </linearGradient>
  </defs>
  <rect width="600" height="560" fill="url(#mer)"/>
  <path d="M295 45 L390 78 L475 142 L456 218 L470 282 L495 348 L480 418 L432 452 L352 462 L322 496 L186 485 L154 446 L166 364 L134 274 L68 214 L74 166 L158 148 L194 94 L250 76 Z"
        fill="url(#terre)" stroke="#334155" stroke-width="4" stroke-linejoin="round"/>
  <path d="M210 150 Q275 162 325 182 Q365 202 395 245" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"/>
  <path d="M168 258 Q250 250 322 252 Q365 282 372 340" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"/>
  <path d="M440 280 Q412 315 408 352 Q404 405 396 452" fill="none" stroke="#2563eb" stroke-width="5" stroke-linecap="round"/>
  <path d="M376 285 Q395 322 408 348" fill="none" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>
  <path d="M180 398 Q242 424 295 438" fill="none" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"/>
  <circle cx="305" cy="175" r="5" fill="#64748b"/>
  <circle cx="408" cy="348" r="5" fill="#64748b"/>
  <circle cx="448" cy="436" r="5" fill="#64748b"/>
  <circle cx="192" cy="388" r="5" fill="#64748b"/>
  <text x="28" y="42" font-family="Georgia,serif" font-size="18" fill="#1e3a8a" font-weight="bold">Carte de France — Fleuves et repères</text>
  <text x="330" y="168" font-family="Arial,sans-serif" font-size="13" fill="#1d4ed8">Seine</text>
  <text x="235" y="242" font-family="Arial,sans-serif" font-size="13" fill="#1d4ed8">Loire</text>
  <text x="422" y="400" font-family="Arial,sans-serif" font-size="13" fill="#1d4ed8">Rhône</text>
  <text x="342" y="310" font-family="Arial,sans-serif" font-size="13" fill="#2563eb">Saône</text>
</svg>
`);

// Illustration colorée pour Révélation progressive d'image (la Tour Eiffel au crépuscule).
export const SVG_TOUR_EIFFEL = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
  <defs>
    <linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="65%" stop-color="#be123c"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <rect width="600" height="400" fill="url(#ciel)"/>
  <circle cx="470" cy="95" r="34" fill="#fde68a" opacity="0.9"/>
  <rect x="0" y="335" width="600" height="65" fill="#0f292e"/>
  <path d="M294 34 L306 34 L312 120 L330 220 L388 335 L348 335 L322 280 Q300 260 278 280 L252 335 L212 335 L270 220 L288 120 Z" fill="#111827" stroke="#fbbf24" stroke-width="3"/>
  <rect x="275" y="180" width="50" height="12" rx="3" fill="#fbbf24"/>
  <rect x="255" y="242" width="90" height="14" rx="3" fill="#fbbf24"/>
  <line x1="300" y1="16" x2="300" y2="38" stroke="#fef3c7" stroke-width="4"/>
</svg>
`);

export function creerQuizDemonstration(): QuizDocument {
  const now = new Date().toISOString();
  return {
    format: 'le-quiz-du-prof-v1',
    id: 'demo-16-formats',
    titre: 'Démonstration complète — Les 16 formats de questions',
    description: 'Un tour d’horizon ludique en langue et culture françaises illustrant chacun des 16 types de questions et les bonus de jeu.',
    niveau: 'B1–C1',
    creeLe: now,
    modifieLe: now,
    medias: {
      m_carte_france: SVG_CARTE_FRANCE,
      m_tour_eiffel: SVG_TOUR_EIFFEL,
    },
    questions: [
      {
        id: 'demo-q1',
        type: 'qcm_unique',
        titre: 'Que signifie l’expression « poser un lapin à quelqu’un » ?',
        choix: [
          'Lui offrir un animal surprise',
          'Ne pas venir à un rendez-vous sans prévenir',
          'Courir très vite pour le rattraper',
          'Raconter une histoire inventée',
        ],
        indexCorrect: 1,
        dureeSecondes: 20,
        multiplicateur: 'normal',
        explication: 'Au XIXe siècle, un « lapin » désignait un refus de paiement ou une promesse non tenue.',
      },
      {
        id: 'demo-q2',
        type: 'qcm_multiple',
        titre: 'Parmi ces verbes, lesquels se conjuguent avec l’auxiliaire « être » aux temps composés (sans complément d’objet direct) ?',
        choix: ['Partir', 'Manger', 'Devenir', 'Courir', 'Naître'],
        indicesCorrects: [0, 2, 4],
        baremePartiel: true,
        dureeSecondes: 25,
        multiplicateur: 'normal',
        explication: 'Partir, devenir et naître prennent l’auxiliaire « être ». Manger et courir prennent « avoir ».',
      },
      {
        id: 'demo-q3',
        type: 'vrai_faux',
        titre: 'Dans la phrase « Elles se sont téléphoné hier », le participe passé « téléphoné » s’accorde au féminin pluriel.',
        libelleVrai: 'Vrai (il s’accorde)',
        libelleFaux: 'Faux (il reste invariable)',
        correct: false,
        dureeSecondes: 18,
        multiplicateur: 'normal',
        explication: 'On téléphone « à » quelqu’un : le pronom « se » est COI, donc le participe passé reste invariable.',
      },
      {
        id: 'demo-q4',
        type: 'ordre',
        titre: 'Remettez ces étapes d’une recette de crêpes dans l’ordre logique.',
        elementsDansOrdre: [
          'Verser la farine dans un saladier',
          'Ajouter les œufs et le lait petit à petit',
          'Laisser reposer la pâte une heure',
          'Faire cuire dans une poêle bien chaude',
        ],
        baremePartiel: true,
        dureeSecondes: 30,
        multiplicateur: 'normal',
      },
      {
        id: 'demo-q5',
        type: 'paires',
        titre: 'Associez chaque registre familier à son équivalent courant.',
        paires: [
          { gauche: 'Un bouquin', droite: 'Un livre' },
          { gauche: 'Bosser', droite: 'Travailler' },
          { gauche: 'Une bagnole', droite: 'Une voiture' },
          { gauche: 'Avoir la flemme', droite: 'Manquer d’envie' },
        ],
        dureeSecondes: 30,
        multiplicateur: 'double',
        explication: 'Ces quatre termes appartiennent au registre familier courant à l’oral.',
      },
      {
        id: 'demo-q6',
        type: 'categories',
        titre: 'Classez chaque nom selon son genre grammatical.',
        categories: ['Masculin (un)', 'Féminin (une)'],
        elements: [
          { texte: 'Problème', categorieIndex: 0 },
          { texte: 'Solution', categorieIndex: 1 },
          { texte: 'Système', categorieIndex: 0 },
          { texte: 'Énigme', categorieIndex: 1 },
          { texte: 'Incendie', categorieIndex: 0 },
          { texte: 'Horloge', categorieIndex: 1 },
        ],
        dureeSecondes: 30,
        multiplicateur: 'normal',
        explication: 'Attention aux pièges classiques : on dit « un incendie » et « un problème », mais « une énigme ».',
      },
      {
        id: 'demo-q7',
        type: 'texte_court',
        titre: 'Complétez ce proverbe : « Petit à petit, l’oiseau fait son ___ ».',
        reponsesAcceptees: ['nid'],
        ignorerAccents: true,
        ignorerCasse: true,
        toleranceFauteFrappe: false,
        dureeSecondes: 20,
        multiplicateur: 'normal',
        explication: 'L’oiseau construit son nid brin par brin : la persévérance finit par payer.',
      },
      {
        id: 'demo-q8',
        type: 'phrase_trous',
        titre: 'Choisissez les bonnes prépositions pour compléter la phrase.',
        texteAvecTrous: 'Elle habite {1} Lyon, mais elle rêve de partir {2} Japon l’année prochaine.',
        modeTrous: 'menu',
        trous: [
          { reponse: 'à', distracteurs: ['en', 'au'] },
          { reponse: 'au', distracteurs: ['en', 'à'] },
        ],
        dureeSecondes: 25,
        multiplicateur: 'normal',
        explication: 'Devant une ville : « à » (à Lyon). Devant un pays masculin commençant par une consonne : « au » (au Japon).',
      },
      {
        id: 'demo-q9',
        type: 'lettres_melangees',
        titre: 'Recomposez le nom de ce lieu typique où l’on emprunte des livres.',
        cible: 'BIBLIOTHEQUE',
        decoupage: ['BI', 'BLIO', 'THÈ', 'QUE'],
        indice: 'On y vient étudier au calme.',
        dureeSecondes: 25,
        multiplicateur: 'normal',
      },
      {
        id: 'demo-q10',
        type: 'chasse_faute',
        titre: 'Touchez le segment de la phrase qui comporte une erreur.',
        segments: ['Bien qu’il', 'faisait froid,', 'nous avons', 'décidé de', 'marcher jusqu’au', 'vieux port.'],
        indexFaute: 1,
        correction: 'fasse froid',
        dureeSecondes: 25,
        multiplicateur: 'pari',
        themePari: 'Subjonctif après « bien que »',
        explication: 'La locution conjonctive « bien que » demande toujours le subjonctif : « bien qu’il fasse froid ».',
      },
      {
        id: 'demo-q11',
        type: 'epingle_image',
        titre: 'Placez votre épingle sur Lyon (au confluent du Rhône et de la Saône).',
        imageCible: 'media:m_carte_france',
        zone: { forme: 'cercle', x: 68, y: 62, rayon: 11 },
        dureeSecondes: 25,
        multiplicateur: 'normal',
        explication: 'Lyon se situe précisément au confluent de la Saône et du Rhône.',
      },
      {
        id: 'demo-q12',
        type: 'curseur',
        titre: 'En quelle année a été inaugurée l’Académie française par Richelieu ?',
        min: 1500,
        max: 1900,
        pas: 5,
        valeurExacte: 1635,
        margeTolerance: 45,
        unite: '',
        dureeSecondes: 20,
        multiplicateur: 'normal',
        explication: 'L’Académie française a été officiellement fondée en 1635 sous Louis XIII.',
      },
      {
        id: 'demo-q13',
        type: 'revelation_progressive',
        titre: 'Reconnaissez ce monument célèbre avant que toute l’image ne soit dévoilée.',
        modeRevelation: 'image',
        imageIllustration: 'media:m_tour_eiffel',
        modeReponse: 'qcm',
        choix: ['Le beffroi de Lille', 'La tour Eiffel', 'La cathédrale de Strasbourg', 'Le phare de Cordouan'],
        indexCorrect: 1,
        dureeSecondes: 24,
        multiplicateur: 'normal',
      },
      {
        id: 'demo-q14',
        type: 'audio_ecoute',
        titre: 'Écoutez le message puis indiquez ce que demande la personne.',
        tts: {
          texte: 'Excusez-moi, est-ce que ce train s’arrête bien à Dijon avant d’aller à Lyon ?',
          langue: 'fr-FR',
          vitesse: 0.95,
        },
        verrouillerPendantEcouteSecondes: 4,
        modeReponse: 'qcm',
        choix: [
          'Elle demande le prix d’un billet',
          'Elle vérifie les arrêts du train',
          'Elle cherche la sortie de la gare',
          'Elle veut annuler sa réservation',
        ],
        indexCorrect: 1,
        dureeSecondes: 25,
        multiplicateur: 'normal',
      },
      {
        id: 'demo-q15',
        type: 'sondage',
        titre: 'Pour mémoriser le vocabulaire d’une langue étrangère, qu’est-ce qui vous aide le plus ?',
        choix: [
          'Lire des articles ou des romans',
          'Regarder des vidéos et séries',
          'Réviser avec des cartes mémoires',
          'Parler directement en classe',
        ],
        afficherResultatsTempsReel: true,
        dureeSecondes: 20,
        multiplicateur: 'normal',
      },
      {
        id: 'demo-q16',
        type: 'nuage_mots',
        titre: 'En 1 ou 2 mots, quel est votre mot français préféré ?',
        maxMotsParJoueur: 2,
        dureeSecondes: 25,
        multiplicateur: 'normal',
      },
    ],
  };
}
