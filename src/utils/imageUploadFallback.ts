/**
 * Compresses a browser image File into a JPEG Data URL under Firestore's 450KB field limit
 * so uploads succeed seamlessly even when Firebase Storage CORS or bucket permissions are not yet enabled.
 */
export async function compressImageToSafeDataUrl(
  file: File,
  maxDimension = 960,
  maxBytes = 140_000
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.width || 800) * scale));
    canvas.height = Math.max(1, Math.round((img.height || 600) * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processor unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > maxBytes && quality > 0.35) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 430_000) {
      canvas.width = Math.max(1, Math.round(canvas.width * 0.75));
      canvas.height = Math.max(1, Math.round(canvas.height * 0.75));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
