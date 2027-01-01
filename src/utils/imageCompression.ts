export async function compressImageFileToDataUrl(
  file: File,
  maxWidth = 1080,
  quality = 0.78
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl || typeof document === 'undefined') {
    return rawDataUrl;
  }

  // If already compact, keep directly
  if (rawDataUrl.length <= 220_000) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl.slice(0, 420_000));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length <= 420_000 ? compressed : canvas.toDataURL('image/jpeg', 0.55));
      } catch {
        resolve(rawDataUrl.slice(0, 420_000));
      }
    };
    img.onerror = () => resolve(rawDataUrl.slice(0, 420_000));
    img.src = rawDataUrl;
  });
}
