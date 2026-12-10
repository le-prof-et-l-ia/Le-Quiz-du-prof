// Test automatisé de bout en bout des 16 formats et mécaniques temps réel contre le Worker local.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function lireTeacherCode() {
  if (process.env.TEACHER_CODE) return process.env.TEACHER_CODE.trim();
  const devVars = path.resolve('worker/.dev.vars');
  if (fs.existsSync(devVars)) {
    const m = fs.readFileSync(devVars, 'utf8').match(/^TEACHER_CODE=(.+)$/m);
    if (m) return m[1].trim();
  }
  return 'code-test-local';
}

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const WS_BASE = BASE.replace(/^http/, 'ws');
const TEACHER_CODE = lireTeacherCode();

const QUESTIONS_TEST = [
  { id: 'q1', type: 'qcm_unique', titre: 'QCM unique', choix: ['A', 'B', 'C', 'D'], indexCorrect: 1, dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q2', type: 'qcm_multiple', titre: 'QCM multiple', choix: ['A', 'B', 'C', 'D'], indicesCorrects: [0, 2], baremePartiel: true, dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q3', type: 'vrai_faux', titre: 'Vrai/Faux', libelleVrai: 'Vrai', libelleFaux: 'Faux', correct: false, dureeSecondes: 15, multiplicateur: 'normal' },
  { id: 'q4', type: 'ordre', titre: 'Ordre', elementsDansOrdre: ['Un', 'Deux', 'Trois', 'Quatre'], baremePartiel: true, dureeSecondes: 25, multiplicateur: 'normal' },
  { id: 'q5', type: 'paires', titre: 'Paires', paires: [{ gauche: 'A', droite: '1' }, { gauche: 'B', droite: '2' }, { gauche: 'C', droite: '3' }], dureeSecondes: 25, multiplicateur: 'double' },
  { id: 'q6', type: 'categories', titre: 'Catégories', categories: ['Masc', 'Fém'], elements: [{ texte: 'Livre', categorieIndex: 0 }, { texte: 'Table', categorieIndex: 1 }, { texte: 'Stylo', categorieIndex: 0 }, { texte: 'Chaise', categorieIndex: 1 }], dureeSecondes: 25, multiplicateur: 'normal' },
  { id: 'q7', type: 'texte_court', titre: 'Texte court', reponsesAcceptees: ['éléphant'], ignorerAccents: true, ignorerCasse: true, toleranceFauteFrappe: true, dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q8', type: 'phrase_trous', titre: 'Trous', texteAvecTrous: 'Il va {1} France {2} train.', modeTrous: 'menu', trous: [{ reponse: 'en', distracteurs: ['au', 'à'] }, { reponse: 'en', distracteurs: ['par', 'avec'] }], dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q9', type: 'lettres_melangees', titre: 'Lettres', cible: 'MAISON', decoupage: ['MAI', 'SON'], dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q10', type: 'chasse_faute', titre: 'Chasse faute', segments: ['Hier', 'il a', 'aller', 'ici'], indexFaute: 2, correction: 'est allé', dureeSecondes: 20, multiplicateur: 'pari', themePari: 'Passé composé' },
  { id: 'q11', type: 'epingle_image', titre: 'Épingle', imageCible: 'https://exemple.test/carte.png', zone: { forme: 'cercle', x: 50, y: 50, rayon: 12 }, dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q12', type: 'curseur', titre: 'Curseur', min: 1500, max: 1900, pas: 5, valeurExacte: 1635, margeTolerance: 40, unite: '', dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q13', type: 'revelation_progressive', titre: 'Révélation', modeRevelation: 'indices', indices: ['I1', 'I2', 'I3'], modeReponse: 'qcm', choix: ['X', 'Y', 'Z'], indexCorrect: 1, dureeSecondes: 25, multiplicateur: 'normal' },
  { id: 'q14', type: 'audio_ecoute', titre: 'Audio', tts: { texte: 'Bonjour', langue: 'fr-FR', vitesse: 1 }, verrouillerPendantEcouteSecondes: 2, modeReponse: 'qcm', choix: ['Gare', 'Poste'], indexCorrect: 0, dureeSecondes: 20, multiplicateur: 'normal' },
  { id: 'q15', type: 'sondage', titre: 'Sondage', choix: ['Oui', 'Non'], afficherResultatsTempsReel: true, dureeSecondes: 15, multiplicateur: 'normal' },
  { id: 'q16', type: 'nuage_mots', titre: 'Nuage', maxMotsParJoueur: 2, dureeSecondes: 20, multiplicateur: 'normal' },
];

const PAYLOADS_BON = {
  q1: { index: 1 },
  q2: { indices: [0, 2] },
  q3: { valeur: false },
  q4: { ordre: ['Un', 'Deux', 'Trois', 'Quatre'] },
  q5: { droites: ['1', '2', '3'] },
  q6: { affectations: { Livre: 0, Table: 1, Stylo: 0, Chaise: 1 } },
  q7: { texte: 'ELEPHANT' },
  q8: { reponses: ['en', 'en'] },
  q9: { jetons: ['MAI', 'SON'] },
  q10: { indexSegment: 2 },
  q11: { x: 52, y: 49 },
  q12: { valeur: 1635 },
  q13: { index: 1 },
  q14: { index: 0 },
  q15: { index: 0 },
  q16: { mots: ['soleil', 'intrus'] },
};

const PAYLOADS_FAUX = {
  q1: { index: 0 },
  q2: { indices: [1] },
  q3: { valeur: true },
  q4: { ordre: ['Quatre', 'Trois', 'Deux', 'Un'] },
  q5: { droites: ['3', '2', '1'] },
  q6: { affectations: { Livre: 1, Table: 0, Stylo: 1, Chaise: 0 } },
  q7: { texte: 'girafe' },
  q8: { reponses: ['au', 'par'] },
  q9: { jetons: ['SON', 'MAI'] },
  q10: { indexSegment: 0 },
  q11: { x: 10, y: 10 },
  q12: { valeur: 1850 },
  q13: { index: 0 },
  q14: { index: 1 },
  q15: { index: 1 },
  q16: { mots: ['lune'] },
};

function openWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];

    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (waiters.length > 0) {
        const idx = waiters.findIndex((w) => w.pred(msg));
        if (idx >= 0) {
          const [w] = waiters.splice(idx, 1);
          clearTimeout(w.timer);
          w.resolve(msg);
          return;
        }
      }
      queue.push(msg);
    });

    ws.nextMsg = (pred, timeoutMs = 5000) => {
      const idx = queue.findIndex(pred);
      if (idx >= 0) {
        return Promise.resolve(queue.splice(idx, 1)[0]);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error(`Timeout attente message WebSocket (${timeoutMs} ms)`)), timeoutMs);
        waiters.push({ pred, resolve: res, timer });
      });
    };

    ws.addEventListener('open', () => resolve(ws));
    ws.addEventListener('error', () => reject(new Error('Erreur WebSocket')));
  });
}

