# Le Quiz du prof

Application de quiz ludique en direct pour la classe de langue, conçue pour une trentaine d’apprenants et capable de tenir des pics jusqu’à **200 participants simultanés**. Aucun compte étudiant n’est requis : les participants rejoignent simplement avec un code PIN à 6 chiffres ou un QR code projeté au tableau.

Auteur : **David — Le Prof et l’IA**.

## Fonctionnalités principales

- **16 formats de questions** :
  - *Classiques de rapidité* : QCM à réponse unique, QCM à réponses multiples (barème partiel configurable), Duel binaire (Vrai / Faux ou personnalisé).
  - *Manipulation et association* : Remise en ordre chronologique ou logique, Association par paires, Tri par catégories.
  - *Saisie et texte à trous* : Réponse texte courte tolérante (casse, accents, fautes de frappe), Phrase à trous (menus ou étiquettes), Lettres ou syllabes mélangées, Chasse à la faute.
  - *Visuel, chiffré et sonore* : Épingle sur image, Curseur / estimation numérique (validation automatique à la fin du temps imparti), Révélation progressive (image tuile par tuile ou 3 indices), Écoute audio (fichier MP3 ou synthèse vocale) avec verrouillage pendant l’écoute.
  - *Respiration sans points* : Sondage en direct, Nuage de mots avec modération instantanée au tableau.
- **Mécaniques de jeu** : mode individuel ou par équipes (2 à 8 équipes classées à la moyenne), manche points doublés (`×2`), manche pari (*Prudent* / *Quitte ou double*), bonus de série, podium final avec trois mentions ludiques et ambiance sonore adaptative.
- **Éditeur visuel intégré** : aperçu interactif sur smartphone, compression automatique des images en WebP, stockage local dans le navigateur (IndexedDB) et import/export portable en `.quiz.json` ou `.quiz.zip` (images et audio inclus).
- **Génération assistée par IA** : constructeur de prompt prêt à coller dans ChatGPT, Claude ou Gemini selon le niveau CECRL et les formats souhaités.

## Architecture technique

- **Interface navigateur** : React 19, TypeScript, Tailwind CSS v4, Vite 8 (hébergeable en statique dans un sous-dossier grâce à `base: './'`).
- **Serveur temps réel** : Cloudflare Worker + SQLite Durable Object (`QuizRoom`) avec WebSocket Hibernation API.

## Installation et essai en local

Prérequis : Node.js 22+ et un navigateur récent.

1. Installez les dépendances :
   ```bash
   npm install
   ```
2. Créez le fichier local `worker/.dev.vars` (ignoré par Git) avec le code enseignant de votre choix :
   ```ini
   TEACHER_CODE=votre-code-enseignant
   ```
3. Lancez conjointement le Worker local (port `8787`) et l’interface Vite (port `3005`, accessible sur le réseau Wi-Fi local pour tester avec un téléphone) :
   ```bash
   npm run dev:complet
   ```

## Déploiement en production

1. Déployez le Worker Cloudflare et enregistrez votre code enseignant comme secret chiffré :
   ```bash
   npx wrangler deploy --config worker/wrangler.jsonc
   npx wrangler secret put TEACHER_CODE --config worker/wrangler.jsonc
   ```
2. Renseignez l’URL publique de votre Worker dans un fichier local `.env.production.local` (ignoré par Git, d’après `.env.example`) :
   ```ini
   VITE_DEFAULT_SERVER_URL=https://votre-worker.workers.dev
   ```
3. Construisez la version statique (`dist/`) :
   ```bash
   npm run build
   ```
   Le contenu de `dist/` peut ensuite être hébergé sur tout serveur web statique (Apache, Nginx, hébergement mutualisé…).
