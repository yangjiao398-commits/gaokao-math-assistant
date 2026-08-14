import type { ImportedPaper } from "./types";

const DB_NAME = "gaokao-math-imported-bank";
const DB_VERSION = 1;
const STORE = "papers";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("打开题库数据库失败"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("题库事务失败"));
    tx.onabort = () => reject(tx.error ?? new Error("题库事务中止"));
  });
}

export async function listImportedPapers(): Promise<ImportedPaper[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const store = tx.objectStore(STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const papers = (req.result as ImportedPaper[]).sort((a, b) =>
        b.importedAt.localeCompare(a.importedAt),
      );
      resolve(papers);
    };
    req.onerror = () => reject(req.error ?? new Error("读取题库失败"));
  });
}

export async function saveImportedPaper(paper: ImportedPaper): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(paper);
  await txDone(tx);
}

export async function deleteImportedPaper(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
}

export async function getImportedPaper(id: string): Promise<ImportedPaper | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result as ImportedPaper | undefined);
    req.onerror = () => reject(req.error ?? new Error("读取试卷失败"));
  });
}
