import { META_TYPES_QUESTIONS, QuestionType } from '../types';

export function construirePromptIa(options: {
  sujet: string;
  niveau: string;
  nombreQuestions: number;
  typesSelectionnes: QuestionType[];
}): string {
  const types = options.typesSelectionnes.length > 0 ? options.typesSelectionnes : (['qcm_unique', 'vrai_faux'] as QuestionType[]);

  const descriptionsTypes: Record<QuestionType, string> = {
    qcm_unique:
      `{"type":"qcm_unique","titre":"...","choix":["A","B","C","D"],"indexCorrect":0,"dureeSecondes":20,"multiplicateur":"normal","explication":"..."}`,
    qcm_multiple:
      `{"type":"qcm_multiple","titre":"...","choix":["A","B","C","D"],"indicesCorrects":[0,2],"baremePartiel":true,"dureeSecondes":25,"multiplicateur":"normal"}`,
    vrai_faux:
      `{"type":"vrai_faux","titre":"...","libelleVrai":"Vrai","libelleFaux":"Faux","correct":true,"dureeSecondes":18,"multiplicateur":"normal"}`,
    ordre:
      `{"type":"ordre","titre":"...","elementsDansOrdre":["Étape 1","Étape 2","Étape 3","Étape 4"],"baremePartiel":true,"dureeSecondes":30,"multiplicateur":"normal"}`,
    paires:
      `{"type":"paires","titre":"...","paires":[{"gauche":"...","droite":"..."},{"gauche":"...","droite":"..."},{"gauche":"...","droite":"..."}],"dureeSecondes":30,"multiplicateur":"normal"}`,
    categories:
      `{"type":"categories","titre":"...","categories":["Cat 1","Cat 2"],"elements":[{"texte":"Mot 1","categorieIndex":0},{"texte":"Mot 2","categorieIndex":1},{"texte":"Mot 3","categorieIndex":0},{"texte":"Mot 4","categorieIndex":1}],"dureeSecondes":30,"multiplicateur":"normal"}`,
    texte_court:
      `{"type":"texte_court","titre":"...","reponsesAcceptees":["réponse 1","réponse 2"],"ignorerAccents":true,"ignorerCasse":true,"toleranceFauteFrappe":false,"dureeSecondes":20,"multiplicateur":"normal"}`,
    phrase_trous:
      `{"type":"phrase_trous","titre":"Complétez la phrase","texteAvecTrous":"Il part {1} France {2} train.","modeTrous":"menu","trous":[{"reponse":"en","distracteurs":["au","à"]},{"reponse":"en","distracteurs":["par","avec"]}],"dureeSecondes":25,"multiplicateur":"normal"}`,
    lettres_melangees:
      `{"type":"lettres_melangees","titre":"...","cible":"EXPRESSION","decoupage":["EX","PRES","SION"],"indice":"...","dureeSecondes":25,"multiplicateur":"normal"}`,
    chasse_faute:
      `{"type":"chasse_faute","titre":"Touchez le segment fautif","segments":["Hier,","il a","aller","au marché."],"indexFaute":2,"correction":"est allé","dureeSecondes":25,"multiplicateur":"normal"}`,
    epingle_image:
      `{"type":"epingle_image","titre":"...","imageCible":"URL_OU_VIDE_A_COMPLETER","zone":{"forme":"cercle","x":50,"y":50,"rayon":12},"dureeSecondes":25,"multiplicateur":"normal"}`,
    curseur:
      `{"type":"curseur","titre":"...","min":1900,"max":2030,"pas":1,"valeurExacte":1958,"margeTolerance":10,"unite":"","dureeSecondes":20,"multiplicateur":"normal"}`,
    revelation_progressive:
      `{"type":"revelation_progressive","titre":"Qui ou qu’est-ce ?","modeRevelation":"indices","indices":["Indice 1 difficile","Indice 2 moyen","Indice 3 facile"],"modeReponse":"qcm","choix":["A","B","C","D"],"indexCorrect":0,"dureeSecondes":30,"multiplicateur":"normal"}`,
    audio_ecoute:
      `{"type":"audio_ecoute","titre":"Écoutez puis répondez","tts":{"texte":"Phrase orale en français","langue":"fr-FR","vitesse":1},"verrouillerPendantEcouteSecondes":4,"modeReponse":"qcm","choix":["A","B","C","D"],"indexCorrect":0,"dureeSecondes":25,"multiplicateur":"normal"}`,
    sondage:
      `{"type":"sondage","titre":"...","choix":["Option 1","Option 2","Option 3"],"afficherResultatsTempsReel":true,"dureeSecondes":20,"multiplicateur":"normal"}`,
    nuage_mots:
      `{"type":"nuage_mots","titre":"...","maxMotsParJoueur":2,"dureeSecondes":25,"multiplicateur":"normal"}`,
  };

  const labels = types
    .map((t) => META_TYPES_QUESTIONS.find((m) => m.type === t)?.label || t)
    .join(', ');

  return [
    `Tu es un enseignant expert qui conçoit un quiz ludique en direct pour la classe (« Le Quiz du prof »).`,
    `Sujet : ${options.sujet || 'Culture et langue françaises'}.`,
    `Niveau visé : ${options.niveau || 'B1–B2'}.`,
    `Nombre de questions : ${options.nombreQuestions}.`,
    `Types de questions autorisés (varie-les) : ${labels}.`,
    ``,
    `Règles impératives :`,
    `1. Réponds UNIQUEMENT par un objet JSON valide, sans texte ni commentaire autour.`,
    `2. Respecte la typographie française (apostrophe ’ et espace insécable avant : ; ? !).`,
    `3. Utilise "multiplicateur": "double" ou "pari" (avec "themePari") sur 1 ou 2 questions maximum.`,
    ``,
    `Structure attendue :`,
    `{`,
    `  "format": "le-quiz-du-prof-v1",`,
    `  "titre": "Titre court du quiz",`,
    `  "niveau": "${options.niveau || 'B1–B2'}",`,
    `  "questions": [ ... ]`,
    `}`,
    ``,
    `Modèles exacts des types demandés :`,
    ...types.map((t) => `- ${t} : ${descriptionsTypes[t]}`),
  ].join('\n');
}
