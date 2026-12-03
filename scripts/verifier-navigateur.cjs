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

    expect(errors).toEqual([]);
    console.log(JSON.stringify({ ok: true, pin, errors: 0 }));
  } finally {
    fs.rmSync(quizIndicesPath, { force: true });
    fs.rmSync(quizCurseurPath, { force: true });
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
