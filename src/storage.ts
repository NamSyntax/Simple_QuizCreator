import { readNotebook } from './format.ts';
import type { Notebook } from './study.ts';
import { samples } from './examples.ts';

export type Shelf = { revision: number; decks: Notebook[] };
const store = 'library';

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('flipmark', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close older Flipmark tabs and reload.'));
  });
}

export async function load() {
  const db = await open();
  try {
    const shelf = await new Promise<Shelf | undefined>((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).get('shelf');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (shelf === undefined) return { revision: 0, decks: samples };
    if (!Number.isSafeInteger(shelf?.revision) || !Array.isArray(shelf?.decks))
      throw new Error('The library is unreadable.');
    const decks = shelf.decks.map(readNotebook);
    if (new Set(decks.map((d) => d.id)).size !== decks.length)
      throw new Error('The library contains duplicate IDs.');
    return { revision: shelf.revision, decks };
  } finally {
    db.close();
  }
}

export async function commit(next: Shelf) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      // The comparison and write must share a transaction. A second tab can never silently win.
      const tx = db.transaction(store, 'readwrite');
      const objectStore = tx.objectStore(store);
      const request = objectStore.get('shelf');
      request.onsuccess = () => {
        if ((request.result?.revision ?? 0) !== next.revision - 1) {
          reject(
            new Error(
              'The library changed in another tab. Copy any unsaved text and reload this page.',
            ),
          );
          tx.abort();
          return;
        }
        objectStore.put(next, 'shelf');
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(tx.error ?? new Error('Save interrupted. The previous version is intact.'));
    });
  } finally {
    db.close();
  }
}
