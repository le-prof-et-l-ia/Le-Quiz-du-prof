import { QuizDocument } from '../types';
import { creerId } from './textUtils';

/** Compresse une image locale en WebP léger (max 900 px) pour un envoi fluide à 200 joueurs. */
export async function compresserImageEnDataUri(file: File, maxDimension = 900, qualite = 0.78): Promise<string> {
  if (file.type === 'image/svg+xml') {
    return lireFichierEnDataUri(file);
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de lire ce fichier image.'));
      image.src = bitmapUrl;
    });

    const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const largeur = Math.max(1, Math.round(img.width * ratio));
    const hauteur = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = largeur;
    canvas.height = hauteur;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return lireFichierEnDataUri(file);
    }
    ctx.drawImage(img, 0, 0, largeur, hauteur);

    const webp = canvas.toDataURL('image/webp', qualite);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', qualite);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function lireFichierEnDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Lecture du fichier impossible.'));
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier.'));
    reader.readAsDataURL(file);
  });
}

export function enregistrerMediaDansQuiz(
  quiz: QuizDocument,
  dataUri: string
): { mediaRef: string; medias: Record<string, string> } {
  const id = creerId('m');
  const medias = { ...(quiz.medias ?? {}), [id]: dataUri };
  return { mediaRef: `media:${id}`, medias };
}

export function resoudreMediaSrc(ref: string | undefined, medias?: Record<string, string>): string | undefined {
  if (!ref) return undefined;
  if (ref.startsWith('media:')) {
    const key = ref.slice('media:'.length);
    return medias?.[key];
  }
  return ref;
}

export function lireSyntheseVocale(texte: string, langue = 'fr-FR', vitesse = 1): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(texte);
      utterance.lang = langue;
      utterance.rate = vitesse;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

export function arreterSyntheseVocale(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}
