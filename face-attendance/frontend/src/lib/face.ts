const MODEL_URL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model";

let modelsLoaded = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let faceapi: any = null;

async function getFaceApi() {
  if (!faceapi) {
    faceapi = await import("@vladmandic/face-api");
  }
  return faceapi;
}

function videoToCanvas(video: HTMLVideoElement): HTMLCanvasElement | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);
  return canvas;
}

async function getDetectorOptions() {
  const api = await getFaceApi();
  return new api.SsdMobilenetv1Options({ minConfidence: 0.35, maxResults: 3 });
}

export async function loadFaceModels(): Promise<void> {
  if (modelsLoaded) return;
  const api = await getFaceApi();
  await Promise.all([
    api.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
    api.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
    api.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
  ]);
  modelsLoaded = true;
}

export function areModelsLoaded(): boolean {
  return modelsLoaded;
}

export function euclideanDistance(a: Float32Array | number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export function findBestMatch(
  descriptor: Float32Array,
  known: { name: string; descriptor: number[] }[],
  maxDistance = 0.55
) {
  let bestName = "UNKNOWN";
  let bestDistance = Infinity;

  for (const student of known) {
    const dist = euclideanDistance(descriptor, student.descriptor);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestName = student.name;
    }
  }

  if (bestDistance <= maxDistance) {
    return { name: bestName, confidence: 1 - bestDistance, matched: true };
  }
  return { name: "UNKNOWN", confidence: 0, matched: false };
}

export async function detectBestFace(video: HTMLVideoElement) {
  const api = await getFaceApi();
  const canvas = videoToCanvas(video);
  if (!canvas) return null;

  const options = await getDetectorOptions();
  const detections = await api
    .detectAllFaces(canvas, options)
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (!detections.length) return null;

  return detections.reduce((best: typeof detections[0], cur: typeof detections[0]) =>
    cur.detection.box.area > best.detection.box.area ? cur : best
  );
}

export async function detectAllFaces(video: HTMLVideoElement) {
  const api = await getFaceApi();
  const canvas = videoToCanvas(video);
  if (!canvas) return [];

  const options = await getDetectorOptions();
  return api.detectAllFaces(canvas, options).withFaceLandmarks().withFaceDescriptors();
}

export async function captureDescriptorWithRetry(
  video: HTMLVideoElement,
  attempts = 4,
  delayMs = 400
): Promise<Float32Array | null> {
  for (let i = 0; i < attempts; i++) {
    const face = await detectBestFace(video);
    if (face?.descriptor) return face.descriptor;
    if (i < attempts - 1) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return null;
}
