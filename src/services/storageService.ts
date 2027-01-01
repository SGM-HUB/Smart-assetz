import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { SectorType } from '../types/marketplace';
import { auth, storage } from './firebase';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB per high-res asset photo

export async function uploadListingImageToStorage(
  file: File,
  sector: SectorType,
  listingId: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Sign in with your verified account before uploading listing photos.');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a valid image file (JPG, PNG, WebP).`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 10MB high-resolution upload limit.`);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `listings/${sector}/${listingId}/${current.uid}_${Date.now()}_${safeName}`;
  const storageRef = ref(storage, objectPath);

  return await new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'image/jpeg',
      customMetadata: {
        ownerId: current.uid,
        sector,
        listingId,
      },
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (err) => {
        const code = (err as { code?: string }).code || '';
        if (code === 'storage/unauthorized') {
          reject(
            new Error(
              'Upload permission denied. Sign in with an active partner account and try again.'
            )
          );
          return;
        }
        if (code === 'storage/canceled') {
          reject(new Error('Image upload was cancelled.'));
          return;
        }
        reject(new Error(err.message || 'Failed to upload image. Please retry.'));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not finalize uploaded image link.'));
        }
      }
    );
  });
}
