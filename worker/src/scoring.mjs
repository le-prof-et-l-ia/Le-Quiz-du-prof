// Moteur pur de préparation des questions (sans fuite de réponse) et de notation pour les 16 formats.

export function normaliserTexte(valeur, options = {}) {
  let res = String(valeur ?? '').trim().replace(/\s+/g, ' ');
  res = res.replace(/[’‘`]/g, "'").replace(/^[.,;:!?«»"()]+|[.,;:!?«»"()]+$/g, '').trim();
  if (options.ignorerCasse !== false) {
    res = res.toLowerCase();
  }
  if (options.ignorerAccents) {
    res = res.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  return res;
}

export function distanceLevenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) dp[j] = j;
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function melangerDeterministe(liste, seed = 1) {
  const copie = [...liste];
  const rand = mulberry32(seed);
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

export function aDesPoints(question) {
  return question.type !== 'sondage' && question.type !== 'nuage_mots';
}

export function preparerQuestionPublique(question, seed = Date.now(), medias = {}) {
  const resoudre = (ref) => {
    if (!ref) return undefined;
    if (typeof ref === 'string' && ref.startsWith('media:')) {
      return medias[ref.slice('media:'.length)];
    }
    return ref;
  };

  const base = {
    id: question.id,
    type: question.type,
    titre: question.titre,
    dureeSecondes: question.dureeSecondes || 20,
    multiplicateur: question.multiplicateur || 'normal',
    themePari: question.themePari,
    imageIllustration: resoudre(question.imageIllustration),
  };

  switch (question.type) {
    case 'qcm_unique':
      return {
        ...base,
        choix: question.choix,
        masquerChoixSurTelephone: Boolean(question.masquerChoixSurTelephone),
      };
    case 'qcm_multiple':
      return { ...base, choix: question.choix };
    case 'vrai_faux':
      return {
        ...base,
        libelleVrai: question.libelleVrai || 'Vrai',
        libelleFaux: question.libelleFaux || 'Faux',
      };
    case 'ordre':
      return {
        ...base,
        elementsMelanges: melangerDeterministe(question.elementsDansOrdre, seed + 11),
      };
    case 'paires':
      return {
        ...base,
        colonneGauche: question.paires.map((p) => p.gauche),
        colonneDroiteMelangee: melangerDeterministe(
          question.paires.map((p) => p.droite),
          seed + 23
        ),
      };
    case 'categories':
      return {
        ...base,
        categories: question.categories,
        elementsAClasser: melangerDeterministe(
          question.elements.map((e) => e.texte),
          seed + 37
        ),
      };
    case 'texte_court':
      return base;
    case 'phrase_trous': {
      const optionsParTrou = question.trous.map((t, idx) =>
        melangerDeterministe([t.reponse, ...(t.distracteurs || [])], seed + 53 + idx * 7)
      );
      const toutesEtiquettes = [
        ...question.trous.map((t) => t.reponse),
        ...question.trous.flatMap((t) => t.distracteurs || []),
        ...(question.intrusGlobaux || []),
      ];
      const uniques = Array.from(new Set(toutesEtiquettes));
      return {
        ...base,
        texteAvecTrous: question.texteAvecTrous,
        modeTrous: question.modeTrous || 'menu',
        optionsParTrou,
        etiquettesMelangees: melangerDeterministe(uniques, seed + 61),
      };
    }
    case 'lettres_melangees': {
      const jetons =
        Array.isArray(question.decoupage) && question.decoupage.length >= 2
          ? question.decoupage
          : Array.from(question.cible.replace(/\s+/g, ''));
      return {
        ...base,
        jetonsMelanges: melangerDeterministe(jetons, seed + 71),
        indice: question.indice,
      };
    }
    case 'chasse_faute':
      return {
        ...base,
        segments: question.segments,
      };
    case 'epingle_image':
      return {
        ...base,
        imageCible: resoudre(question.imageCible) || resoudre(question.imageIllustration) || '',
      };
    case 'curseur':
      return {
        ...base,
        min: question.min,
        max: question.max,
        pas: question.pas || 1,
        unite: question.unite || '',
      };
    case 'revelation_progressive':
      return {
        ...base,
        modeRevelation: question.modeRevelation || 'indices',
        modeReponse: question.modeReponse || 'qcm',
        choix: question.modeReponse === 'qcm' ? question.choix : undefined,
      };
    case 'audio_ecoute':
      return {
        ...base,
        verrouillerPendantEcouteSecondes: question.verrouillerPendantEcouteSecondes || 0,
        modeReponse: question.modeReponse || 'qcm',
        choix: question.modeReponse === 'qcm' ? question.choix : undefined,
      };
    case 'sondage':
      return { ...base, choix: question.choix };
    case 'nuage_mots':
      return { ...base, maxMotsParJoueur: question.maxMotsParJoueur || 2 };
    default:
      return base;
  }
}

export function extraireSolutionPublique(question) {
  switch (question.type) {
    case 'qcm_unique':
      return { indexCorrect: question.indexCorrect, texteCorrect: question.choix[question.indexCorrect] };
    case 'qcm_multiple':
      return {
        indicesCorrects: question.indicesCorrects,
        textesCorrects: question.indicesCorrects.map((i) => question.choix[i]),
      };
    case 'vrai_faux':
      return {
        correct: question.correct,
        texteCorrect: question.correct ? question.libelleVrai : question.libelleFaux,
      };
    case 'ordre':
      return { elementsDansOrdre: question.elementsDansOrdre };
    case 'paires':
      return { paires: question.paires };
    case 'categories':
      return { categories: question.categories, elements: question.elements };
    case 'texte_court':
      return { reponsesAcceptees: question.reponsesAcceptees };
    case 'phrase_trous':
      return {
        texteAvecTrous: question.texteAvecTrous,
        reponses: question.trous.map((t) => t.reponse),
      };
    case 'lettres_melangees':
      return { cible: question.cible };
    case 'chasse_faute':
      return {
        indexFaute: question.indexFaute,
        segmentFautif: question.segments[question.indexFaute],
        correction: question.correction,
      };
    case 'epingle_image':
      return { zone: question.zone };
    case 'curseur':
      return {
        valeurExacte: question.valeurExacte,
        margeTolerance: question.margeTolerance,
        unite: question.unite || '',
      };
    case 'revelation_progressive':
      return {
        modeRevelation: question.modeRevelation,
        indices: question.indices,
        modeReponse: question.modeReponse,
        indexCorrect: question.indexCorrect,
        texteCorrect:
          question.modeReponse === 'qcm' && question.choix
            ? question.choix[question.indexCorrect ?? 0]
            : question.reponsesAcceptees?.[0],
        reponsesAcceptees: question.reponsesAcceptees,
      };
    case 'audio_ecoute':
      return {
        modeReponse: question.modeReponse,
        indexCorrect: question.indexCorrect,
        texteCorrect:
          question.modeReponse === 'qcm' && question.choix
            ? question.choix[question.indexCorrect ?? 0]
            : question.reponsesAcceptees?.[0],
        reponsesAcceptees: question.reponsesAcceptees,
        ttsTexte: question.tts?.texte,
      };
    case 'sondage':
      return { choix: question.choix };
    case 'nuage_mots':
      return {};
    default:
      return {};
  }
}

function verifierTexteAccepte(saisie, acceptees, { ignorerAccents = true, ignorerCasse = true, toleranceFauteFrappe = false } = {}) {
  const norm = normaliserTexte(saisie, { ignorerAccents, ignorerCasse });
  if (!norm) return false;
  for (const cibleRaw of acceptees || []) {
    const cible = normaliserTexte(cibleRaw, { ignorerAccents, ignorerCasse });
    if (!cible) continue;
    if (norm === cible) return true;
    if (toleranceFauteFrappe && cible.length >= 4 && distanceLevenshtein(norm, cible) <= 1) {
      return true;
    }
  }
  return false;
}

export function evaluerRatioReussite(question, payload) {
  if (!payload || typeof payload !== 'object') return 0;

  switch (question.type) {
    case 'qcm_unique':
      return Number(payload.index) === question.indexCorrect ? 1 : 0;

    case 'qcm_multiple': {
      const choisis = Array.isArray(payload.indices)
        ? Array.from(new Set(payload.indices.map((n) => Math.trunc(Number(n)))))
        : [];
      const attendus = new Set(question.indicesCorrects);
      if (!question.baremePartiel) {
        if (choisis.length !== attendus.size) return 0;
        return choisis.every((i) => attendus.has(i)) ? 1 : 0;
      }
      let bonnes = 0;
      let mauvaises = 0;
      for (const idx of choisis) {
        if (attendus.has(idx)) bonnes += 1;
        else mauvaises += 1;
      }
      return Math.max(0, (bonnes - mauvaises * 0.5) / attendus.size);
    }

    case 'vrai_faux':
      return Boolean(payload.valeur) === Boolean(question.correct) ? 1 : 0;

    case 'ordre': {
      const propose = Array.isArray(payload.ordre) ? payload.ordre.map(String) : [];
      const attendu = question.elementsDansOrdre;
      if (propose.length !== attendu.length) return 0;
      let exact = 0;
      for (let i = 0; i < attendu.length; i += 1) {
        if (propose[i] === attendu[i]) exact += 1;
      }
      if (!question.baremePartiel) {
        return exact === attendu.length ? 1 : 0;
      }
      return exact / attendu.length;
    }

    case 'paires': {
      const assoc = Array.isArray(payload.droites) ? payload.droites.map(String) : [];
      if (assoc.length !== question.paires.length) return 0;
      let ok = 0;
      for (let i = 0; i < question.paires.length; i += 1) {
        if (assoc[i] === question.paires[i].droite) ok += 1;
      }
      return ok / question.paires.length;
    }

    case 'categories': {
      const affectations = payload.affectations && typeof payload.affectations === 'object' ? payload.affectations : {};
      let ok = 0;
      for (const el of question.elements) {
        if (Number(affectations[el.texte]) === el.categorieIndex) {
          ok += 1;
        }
      }
      return question.elements.length > 0 ? ok / question.elements.length : 0;
    }

    case 'texte_court':
      return verifierTexteAccepte(payload.texte, question.reponsesAcceptees, {
        ignorerAccents: question.ignorerAccents,
        ignorerCasse: question.ignorerCasse,
        toleranceFauteFrappe: question.toleranceFauteFrappe,
      })
        ? 1
        : 0;

    case 'phrase_trous': {
      const reponses = Array.isArray(payload.reponses) ? payload.reponses.map(String) : [];
      if (reponses.length !== question.trous.length) return 0;
      let ok = 0;
      for (let i = 0; i < question.trous.length; i += 1) {
        if (normaliserTexte(reponses[i], { ignorerCasse: true }) === normaliserTexte(question.trous[i].reponse, { ignorerCasse: true })) {
          ok += 1;
        }
      }
      return ok / question.trous.length;
    }

    case 'lettres_melangees': {
      const proposition = Array.isArray(payload.jetons) ? payload.jetons.join('') : String(payload.texte ?? '');
      const cibleNorm = normaliserTexte(question.cible, { ignorerAccents: true, ignorerCasse: true }).replace(/[\s'-]/g, '');
      const propNorm = normaliserTexte(proposition, { ignorerAccents: true, ignorerCasse: true }).replace(/[\s'-]/g, '');
      return propNorm.length > 0 && propNorm === cibleNorm ? 1 : 0;
    }

    case 'chasse_faute':
      return Number(payload.indexSegment) === question.indexFaute ? 1 : 0;

    case 'epingle_image': {
      const px = Number(payload.x);
      const py = Number(payload.y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) return 0;
      const z = question.zone;
      if (z.forme === 'rectangle') {
        const halfW = (z.largeur || 20) / 2;
        const halfH = (z.hauteur || 20) / 2;
        const dx = Math.abs(px - z.x);
        const dy = Math.abs(py - z.y);
        return dx <= halfW && dy <= halfH ? 1 : 0;
      }
      const r = z.rayon || 12;
      const dist = Math.hypot(px - z.x, py - z.y);
      if (dist <= r) return 1;
      if (dist <= r * 1.45) return 0.5;
      return 0;
    }

    case 'curseur': {
      const val = Number(payload.valeur);
      if (!Number.isFinite(val)) return 0;
      const ecart = Math.abs(val - question.valeurExacte);
      if (ecart === 0) return 1;
      if (question.margeTolerance <= 0 || ecart > question.margeTolerance) return 0;
      return Math.max(0.2, 1 - ecart / question.margeTolerance);
    }

    case 'revelation_progressive':
    case 'audio_ecoute':
      if (question.modeReponse === 'texte') {
        return verifierTexteAccepte(payload.texte, question.reponsesAcceptees, {
          ignorerAccents: question.ignorerAccents !== false,
          ignorerCasse: true,
        })
          ? 1
          : 0;
      }
      return Number(payload.index) === question.indexCorrect ? 1 : 0;

    case 'sondage':
    case 'nuage_mots':
      return 1;

    default:
      return 0;
  }
}

export function bonusSeriePour(streak) {
  if (streak < 2) return 0;
  return Math.min(400, (streak - 1) * 100);
}

export function evaluerReponse(question, payload, contexte = {}) {
  const {
    elapsedMs = 0,
    streakActuelle = 0,
    activerBonusSerie = true,
    pari = 'prudent',
    clueStep = 0,
  } = contexte;

  if (!aDesPoints(question)) {
    return {
      ratio: 1,
      estExacte: true,
      pointsBase: 0,
      bonusSerie: 0,
      deltaPoints: 0,
      nouvelleSerie: streakActuelle,
    };
  }

  const ratio = evaluerRatioReussite(question, payload);
  const estExacte = ratio >= 0.999;
  const dureeMs = Math.max(5000, (question.dureeSecondes || 20) * 1000);
  const fractionTemps = Math.min(1, Math.max(0, elapsedMs / dureeMs));

  let plafond = 1000;
  if (question.type === 'revelation_progressive' && question.modeRevelation === 'indices') {
    const paliers = [1000, 700, 400];
    plafond = paliers[Math.min(2, Math.max(0, clueStep))];
  }

  const nouvelleSerie = estExacte ? streakActuelle + 1 : 0;
  const bonusSerie = activerBonusSerie && estExacte ? bonusSeriePour(nouvelleSerie) : 0;

  if (question.multiplicateur === 'pari') {
    if (pari === 'quitte_ou_double') {
      const delta = estExacte ? 1500 + bonusSerie : -500;
      return { ratio, estExacte, pointsBase: estExacte ? 1500 : -500, bonusSerie, deltaPoints: delta, nouvelleSerie };
    }
    const basePrudent = Math.round(500 * ratio);
    return {
      ratio,
      estExacte,
      pointsBase: basePrudent,
      bonusSerie,
      deltaPoints: basePrudent + bonusSerie,
      nouvelleSerie,
    };
  }

  let pointsBase = 0;
  if (ratio > 0) {
    const facteurRapidite = 1 - fractionTemps * 0.5; // Entre 100 % et 50 % du barème selon la vitesse
    pointsBase = Math.round(plafond * ratio * facteurRapidite);
    if (question.multiplicateur === 'double') {
      pointsBase *= 2;
    }
  }

  return {
    ratio,
    estExacte,
    pointsBase,
    bonusSerie,
    deltaPoints: pointsBase + bonusSerie,
    nouvelleSerie,
  };
}
