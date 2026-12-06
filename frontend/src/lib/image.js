const MAX_BYTES = 500 * 1024;

const toBlob = (canvas, q) => new Promise((res) => canvas.toBlob(res, "image/jpeg", q));

export async function compressToJpeg(source, w, h) {
  let scale = Math.min(1, 1280 / Math.max(w, h), 720 / Math.min(w, h));
  let best = null;
  for (let i = 0; i < 6; i++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.7, 0.6, 0.5, 0.4]) {
      best = await toBlob(canvas, q);
      if (best && best.size <= MAX_BYTES) return best;
    }
    scale *= 0.85;
  }
  return best;
}

export async function fileToCompressedBlob(file) {
  const bmp = await createImageBitmap(file);
  return compressToJpeg(bmp, bmp.width, bmp.height);
}
