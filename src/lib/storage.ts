import { QuizDocument } from '../types';
import { creerQuizDemonstration } from './demoQuiz';

const DB_NAME = 'le-quiz-du-prof-db';
const DB_VERSION = 1;
const STORE_NAME = 'quizzes';

function ouvrirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Ouverture IndexedDB impossible.'));
  });
}

export async function listerQuizzes(): Promise<QuizDocument[]> {
  const db = await ouvrirDb();
  const liste = await new Promise<QuizDocument[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as QuizDocument[]) || []);
    req.onerror = () => reject(req.error || new Error('Lecture impossible.'));
  });

  if (liste.length === 0) {
    const demo = creerQuizDemonstration();
    await sauvegarderQuiz(demo);
    return [demo];
  }

  return liste.sort((a, b) => (b.modifieLe || '').localeCompare(a.modifieLe || ''));
}

export async function sauvegarderQuiz(quiz: QuizDocument): Promise<QuizDocument> {
  const misAJour: QuizDocument = {
    ...quiz,
    modifieLe: new Date().toISOString(),
  };
  const db = await ouvrirDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(misAJour);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Enregistrement impossible.'));
  });
  return misAJour;
}

export async function supprimerQuiz(id: string): Promise<void> {
  const db = await ouvrirDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Suppression impossible.'));
  });
}
