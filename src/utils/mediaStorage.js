import { API_BASE, apiRequest, getAuthToken, isApiConfigured, unwrapData } from "../services/api";

const DB = "teacher_hub_media";
const STORE = "media";

function openDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readLocalMedia(key) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveMedia(file) {
  if (isApiConfigured && getAuthToken()) {
    const form = new FormData();
    form.append("file", file);
    const payload = unwrapData(await apiRequest("/teacher/media", {
      method: "POST",
      body: form,
    }));
    const media = payload?.media || payload?.file || payload;
    const mediaId = media?.id || media?.media_id;
    if (!mediaId) throw new Error("The media upload response did not include a media ID.");
    return {
      id: String(mediaId),
      name: media.name || file.name,
      type: media.mime_type || media.type || file.type,
      storageKey: String(mediaId),
      remote: true,
      url: media.url || media.public_url || null,
    };
  }

  const db = await openDB();
  const id = `media_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ id, name: file.name, type: file.type, blob: file });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
  return { id, name: file.name, type: file.type, storageKey: id };
}

export async function getMedia(key) {
  const local = await readLocalMedia(key).catch(() => null);
  if (local) return local;

  if (isApiConfigured && getAuthToken()) {
    const response = await fetch(`${API_BASE}/teacher/media/${encodeURIComponent(key)}/download`, {
      headers: { Authorization: `Bearer ${getAuthToken()}`, Accept: "*/*" },
    });
    if (!response.ok) throw new Error(`Could not download media (${response.status}).`);
    return { id: key, blob: await response.blob() };
  }
  return null;
}

export async function deleteMedia(key) {
  if (!key) return;
  const local = await readLocalMedia(key).catch(() => null);
  if (local) {
    const db = await openDB();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
    return;
  }
  if (isApiConfigured && getAuthToken()) {
    await apiRequest(`/teacher/media/${encodeURIComponent(key)}`, { method: "DELETE" });
  }
}
