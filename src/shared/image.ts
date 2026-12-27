function dimensions(width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const;
}

export async function resizeImage(blob: Blob, edge = 1536, type = 'image/jpeg') {
  const quality = 0.82;
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    const image = new Image();
    image.src = URL.createObjectURL(blob);
    try {
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = dimensions(image.naturalWidth, image.naturalHeight, edge);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL(type, quality);
    } finally {
      URL.revokeObjectURL(image.src);
    }
  }
  const bitmap = await createImageBitmap(blob);
  try {
    const [width, height] = dimensions(bitmap.width, bitmap.height, edge);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const compressed = await canvas.convertToBlob({ type, quality });
    const bytes = new Uint8Array(await compressed.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return `data:${compressed.type};base64,${btoa(binary)}`;
  } finally {
    bitmap.close();
  }
}
