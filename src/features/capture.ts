import { jpeg, previewJPEG } from "./images.ts";

type Facing = "environment" | "user";

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

export function createCaptureSession(video: HTMLVideoElement) {
  let stopped = false;
  let takingPhoto = false;
  let stream: MediaStream | undefined;
  let preview: string | undefined;

  return {
    async start(facing: Facing) {
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 4096 },
          height: { ideal: 3072 },
        },
        audio: false,
      });
      if (stopped) {
        stopTracks(acquired);
        return false;
      }
      stream = acquired;
      video.srcObject = acquired;
      await video.play();
      return !stopped;
    },
    stop() {
      stopped = true;
      if (stream) {
        stopTracks(stream);
        video.srcObject = null;
        stream = undefined;
      }
      if (preview) {
        URL.revokeObjectURL(preview);
        preview = undefined;
      }
    },
    showPreview(image: HTMLImageElement, thumb: Blob) {
      if (stopped) return;
      if (preview) URL.revokeObjectURL(preview);
      preview = URL.createObjectURL(thumb);
      image.src = preview;
    },
    async take(
      includePreview: boolean,
      save: (file: File, thumbnail: Blob | undefined) => Promise<void>,
    ) {
      if (stopped || takingPhoto || !stream) return;
      takingPhoto = true;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const drawing = canvas.getContext("2d");
        if (!drawing || !canvas.width || !canvas.height)
          throw new Error("No camera frame available");
        drawing.drawImage(video, 0, 0);
        // Draw both sizes from the same frame before either encoder releases its canvas.
        const [bytes, thumbnail] = await Promise.all([
          jpeg(canvas, 0.96),
          includePreview
            ? previewJPEG(canvas, canvas.width, canvas.height)
            : undefined,
        ]);
        const file = new File([bytes], "Lumos-" + Date.now() + ".jpg", {
          type: "image/jpeg",
        });
        await save(file, thumbnail);
      } finally {
        takingPhoto = false;
      }
    },
  };
}
