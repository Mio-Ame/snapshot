const DB_NAME = 'snapshot-persona-trash';
const DB_VERSION = 1;
const STORE_NAME = 'avatars';

let databasePromise;

function openDatabase() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('当前浏览器不支持本地回收站头像存储'));
      return;
    }
    const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'avatarId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开回收站头像存储'));
  }).catch(error => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

export async function saveTrashAvatar(avatarId, blob) {
  const key = String(avatarId || '').trim();
  if (!key || !blob || typeof blob.size !== 'number' || blob.size <= 0) {
    throw new Error('缺少可恢复的 User 头像数据');
  }
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put({ avatarId: key, blob, savedAt: Date.now() });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('保存回收站头像失败'));
    transaction.onabort = () => reject(transaction.error || new Error('保存回收站头像失败'));
  });
}

export async function loadTrashAvatar(avatarId) {
  const key = String(avatarId || '').trim();
  if (!key) return null;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result?.blob || null);
    request.onerror = () => reject(request.error || new Error('读取回收站头像失败'));
  });
}

export async function deleteTrashAvatar(avatarId) {
  const key = String(avatarId || '').trim();
  if (!key) return;
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('清理回收站头像失败'));
    transaction.onabort = () => reject(transaction.error || new Error('清理回收站头像失败'));
  });
}
