/** Short side of a thumbnail: a third of a phone screen at 3x density. */
const THUMB_SIZE = 400;

export interface ReceivedImage {
  /** The received bytes, unchanged. */
  bytes: ArrayBuffer;
  type: string;
  name: string;
  takenAt: number;
  thumb: ArrayBuffer;
}

/** Prepares a received file for storage. Rejects when it cannot be displayed. */
export async function readImage(
  file: File,
  now: number,
): Promise<ReceivedImage> {
  // iOS and desktop browsers supply the capture date here, see design.md.
  const takenAt = file.lastModified || now;
  const thumb = await makeThumbnail(file);
  const bytes = await file.arrayBuffer();
  return { bytes, type: file.type, name: file.name, takenAt, thumb };
}

async function makeThumbnail(file: File): Promise<ArrayBuffer> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> applies the EXIF orientation and reads HEIC on Safari.
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = Math.min(1, THUMB_SIZE / Math.min(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "#fff"; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob) throw new Error("Thumbnail failed");
    return await blob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
  }
}
