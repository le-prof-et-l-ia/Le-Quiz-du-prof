import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { QuizDocument } from '../types';
import { slugifier } from './textUtils';
import { validerQuizDocument } from './validation';

const EXT_PAR_MIME: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
};

const MIME_PAR_EXT: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
};

function dataUriVersBytes(dataUri: string): { mime: string; bytes: Uint8Array } | null {
  const match = dataUri.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
  if (!match) return null;
  const mime = match[1];
  const isBase64 = Boolean(match[2]);
  const payload = match[3];
  if (isBase64) {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return { mime, bytes };
  }
  return { mime, bytes: strToU8(decodeURIComponent(payload)) };
}

function bytesVersDataUri(bytes: Uint8Array, mime: string): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

function declencherTelechargement(blob: Blob, nomFichier: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exporterQuizJson(quiz: QuizDocument): void {
  const contenu = JSON.stringify(quiz, null, 2);
  const blob = new Blob([contenu], { type: 'application/json;charset=utf-8' });
  declencherTelechargement(blob, `${slugifier(quiz.titre)}.quiz.json`);
}

export function exporterQuizZip(quiz: QuizDocument): void {
  const fichiers: Record<string, Uint8Array> = {};
  const copie: QuizDocument = {
    ...quiz,
    medias: undefined,
  };

  if (quiz.medias) {
    const manifeste: Record<string, string> = {};
    for (const [id, dataUri] of Object.entries(quiz.medias)) {
      const parsed = dataUriVersBytes(dataUri);
      if (!parsed) continue;
      const ext = EXT_PAR_MIME[parsed.mime] || 'bin';
      const chemin = `medias/${id}.${ext}`;
      fichiers[chemin] = parsed.bytes;
      manifeste[id] = chemin;
    }
    if (Object.keys(manifeste).length > 0) {
      (copie as unknown as Record<string, unknown>).mediasZip = manifeste;
    }
  }

  fichiers['quiz.json'] = strToU8(JSON.stringify(copie, null, 2));
  const archive = zipSync(fichiers, { level: 6 });
  const copieArchive = new Uint8Array(archive.byteLength);
  copieArchive.set(archive);
  const blob = new Blob([copieArchive.buffer], { type: 'application/zip' });
  declencherTelechargement(blob, `${slugifier(quiz.titre)}.quiz.zip`);
}

export async function importerFichierQuiz(file: File): Promise<{ quiz?: QuizDocument; erreurs: string[] }> {
  const nom = file.name.toLowerCase();

  if (nom.endsWith('.zip')) {
    try {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const entries = unzipSync(buffer);
      const quizEntry = entries['quiz.json'];
      if (!quizEntry) {
        return { erreurs: ['L’archive ZIP ne contient pas de fichier « quiz.json ».'] };
      }
      const rawJson = JSON.parse(strFromU8(quizEntry)) as Record<string, unknown>;
      const medias: Record<string, string> = {};

      if (rawJson.medias && typeof rawJson.medias === 'object') {
        for (const [k, v] of Object.entries(rawJson.medias as Record<string, unknown>)) {
          if (typeof v === 'string' && v.startsWith('data:')) {
            medias[k] = v;
          }
        }
      }

      const mediasZip = rawJson.mediasZip as Record<string, string> | undefined;
      if (mediasZip && typeof mediasZip === 'object') {
        for (const [id, chemin] of Object.entries(mediasZip)) {
          const bytes = entries[chemin];
          if (!bytes) continue;
          const ext = chemin.split('.').pop()?.toLowerCase() || '';
          const mime = MIME_PAR_EXT[ext] || 'application/octet-stream';
          medias[id] = bytesVersDataUri(bytes, mime);
        }
      } else {
        for (const [chemin, bytes] of Object.entries(entries)) {
          if (!chemin.startsWith('medias/')) continue;
          const base = chemin.slice('medias/'.length);
          const dot = base.lastIndexOf('.');
          const id = dot > 0 ? base.slice(0, dot) : base;
          const ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
          const mime = MIME_PAR_EXT[ext] || 'application/octet-stream';
          medias[id] = bytesVersDataUri(bytes, mime);
        }
      }

      if (Object.keys(medias).length > 0) {
        rawJson.medias = medias;
      }
      return validerQuizDocument(rawJson);
    } catch (err) {
      return { erreurs: [`Impossible de lire l’archive ZIP : ${err instanceof Error ? err.message : 'fichier invalide'}`] };
    }
  }

  try {
    const texte = await file.text();
    const parsed = JSON.parse(texte);
    return validerQuizDocument(parsed);
  } catch (err) {
    return { erreurs: [`Fichier JSON invalide : ${err instanceof Error ? err.message : 'syntaxe incorrecte'}`] };
  }
}
