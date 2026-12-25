export function jpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("JPEG encoding failed")),
      "image/jpeg",
      quality,
    );
  }).finally(() => {
    canvas.width = 0;
  });
}

export function previewJPEG(
  source: CanvasImageSource,
  width: number,
  height: number,
) {
  const scale = Math.min(1, 720 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const drawing = canvas.getContext("2d");
  if (!drawing) throw new Error("Cannot draw the photo preview");
  drawing.drawImage(source, 0, 0, canvas.width, canvas.height);
  return jpeg(canvas, 0.83);
}

export async function thumbnail(file: File) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    return await previewJPEG(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}