async function main() {
  // 0. En-têtes de non-indexation et robots.txt
  const robotsRes = await fetch(`${BASE}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsTxt = await robotsRes.text();
  assert.match(robotsTxt, /Disallow:\s*\//);
  assert.match(robotsRes.headers.get('x-robots-tag') || '', /noindex/i);

  // 1. Mauvais code enseignant refusé
  const badRes = await fetch(`${BASE}/api/create-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ teacherCode: 'mauvais' }),
  });
  assert.equal(badRes.status, 403, 'Le mauvais code enseignant doit être refusé (403)');

  // 2. Création de salle valide
  const createRes = await fetch(`${BASE}/api/create-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ teacherCode: TEACHER_CODE }),
  });
  assert.equal(createRes.status, 200);
  const { pin, hostSecret } = await createRes.json();
  assert.match(pin, /^\d{6}$/);

  const hostWs = await openWs(`${WS_BASE}/ws?room=${pin}&role=host&hostSecret=${hostSecret}`);
  const welcomeHost = await hostWs.nextMsg((m) => m.type === 'HOST_WELCOME');
  assert.equal(welcomeHost.pin, pin);

  hostWs.send(
    JSON.stringify({
      type: 'CONFIGURE_ROOM',
      settings: { modeEquipes: true, nombreEquipes: 3, nomsEquipes: ['A', 'B', 'C'], activerBonusSerie: true },
    })
  );
  await hostWs.nextMsg((m) => m.type === 'ROOM_CONFIGURED');

  // 3. Connexion de 12 joueurs + test de reconnexion sur le 1er
  const players = [];
  for (let i = 0; i < 12; i += 1) {
    const pWs = await openWs(`${WS_BASE}/ws?room=${pin}&role=player&name=${encodeURIComponent(`Eleve-${i + 1}`)}`);
    const pw = await pWs.nextMsg((m) => m.type === 'PLAYER_WELCOME');
    players.push({ ws: pWs, token: pw.playerToken, score: 0 });
  }

  // Reconnexion de Eleve-1 avec son token
  players[0].ws.close();
  const reWs = await openWs(`${WS_BASE}/ws?room=${pin}&role=player&name=Eleve-1&playerToken=${players[0].token}`);
  const reWelcome = await reWs.nextMsg((m) => m.type === 'PLAYER_WELCOME');
  assert.equal(reWelcome.playerToken, players[0].token, 'La reconnexion doit conserver le même playerToken');
  players[0].ws = reWs;

  // 4. Parcours des 16 questions
  for (let i = 0; i < QUESTIONS_TEST.length; i += 1) {
    const q = QUESTIONS_TEST[i];
    hostWs.send(
      JSON.stringify({
        type: 'START_ROUND',
        roundIndex: i,
        totalQuestions: QUESTIONS_TEST.length,
        question: q,
        medias: {},
      })
    );

    if (q.multiplicateur === 'pari') {
      await hostWs.nextMsg((m) => m.type === 'BETTING_OPEN');
      await Promise.all(players.map((p) => p.ws.nextMsg((m) => m.type === 'BETTING_OPEN')));
      players[0].ws.send(JSON.stringify({ type: 'PLACE_BET', bet: 'quitte_ou_double' }));
      players[1].ws.send(JSON.stringify({ type: 'PLACE_BET', bet: 'quitte_ou_double' }));
      await players[0].ws.nextMsg((m) => m.type === 'BET_ACK');
      await players[1].ws.nextMsg((m) => m.type === 'BET_ACK');
      hostWs.send(JSON.stringify({ type: 'END_BETTING' }));
    }

    const qOpen = await hostWs.nextMsg((m) => m.type === 'QUESTION_OPEN');
    assert.equal(qOpen.question.indexCorrect, undefined, 'La solution ne doit jamais fuiter dans QUESTION_OPEN');
    assert.equal(qOpen.question.zone, undefined, 'La zone cible ne doit jamais fuiter dans QUESTION_OPEN');
    assert.equal(qOpen.question.valeurExacte, undefined, 'valeurExacte ne doit jamais fuiter');

    await Promise.all(players.map((p) => p.ws.nextMsg((m) => m.type === 'QUESTION_OPEN')));

    if (q.type === 'audio_ecoute') {
      hostWs.send(JSON.stringify({ type: 'UNLOCK_ANSWERS' }));
      await hostWs.nextMsg((m) => m.type === 'ANSWERS_UNLOCKED');
      await Promise.all(players.map((p) => p.ws.nextMsg((m) => m.type === 'ANSWERS_UNLOCKED')));
    }

    if (q.type === 'revelation_progressive') {
      hostWs.send(JSON.stringify({ type: 'NEXT_CLUE' }));
      await hostWs.nextMsg((m) => m.type === 'CLUE_UPDATED');
    }

    // Joueurs pairs répondent juste, joueurs impairs répondent faux (sauf Eleve-1 qui répond juste partout pour tester la série)
    await Promise.all(
      players.map(async (p, pIdx) => {
        const payload = pIdx % 2 === 0 ? PAYLOADS_BON[q.id] : PAYLOADS_FAUX[q.id];
        if (q.id === 'q12' && pIdx === 0) {
          // Simule un joueur qui déplace le curseur sans cliquer sur « Valider cette estimation »
          p.ws.send(JSON.stringify({ type: 'DRAFT_ANSWER', payload }));
          return;
        }
        p.ws.send(JSON.stringify({ type: 'SUBMIT_ANSWER', payload }));
        await p.ws.nextMsg((m) => m.type === 'ANSWER_ACK');
      })
    );

    if (q.id === 'q12') {
      await new Promise((r) => setTimeout(r, 80));
    }

    if (q.type === 'nuage_mots') {
      hostWs.send(JSON.stringify({ type: 'HIDE_CLOUD_WORD', mot: 'intrus' }));
      const wc = await hostWs.nextMsg((m) => m.type === 'WORD_CLOUD_UPDATE' && !m.mots.some((x) => x.mot === 'intrus'));
      assert.ok(wc.mots.some((x) => x.mot === 'soleil'));
    }

    hostWs.send(JSON.stringify({ type: 'REVEAL_ROUND' }));
    const results = await hostWs.nextMsg((m) => m.type === 'ROUND_RESULTS');
    assert.equal(results.answeredCount, 12, `Question ${q.id} : 12 réponses attendues`);

    await Promise.all(
      players.map(async (p, pIdx) => {
        const pr = await p.ws.nextMsg((m) => m.type === 'PLAYER_RESULT');
        p.score = pr.score;
        if (q.id === 'q12' && pIdx === 0) {
          assert.equal(pr.answered, true, 'Le brouillon curseur de Eleve-1 doit être comptabilisé');
          assert.equal(pr.estExacte, true, 'La valeur curseur exacte en brouillon doit être marquée exacte');
          assert.ok(pr.delta > 0, 'Eleve-1 doit recevoir des points via le brouillon curseur');
        }
      })
    );

    if (i === 0) {
      // Un second REVEAL_ROUND (ex. clic simultané avec la révélation automatique) doit rester sans effet.
      hostWs.send(JSON.stringify({ type: 'REVEAL_ROUND' }));
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  // 5. Podium final et mentions
  hostWs.send(JSON.stringify({ type: 'FINISH_QUIZ' }));
  const podium = await hostWs.nextMsg((m) => m.type === 'FINAL_PODIUM');
  assert.equal(podium.leaderboard.length, 12);
  assert.equal(podium.teamLeaderboard.length, 3);
  assert.ok(podium.mentions.serieImperiale, 'Une série impériale doit être attribuée');
  assert.ok(podium.mentions.reflexeEclair, 'Un réflexe éclair doit être attribué');

  console.log(
    JSON.stringify(
      {
        ok: true,
        pin,
        questionsVerifiees: QUESTIONS_TEST.length,
        meilleurJoueur: podium.leaderboard[0],
        equipes: podium.teamLeaderboard,
        mentions: podium.mentions,
      },
      null,
      2
    )
  );

  for (const p of players) p.ws.close();
  hostWs.close();

  // 6. Test de montée à 35 participants en vagues espacées (vérification de la monotonie de ROUND_PROGRESS)
  const createRes35 = await fetch(`${BASE}/api/create-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ teacherCode: TEACHER_CODE }),
  });
  assert.equal(createRes35.status, 200);
  const room35 = await createRes35.json();
  const hostWs35 = await openWs(`${WS_BASE}/ws?room=${room35.pin}&role=host&hostSecret=${room35.hostSecret}`);
  await hostWs35.nextMsg((m) => m.type === 'HOST_WELCOME');

  const progressEvents = [];
  hostWs35.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.type === 'ROUND_PROGRESS') {
      progressEvents.push({ answeredCount: m.answeredCount, playersCount: m.playersCount });
    }
  });

  const players35 = [];
  for (let i = 0; i < 35; i += 1) {
    const pWs = await openWs(`${WS_BASE}/ws?room=${room35.pin}&role=player&name=${encodeURIComponent(`Eleve35-${i + 1}`)}`);
    await pWs.nextMsg((m) => m.type === 'PLAYER_WELCOME');
    players35.push(pWs);
  }

  hostWs35.send(
    JSON.stringify({
      type: 'START_ROUND',
      roundIndex: 0,
      totalQuestions: 1,
      question: QUESTIONS_TEST[0],
      medias: {},
    })
  );
  await hostWs35.nextMsg((m) => m.type === 'QUESTION_OPEN');
  await Promise.all(players35.map((ws) => ws.nextMsg((m) => m.type === 'QUESTION_OPEN')));

  // Vague 1 : 29 participants répondent
  await Promise.all(
    players35.slice(0, 29).map(async (ws) => {
      ws.send(JSON.stringify({ type: 'SUBMIT_ANSWER', payload: PAYLOADS_BON.q1 }));
      await ws.nextMsg((m) => m.type === 'ANSWER_ACK');
    })
  );

  await new Promise((r) => setTimeout(r, 250));

  // Vague 2 : les 6 derniers participants (30e à 35e) répondent
  await Promise.all(
    players35.slice(29).map(async (ws) => {
      ws.send(JSON.stringify({ type: 'SUBMIT_ANSWER', payload: PAYLOADS_BON.q1 }));
      await ws.nextMsg((m) => m.type === 'ANSWER_ACK');
    })
  );

  await new Promise((r) => setTimeout(r, 150));

  assert.ok(progressEvents.length > 0, 'Au moins un événement ROUND_PROGRESS attendu');
  let maxSeen = 0;
  for (const ev of progressEvents) {
    assert.ok(ev.answeredCount >= maxSeen, `Régression du compteur détectée : ${ev.answeredCount} < ${maxSeen}`);
    maxSeen = ev.answeredCount;
  }
  const lastProgress = progressEvents[progressEvents.length - 1];
  assert.equal(lastProgress.answeredCount, 35, 'Le dernier ROUND_PROGRESS doit indiquer 35 réponses');
  assert.equal(lastProgress.playersCount, 35, 'Le dernier ROUND_PROGRESS doit indiquer 35 joueurs');

  hostWs35.send(JSON.stringify({ type: 'REVEAL_ROUND' }));
  const results35 = await hostWs35.nextMsg((m) => m.type === 'ROUND_RESULTS');
  assert.equal(results35.answeredCount, 35, 'ROUND_RESULTS doit comptabiliser 35 réponses');

  for (const ws of players35) ws.close();
  hostWs35.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
