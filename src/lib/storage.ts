import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { v4 as uuidv4 } from 'uuid';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PhotoItem } from '../types/wishcraft';
import { validateImageFileMeta } from '../utils/wishcraftLogic';
import { auth, storage } from './firebase';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

let cachedBucketState: 'unknown' | 'available' | 'unavailable' = 'unknown';

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  return 'jpg';
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

async function compressImageFile(
  file: File,
  normalizedMime: string,
): Promise<{ blob: Blob; contentType: string; ext: string }> {
  if (normalizedMime === 'image/gif') {
    return { blob: file, contentType: 'image/gif', ext: 'gif' };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid or unreadable image file.'));
    el.src = dataUrl;
  });

  const maxDim = 1600;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  if (width <= 0 || height <= 0) {
    return { blob: file, contentType: normalizedMime, ext: extForMime(normalizedMime) };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { blob: file, contentType: normalizedMime, ext: extForMime(normalizedMime) };
  }

  ctx.drawImage(img, 0, 0, width, height);

  const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.82);
  if (webpBlob) {
    return { blob: webpBlob, contentType: 'image/webp', ext: 'webp' };
  }

  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
  if (jpegBlob) {
    return { blob: jpegBlob, contentType: 'image/jpeg', ext: 'jpg' };
  }

  return { blob: file, contentType: normalizedMime, ext: extForMime(normalizedMime) };
}

async function isFirebaseBucketAvailable(): Promise<boolean> {
  if (cachedBucketState === 'available') return true;
  if (cachedBucketState === 'unavailable') return false;

  const bucket = firebaseConfig?.storageBucket;
  if (!bucket || bucket.includes('remixed')) {
    cachedBucketState = 'unavailable';
    return false;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o`,
      { method: 'GET', signal: controller.signal },
    );
    if (res.status === 404) {
      cachedBucketState = 'unavailable';
      return false;
    }
    cachedBucketState = 'available';
    return true;
  } catch {
    cachedBucketState = 'unavailable';
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

async function uploadViaFirebaseStorage(
  ownerUid: string,
  cardId: string,
  compressed: { blob: Blob; contentType: string; ext: string },
  onProgress: (percent: number) => void,
): Promise<PhotoItem> {
  storage.maxUploadRetryTime = 5000;
  const photoId = uuidv4();
  const storagePath = `cards/${ownerUid}/${cardId}/${photoId}.${compressed.ext}`;
  const storageRef = ref(storage, storagePath);

  return new Promise<PhotoItem>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, compressed.blob, {
      contentType: compressed.contentType,
      customMetadata: { ownerUid, cardId },
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = 15 + Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 85);
          onProgress(Math.min(99, pct));
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          onProgress(100);
          resolve({
            id: photoId,
            url,
            storagePath,
            caption: '',
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not retrieve uploaded photo URL.'));
        }
      },
    );
  });
}

async function uploadViaServerApi(
  cardId: string,
  compressed: { blob: Blob; contentType: string; ext: string },
  onProgress: (percent: number) => void,
): Promise<PhotoItem> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Please sign in again to upload photographs.');
  }

  return new Promise<PhotoItem>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/uploads?cardId=${encodeURIComponent(cardId)}`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('X-Card-Id', cardId);
    xhr.setRequestHeader('Content-Type', compressed.contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = 15 + Math.round((event.loaded / event.total) * 82);
        onProgress(Math.min(98, pct));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}') as {
          id?: string;
          url?: string;
          storagePath?: string;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.id && data.url && data.storagePath) {
          onProgress(100);
          resolve({
            id: data.id,
            url: data.url,
            storagePath: data.storagePath,
            caption: '',
          });
        } else {
          reject(new Error(data.error || `Photo upload failed (${xhr.status}).`));
        }
      } catch {
        reject(new Error('Unexpected response from media upload server.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading photograph.'));
    };

    xhr.send(compressed.blob);
  });
}

export async function uploadCardPhoto(
  ownerUid: string,
  cardId: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<PhotoItem> {
  const validation = validateImageFileMeta(file.type, file.size, file.name);
  if (!validation.ok || !validation.normalizedMime) {
    throw new Error(validation.error || 'Unsupported file.');
  }

  onProgress(8);
  const compressed = await compressImageFile(file, validation.normalizedMime);
  if (compressed.blob.size > MAX_UPLOAD_BYTES) {
    throw new Error('Compressed image exceeds the 5 MB upload limit.');
  }
  onProgress(15);

  const bucketAvailable = await isFirebaseBucketAvailable();
  if (bucketAvailable) {
    try {
      return await uploadViaFirebaseStorage(ownerUid, cardId, compressed, onProgress);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const fallbackCodes = [
        'storage/unauthorized',
        'storage/object-not-found',
        'storage/bucket-not-found',
        'storage/retry-limit-exceeded',
        'storage/unknown',
      ];
      if (!fallbackCodes.includes(code)) {
        throw err instanceof Error ? err : new Error('Photo upload failed.');
      }
      cachedBucketState = 'unavailable';
    }
  }

  return uploadViaServerApi(cardId, compressed, onProgress);
}

export async function deleteCardPhoto(storagePath: string): Promise<void> {
  if (!storagePath) return;

  if (storagePath.startsWith('server:')) {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      await fetch('/api/uploads', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ storagePath }),
      });
    } catch {
      console.warn('Could not delete server media object:', storagePath);
    }
    return;
  }

  try {
    const fileRef = ref(storage, storagePath);
    await deleteObject(fileRef);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== 'storage/object-not-found') {
      console.warn('Could not delete Storage object:', storagePath);
    }
  }
}
