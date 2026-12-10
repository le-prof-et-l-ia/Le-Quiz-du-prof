const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function lireTeacherCode() {
  if (process.env.TEACHER_CODE) return process.env.TEACHER_CODE.trim();
  const devVars = path.resolve('worker/.dev.vars');
  if (fs.existsSync(devVars)) {
    const m = fs.readFileSync(devVars, 'utf8').match(/^TEACHER_CODE=(.+)$/m);
    if (m) return m[1].trim();
  }
  return 'code-test-local';
}

async function main() {
  const baseUrl = process.argv[2] || 'http://127.0.0.1:3005/';
  const teacherCode = lireTeacherCode();
  const scratchDir = process.env.SCRATCH_DIR || path.join(os.tmpdir(), 'le-quiz-du-prof-check');
  fs.mkdirSync(scratchDir, { recursive: true });
  const quizIndicesPath = path.join(scratchDir, 'quiz-indices-test.quiz.json');
  const quizCurseurPath = path.join(scratchDir, 'quiz-curseur-test.quiz.json');
  const quizLeaderboardPath = path.join(scratchDir, 'quiz-leaderboard-test.quiz.json');
  const quizTimeoutImagePath = path.join(scratchDir, 'quiz-timeout-image-test.quiz.json');
  const toolRoot = path.join(process.env.LOCALAPPDATA, 'Programs', 'CodexCliTools');
  const { chromium, expect } = require(path.join(toolRoot, 'node_modules', '@playwright', 'test'));

  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const hostPage = await context.newPage();
    hostPage.on('pageerror', (err) => errors.push(`host pageerror: ${err.message}`));
    hostPage.on('response', (res) => {
      if (res.status() >= 400) errors.push(`host HTTP ${res.status()}: ${res.url()}`);
    });
    hostPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`host console.error: ${msg.text()}`);
    });

    await hostPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await expect(hostPage.getByRole('heading', { level: 1, name: /Rejoindre une partie en direct/i })).toBeVisible();
    await expect(hostPage.getByText('Démonstration complète — Les 16 formats de questions')).toBeVisible();

    // 0. Ouvrir la bulle d'aide « Utiliser sur un autre ordinateur »
    await hostPage.getByRole('button', { name: 'Utiliser sur un autre ordinateur' }).click();
    const aideDialog = hostPage.getByRole('dialog', { name: /Préparer sur un poste et lancer sur un autre/i });
    await expect(aideDialog).toBeVisible();
    await aideDialog.scrollIntoViewIfNeeded();
    const box = await aideDialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1366);
    await expect(hostPage.getByText(/navigation privée/i)).toBeVisible();
    await expect(hostPage.getByText(/OneDrive, Google Drive/i)).toBeVisible();
    await hostPage.screenshot({ path: path.join(scratchDir, '07-accueil-bulle-aide.png') });
    await hostPage.getByRole('button', { name: 'Fermer l’aide' }).click();

    await hostPage.screenshot({ path: path.join(scratchDir, '01-accueil.png') });

    // 1. Vérifier l'éditeur sur le quiz démo (16 questions) et la question 11 Épingle sur image
    await hostPage.getByRole('button', { name: 'Modifier' }).first().click();
    await expect(hostPage.getByText('Questions (16)')).toBeVisible();
    await hostPage.getByText(/#11 · Épingle sur image/).click();
    await expect(hostPage.getByAltText('Image cible')).toBeVisible();
    await hostPage.screenshot({ path: path.join(scratchDir, '02-editeur-carte.png') });
    await hostPage.getByRole('button', { name: 'Retour' }).click();

    // 2. Ouvrir une salle en direct avec le code enseignant
    await hostPage.getByRole('button', { name: 'Lancer en direct' }).first().click();
    await expect(hostPage.getByRole('heading', { name: 'Ouvrir une salle en direct' })).toBeVisible();
    await hostPage.getByLabel('Code enseignant').fill(teacherCode);
    await hostPage.getByRole('button', { name: /Générer le code PIN/i }).click();

    await expect(hostPage.getByText(/Salle d’attente/)).toBeVisible({ timeout: 10000 });
    const pinBadge = await hostPage.getByText(/PIN : \d{3} \d{3}/).textContent();
    const pin = pinBadge.replace(/\D/g, '');
    expect(pin).toMatch(/^\d{6}$/);

    // Vérifier que le QR code SVG est bien affiché
    const svgCount = await hostPage.locator('svg').count();
    expect(svgCount).toBeGreaterThan(2);
    await hostPage.screenshot({ path: path.join(scratchDir, '03-salon-qr.png') });

    // Vérifier que les nouvelles pistes musicales répondent en HTTP 200
    for (const track of ['sons/question-ludique-1.mp3', 'sons/question-ludique-2.mp3']) {
      const resTrack = await hostPage.request.get(new URL(track, baseUrl).toString());
      expect(resTrack.status()).toBe(200);
      const bodyTrack = await resTrack.body();
      expect(bodyTrack.length).toBeGreaterThan(10000);
    }

    // Vérifier que le popup Ambiance sonore s'affiche au premier plan dans le salon d'attente
    await hostPage.locator('button[title="Réglages audio"]').click();
    const audioDialogLobby = hostPage.getByRole('dialog', { name: 'Ambiance sonore' });
    await expect(audioDialogLobby).toBeVisible();
    const lobbyTopCheck = await audioDialogLobby.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const points = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 24, r.bottom - 24],
      ];
      return points.every(([x, y]) => {
        const stack = document.elementsFromPoint(x, y);
        return stack.length > 0 && el.contains(stack[0]);
      });
    });
    expect(lobbyTopCheck).toBe(true);
    await hostPage.screenshot({ path: path.join(scratchDir, '08-lobby-reglages-audio.png') });
    await audioDialogLobby.getByRole('button', { name: 'Fermer' }).click();

    // 3. Rejoindre depuis une seconde page (vue joueur mobile)
    const playerPage = await context.newPage();
    playerPage.setViewportSize({ width: 390, height: 844 });
    playerPage.on('pageerror', (err) => errors.push(`player pageerror: ${err.message}`));
    playerPage.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`player console.error: ${msg.text()}`);
    });

    await playerPage.goto(`${baseUrl}?pin=${pin}`, { waitUntil: 'networkidle' });
    await playerPage.getByLabel('Votre pseudo').fill('Camille');
    await playerPage.getByRole('button', { name: 'Entrer dans la salle' }).click();
    await expect(playerPage.getByText('Vous êtes prêt !')).toBeVisible({ timeout: 10000 });
    await expect(hostPage.getByText('Salle d’attente (1 participant)')).toBeVisible({ timeout: 10000 });

    // 4. Lancer la 1re question, vérifier le bouton manuel, répondre sur mobile et vérifier la révélation automatique
    await hostPage.getByRole('button', { name: 'Démarrer le quiz' }).click();
    await expect(hostPage.getByRole('button', { name: 'Révéler les résultats' })).toBeVisible({ timeout: 10000 });
    await expect(playerPage.getByText(/Ne pas venir à un rendez-vous/)).toBeVisible({ timeout: 10000 });
    await hostPage.screenshot({ path: path.join(scratchDir, '05-plateau-question.png') });
    await playerPage.screenshot({ path: path.join(scratchDir, '04-question-mobile.png') });

    await playerPage.getByRole('button', { name: /Ne pas venir à un rendez-vous/ }).click();
    await expect(playerPage.getByText('Réponse enregistrée !')).toBeVisible({ timeout: 10000 });

    // Sans cliquer sur « Révéler les résultats », l'écran passe automatiquement aux résultats après la réponse du dernier joueur
    await expect(hostPage.getByText(/100 % de réussite/)).toBeVisible({ timeout: 10000 });
    await expect(playerPage.getByText('Bravo !')).toBeVisible({ timeout: 10000 });

    // 5. Capturer une question avec indices pour vérifier la lisibilité grand écran
    await hostPage.getByRole('button', { name: 'Quitter' }).click();
    await playerPage.close();

    const quizIndices = {
      formatVersion: 1,
      id: 'quiz-test-indices',
      titre: 'Test plateau indices',
      niveau: 'B2',
      creeLe: '2026-12-03T00:00:00.000Z',
      modifieLe: '2026-12-03T00:00:00.000Z',
      medias: {},
      questions: [
        {
          id: 'ind-1',
          type: 'revelation_progressive',
          titre: 'Quel est ce quartier parisien historique ?',
          modeRevelation: 'indices',
          indices: [
            'On y trouve la place des Vosges.',
            'Il s’étend sur les 3e et 4e arrondissements.',
            'Son nom désignait autrefois une zone humide.',
          ],
          modeReponse: 'qcm',
          choix: ['Le Marais', 'Montmartre', 'Belleville', 'Le Quartier latin'],
          indexCorrect: 0,
          dureeSecondes: 30,
          multiplicateur: 'normal',
        },
      ],
    };
    fs.writeFileSync(quizIndicesPath, JSON.stringify(quizIndices), 'utf8');
    await hostPage.locator('input[type="file"]').setInputFiles(quizIndicesPath);
    await expect(hostPage.getByText(/Quiz « Test plateau indices » importé/)).toBeVisible({ timeout: 10000 });

    const articleIndices = hostPage.locator('article').filter({ hasText: 'Test plateau indices' }).first();
    await articleIndices.getByRole('button', { name: 'Lancer en direct' }).click();
    await hostPage.getByLabel('Code enseignant').fill(teacherCode);
    await hostPage.getByRole('button', { name: /Générer le code PIN/i }).click();
    await expect(hostPage.getByText(/Salle d’attente/)).toBeVisible({ timeout: 10000 });
    await hostPage.getByRole('button', { name: 'Démarrer le quiz' }).click();
    await expect(hostPage.getByText('On y trouve la place des Vosges.')).toBeVisible({ timeout: 10000 });
    await hostPage.screenshot({ path: path.join(scratchDir, '06-plateau-indices.png') });

    // 6. Vérifier la validation automatique d'un curseur en fin de chrono sans clic sur Valider
    await hostPage.getByRole('button', { name: 'Quitter' }).click();
    const quizCurseur = {
      formatVersion: 1,
      id: 'quiz-test-curseur',
      titre: 'Test curseur auto',
      niveau: 'B1',
      creeLe: '2026-12-03T00:00:00.000Z',
      modifieLe: '2026-12-03T00:00:00.000Z',
      medias: {},
      questions: [
        {
          id: 'cur-1',
          type: 'curseur',
          titre: 'En quelle année l’Académie française a-t-elle été fondée ?',
          min: 1500,
          max: 1900,
          pas: 5,
          valeurExacte: 1635,
          margeTolerance: 20,
          unite: '',
          dureeSecondes: 3,
          multiplicateur: 'normal',
        },
      ],
    };
    fs.writeFileSync(quizCurseurPath, JSON.stringify(quizCurseur), 'utf8');
    await hostPage.locator('input[type="file"]').setInputFiles(quizCurseurPath);
    await expect(hostPage.getByText(/Quiz « Test curseur auto » importé/)).toBeVisible({ timeout: 10000 });

    const articleCurseur = hostPage.locator('article').filter({ hasText: 'Test curseur auto' }).first();
    await articleCurseur.getByRole('button', { name: 'Lancer en direct' }).click();
    await hostPage.getByLabel('Code enseignant').fill(teacherCode);
    await hostPage.getByRole('button', { name: /Générer le code PIN/i }).click();
    await expect(hostPage.getByText(/Salle d’attente/)).toBeVisible({ timeout: 10000 });
    const pinCurseurBadge = await hostPage.getByText(/PIN : \d{3} \d{3}/).textContent();
    const pinCurseur = pinCurseurBadge.replace(/\D/g, '');

    const playerCurseur = await context.newPage();
    playerCurseur.setViewportSize({ width: 390, height: 844 });
    playerCurseur.on('pageerror', (err) => errors.push(`playerCurseur pageerror: ${err.message}`));
    await playerCurseur.goto(`${baseUrl}?pin=${pinCurseur}`, { waitUntil: 'networkidle' });
    await playerCurseur.getByLabel('Votre pseudo').fill('Léo');
    await playerCurseur.getByRole('button', { name: 'Entrer dans la salle' }).click();
    await expect(hostPage.getByText('Salle d’attente (1 participant)')).toBeVisible({ timeout: 10000 });

    await hostPage.getByRole('button', { name: 'Démarrer le quiz' }).click();
    const rangeInput = playerCurseur.locator('input[type="range"]');
    await expect(rangeInput).toBeVisible({ timeout: 10000 });
    await rangeInput.fill('1635');
    await expect(playerCurseur.getByText('1635', { exact: true })).toBeVisible();

    // Ne clique PAS sur « Valider cette estimation » : à la fin des 3 s, tout s'envoie et se révèle automatiquement
    await expect(hostPage.getByText(/100 % de réussite/)).toBeVisible({ timeout: 12000 });
    await expect(playerCurseur.getByText('Bravo !')).toBeVisible({ timeout: 12000 });
    await playerCurseur.close();

    // 7. Vérifier le classement provisoire (style Kahoot) sur 3 questions + popup audio au premier plan sur le podium final
    await hostPage.getByRole('button', { name: 'Quitter' }).click();
    const quizLeaderboard = {
      formatVersion: 1,
      id: 'quiz-test-leaderboard',
      titre: 'Test classement provisoire',
      niveau: 'B1',
      creeLe: '2026-12-05T00:00:00.000Z',
      modifieLe: '2026-12-05T00:00:00.000Z',
      medias: {},
      questions: [
        {
          id: 'lb-1',
          type: 'qcm_unique',
          titre: 'Question 1 : capitale de la France ?',
          choix: ['Paris', 'Lyon', 'Marseille', 'Lille'],
          indexCorrect: 0,
          dureeSecondes: 20,
          multiplicateur: 'normal',
        },
        {
          id: 'lb-2',
          type: 'qcm_unique',
          titre: 'Question 2 : fleuve de Paris ?',
          choix: ['La Loire', 'La Seine', 'Le Rhône', 'La Garonne'],
          indexCorrect: 1,
          dureeSecondes: 20,
          multiplicateur: 'normal',
        },
        {
          id: 'lb-3',
          type: 'qcm_unique',
          titre: 'Question 3 : couleur du ciel ?',
          choix: ['Bleu', 'Vert', 'Rouge', 'Jaune'],
          indexCorrect: 0,
          dureeSecondes: 20,
          multiplicateur: 'normal',
        },
      ],
    };
    fs.writeFileSync(quizLeaderboardPath, JSON.stringify(quizLeaderboard), 'utf8');
    await hostPage.locator('input[type="file"]').setInputFiles(quizLeaderboardPath);
    await expect(hostPage.getByText(/Quiz « Test classement provisoire » importé/)).toBeVisible({ timeout: 10000 });

    const articleLb = hostPage.locator('article').filter({ hasText: 'Test classement provisoire' }).first();
    await articleLb.getByRole('button', { name: 'Lancer en direct' }).click();
    await hostPage.getByLabel('Code enseignant').fill(teacherCode);
    await hostPage.getByRole('button', { name: /Générer le code PIN/i }).click();
    await expect(hostPage.getByText(/Salle d’attente/)).toBeVisible({ timeout: 10000 });
    const pinLbBadge = await hostPage.getByText(/PIN : \d{3} \d{3}/).textContent();
    const pinLb = pinLbBadge.replace(/\D/g, '');

    const p1 = await context.newPage();
    p1.setViewportSize({ width: 390, height: 844 });
    p1.on('pageerror', (err) => errors.push(`p1 pageerror: ${err.message}`));
    await p1.goto(`${baseUrl}?pin=${pinLb}`, { waitUntil: 'networkidle' });
    await p1.getByLabel('Votre pseudo').fill('Camille');
    await p1.getByRole('button', { name: 'Entrer dans la salle' }).click();

    const p2 = await context.newPage();
    p2.setViewportSize({ width: 390, height: 844 });
    p2.on('pageerror', (err) => errors.push(`p2 pageerror: ${err.message}`));
    await p2.goto(`${baseUrl}?pin=${pinLb}`, { waitUntil: 'networkidle' });
    await p2.getByLabel('Votre pseudo').fill('Léo');
    await p2.getByRole('button', { name: 'Entrer dans la salle' }).click();

    // Ajouter 10 participants WebSocket légers pour vérifier le Top 10 (12 joueurs au total)
    const wsBaseUrl = baseUrl.replace(/^http/, 'ws').replace(/\/$/, '');
    const bots = [];
    for (let b = 3; b <= 12; b += 1) {
      const ws = new WebSocket(`${wsBaseUrl}/ws?room=${pinLb}&role=player&name=${encodeURIComponent(`Élève-${b}`)}`);
      await new Promise((res, rej) => {
        ws.addEventListener('open', res, { once: true });
        ws.addEventListener('error', () => rej(new Error(`Bot ${b} WS error`)), { once: true });
      });
      bots.push(ws);
    }
    const answerBots = (payloadFn) => {
      bots.forEach((ws, idx) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'SUBMIT_ANSWER', payload: payloadFn(idx) }));
        }
      });
    };

    try {
      await expect(hostPage.getByText('Salle d’attente (12 participants)')).toBeVisible({ timeout: 10000 });

      // Q1 : Camille + quelques bots justes, Léo faux -> contrôle du grand QR sur les résultats et le Top 10
      await hostPage.getByRole('button', { name: 'Démarrer le quiz' }).click();
      await expect(p1.getByRole('button', { name: 'Paris' })).toBeVisible({ timeout: 10000 });
      await p1.getByRole('button', { name: 'Paris' }).click();
      await p2.getByRole('button', { name: 'Lyon' }).click();
      answerBots((idx) => ({ index: idx < 6 ? 0 : 1 }));

      await expect(hostPage.getByRole('button', { name: 'Classement provisoire' })).toBeVisible({ timeout: 10000 });
      await hostPage.waitForTimeout(350);
      const headerBoxReveal = await hostPage.locator('header').boundingBox();
      const qrBoxReveal = await hostPage.locator('[data-testid="qr-acces-intermediaire"]').boundingBox();
      expect(headerBoxReveal).not.toBeNull();
      expect(qrBoxReveal).not.toBeNull();
      expect(headerBoxReveal.height).toBeLessThanOrEqual(80);
      expect(qrBoxReveal.width).toBeGreaterThanOrEqual(160);
      expect(qrBoxReveal.height).toBeGreaterThanOrEqual(160);
      expect(qrBoxReveal.y).toBeGreaterThanOrEqual(headerBoxReveal.y + headerBoxReveal.height - 2);
      await hostPage.screenshot({ path: path.join(scratchDir, '10-reveal-qr-grand.png') });

      await hostPage.getByRole('button', { name: 'Classement provisoire' }).click();
      await expect(hostPage.getByText('Classement provisoire · Question 1 / 3')).toBeVisible({ timeout: 10000 });
      await expect(hostPage.getByRole('heading', { name: 'Tableau des scores' })).toBeVisible();
      await expect(hostPage.getByRole('heading', { name: 'Top 10' })).toBeVisible();
      await expect(hostPage.getByRole('button', { name: 'Afficher les 12 participants' })).toBeVisible();
      await expect(p1.getByText(/Vous êtes 1er sur 12/)).toBeVisible({ timeout: 10000 });
      await expect(p2.getByText(/Vous êtes \d+e sur 12/)).toBeVisible({ timeout: 10000 });

      const qrBoxLb = await hostPage.locator('[data-testid="qr-acces-intermediaire"]').boundingBox();
      expect(qrBoxLb).not.toBeNull();
      expect(qrBoxLb.width).toBeGreaterThanOrEqual(160);
      expect(qrBoxLb.height).toBeGreaterThanOrEqual(160);

      await hostPage.setViewportSize({ width: 1366, height: 768 });
      await hostPage.waitForTimeout(800);
      const nextBtnBox768 = await hostPage.getByRole('button', { name: 'Question suivante' }).boundingBox();
      expect(nextBtnBox768).not.toBeNull();
      expect(nextBtnBox768.y + nextBtnBox768.height).toBeLessThanOrEqual(768);
      await hostPage.screenshot({ path: path.join(scratchDir, '09-classement-provisoire-top10.png') });
      await hostPage.setViewportSize({ width: 1366, height: 900 });

      // Q2 : Léo juste rapidement, Camille faux -> dépassement
      await hostPage.getByRole('button', { name: 'Question suivante' }).click();
      await expect(p2.getByRole('button', { name: 'La Seine' })).toBeVisible({ timeout: 10000 });
      await p2.getByRole('button', { name: 'La Seine' }).click();
      await p1.getByRole('button', { name: 'La Loire' }).click();
      answerBots(() => ({ index: 0 }));
      await expect(hostPage.getByRole('button', { name: 'Classement provisoire' })).toBeVisible({ timeout: 10000 });
      await hostPage.getByRole('button', { name: 'Classement provisoire' }).click();
      await expect(hostPage.getByText('Classement provisoire · Question 2 / 3')).toBeVisible({ timeout: 10000 });
      await hostPage.waitForTimeout(1500);
      await hostPage.screenshot({ path: path.join(scratchDir, '10-classement-provisoire-q2.png') });

      // Q3 : vers le podium final + vérification du popup Ambiance sonore au premier plan
      await hostPage.getByRole('button', { name: 'Question suivante' }).click();
      await expect(p1.getByRole('button', { name: 'Bleu' })).toBeVisible({ timeout: 10000 });
      await p1.getByRole('button', { name: 'Bleu' }).click();
      await p2.getByRole('button', { name: 'Bleu' }).click();
      answerBots(() => ({ index: 0 }));
      await expect(hostPage.getByRole('button', { name: 'Afficher le podium final' })).toBeVisible({ timeout: 10000 });
      await hostPage.getByRole('button', { name: 'Afficher le podium final' }).click();
      await expect(hostPage.getByRole('heading', { name: /Félicitations à tous les participants/i })).toBeVisible({ timeout: 10000 });
      await hostPage.waitForTimeout(600);

      await hostPage.locator('button[title="Réglages audio"]').click();
      const audioDialogPodium = hostPage.getByRole('dialog', { name: 'Ambiance sonore' });
      await expect(audioDialogPodium).toBeVisible();
      const podiumTopCheck = await audioDialogPodium.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const points = [
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + 24, r.bottom - 24],
        ];
        return points.every(([x, y]) => {
          const stack = document.elementsFromPoint(x, y);
          return stack.length > 0 && el.contains(stack[0]);
        });
      });
      expect(podiumTopCheck).toBe(true);
      await hostPage.screenshot({ path: path.join(scratchDir, '11-podium-reglages-audio.png') });
    } finally {
      for (const ws of bots) {
        try {
          ws.close();
        } catch {
          // Ignore
        }
      }
      await p1.close();
      await p2.close();
    }

    // 8. Vérifier la révélation automatique à l'expiration du temps ET le cadrage sans défilement avec grande image verticale
    await hostPage.getByRole('button', { name: 'Quitter' }).click();
    const tallSvg =
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200"><rect width="800" height="1200" fill="#15383c"/><circle cx="400" cy="600" r="240" fill="#db663d"/><text x="400" y="615" font-size="72" text-anchor="middle" fill="#fff" font-family="sans-serif">800x1200</text></svg>'
      );
    const quizTimeoutImage = {
      formatVersion: 1,
      id: 'quiz-test-timeout-image',
      titre: 'Test chrono et image',
      niveau: 'B1',
      creeLe: '2026-12-10T00:00:00.000Z',
      modifieLe: '2026-12-10T00:00:00.000Z',
      medias: {
        m_tall: tallSvg,
      },
      questions: [
        {
          id: 'ti-1',
          type: 'qcm_unique',
          titre: 'Question test avec grande image verticale : quelle est la bonne réponse ?',
          imageIllustration: 'media:m_tall',
          choix: ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D'],
          indexCorrect: 2,
          dureeSecondes: 4,
          multiplicateur: 'normal',
        },
      ],
    };
    fs.writeFileSync(quizTimeoutImagePath, JSON.stringify(quizTimeoutImage), 'utf8');
    await hostPage.locator('input[type="file"]').setInputFiles(quizTimeoutImagePath);
    await expect(hostPage.getByText(/Quiz « Test chrono et image » importé/)).toBeVisible({ timeout: 10000 });

    const articleTimeoutImage = hostPage.locator('article').filter({ hasText: 'Test chrono et image' }).first();
    await articleTimeoutImage.getByRole('button', { name: 'Lancer en direct' }).click();
    await hostPage.getByLabel('Code enseignant').fill(teacherCode);
    await hostPage.getByRole('button', { name: /Générer le code PIN/i }).click();
    await expect(hostPage.getByText(/Salle d’attente/)).toBeVisible({ timeout: 10000 });
    const pinTiBadge = await hostPage.getByText(/PIN : \d{3} \d{3}/).textContent();
    const pinTi = pinTiBadge.replace(/\D/g, '');

    const pTimeout = await context.newPage();
    pTimeout.setViewportSize({ width: 390, height: 844 });
    pTimeout.on('pageerror', (err) => errors.push(`pTimeout pageerror: ${err.message}`));
    await pTimeout.goto(`${baseUrl}?pin=${pinTi}`, { waitUntil: 'networkidle' });
    await pTimeout.getByLabel('Votre pseudo').fill('Nina');
    await pTimeout.getByRole('button', { name: 'Entrer dans la salle' }).click();
    await expect(hostPage.getByText('Salle d’attente (1 participant)')).toBeVisible({ timeout: 10000 });

    try {
      await hostPage.setViewportSize({ width: 1366, height: 768 });
      await hostPage.getByRole('button', { name: 'Démarrer le quiz' }).click();
      await expect(hostPage.getByText('Réponse C')).toBeVisible({ timeout: 10000 });
      await hostPage.waitForTimeout(300);

      for (const vp of [
        { width: 1366, height: 768, file: '12-question-image-768p.png' },
        { width: 1280, height: 720, file: '13-question-image-720p.png' },
      ]) {
        await hostPage.setViewportSize({ width: vp.width, height: vp.height });
        await hostPage.waitForTimeout(150);
        const layout = await hostPage.evaluate(() => {
          const img = document.querySelector('main img');
          const imgRect = img ? img.getBoundingClientRect() : null;
          return {
            scrollHeight: document.documentElement.scrollHeight,
            innerHeight: window.innerHeight,
            imgWidth: imgRect ? imgRect.width : 0,
            imgHeight: imgRect ? imgRect.height : 0,
          };
        });
        expect(layout.imgWidth).toBeGreaterThan(20);
        expect(layout.imgHeight).toBeGreaterThan(40);
        expect(layout.scrollHeight).toBeLessThanOrEqual(layout.innerHeight);

        const lastChoiceBox = await hostPage.getByText('Réponse D').boundingBox();
        expect(lastChoiceBox).not.toBeNull();
        expect(lastChoiceBox.y + lastChoiceBox.height).toBeLessThanOrEqual(vp.height);
        await hostPage.screenshot({ path: path.join(scratchDir, vp.file) });
      }

      // Ne clique sur AUCUNE réponse côté Nina et ne clique PAS sur « Révéler les résultats » :
      // la page doit passer automatiquement aux résultats à l'expiration du chrono.
      await expect(hostPage.getByText(/0 % de réussite \(0\/1\)/)).toBeVisible({ timeout: 10000 });
      await expect(pTimeout.getByText('Temps écoulé')).toBeVisible({ timeout: 10000 });
      await hostPage.screenshot({ path: path.join(scratchDir, '14-reveal-auto-timeout.png') });
    } finally {
      await hostPage.setViewportSize({ width: 1366, height: 900 });
      await pTimeout.close();
    }

    expect(errors).toEqual([]);
    console.log(JSON.stringify({ ok: true, pin, errors: 0 }));
  } finally {
    fs.rmSync(quizIndicesPath, { force: true });
    fs.rmSync(quizCurseurPath, { force: true });
    fs.rmSync(quizLeaderboardPath, { force: true });
    fs.rmSync(quizTimeoutImagePath, { force: true });
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
