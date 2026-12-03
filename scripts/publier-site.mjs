// Copie la version construite (dist/) dans un sous-dossier cible d'un site statique.
// Usage : npm.cmd run build && node scripts/publier-site.mjs "<dossier du site>" "<sous-dossier>"
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const site = process.argv[2];
const sousDossier = process.argv[3] || process.env.SITE_SUBDIR;
if (!site || !sousDossier) {
  console.error('Indiquez le dossier du site et le sous-dossier : node scripts/publier-site.mjs "<dossier du site>" "<sous-dossier>"');
  process.exit(1);
}
const source = resolve('dist');
const cible = join(resolve(site), 'dist', sousDossier);
if (!existsSync(join(source, 'index.html'))) {
  console.error('dist/index.html introuvable : lancez d’abord npm.cmd run build.');
  process.exit(1);
}
if (!existsSync(join(resolve(site), 'outils', 'seo.py'))) {
  console.error(`${site} ne ressemble pas au dossier du site (outils/seo.py introuvable).`);
  process.exit(1);
}

rmSync(cible, { recursive: true, force: true });
mkdirSync(cible, { recursive: true });
cpSync(source, cible, { recursive: true });
console.log(`Application copiée dans ${cible}`);
