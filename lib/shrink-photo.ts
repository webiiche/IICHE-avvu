/** Camera photos are often over 5 MB. This makes them small enough for the website, with no visible loss. */
export async function shrinkPhoto(file: File, longest = 2000): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('This browser cannot open the picture. Please use a JPG or PNG.');
  });
  try {
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not prepare the picture');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error('Could not prepare the picture');
    return blob;
  } finally {
    bitmap.close();
  }
}
