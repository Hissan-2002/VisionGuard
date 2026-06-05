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

async function getDetectorOptions() {
  const api = await getFaceApi();
  return new api.SsdMobilenetv1Options({ minConfidence: 0.3, maxResults: 5 });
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

export function euclideanDistance(a: Float32Array | number[], b: number[]): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export function findBestMatch(
  descriptor: Float32Array,
  known: { name: string; descriptor: number[] }[],
  maxDistance = 0.6
) {
  if (!known.length) {
    return { name: "UNKNOWN", confidence: 0, matched: false };
  }

  let bestName = "UNKNOWN";
  let bestDistance = Infinity;

  for (const student of known) {
    if (!student.descriptor || student.descriptor.length < 128) continue;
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

function readBox(box: { x: number; y: number; width: number; height: number }) {
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

export async function detectAllFaces(video: HTMLVideoElement) {
  const api = await getFaceApi();
  if (!video.videoWidth || !video.videoHeight) return [];

  const options = await getDetectorOptions();
  const detections = await api
    .detectAllFaces(video, options)
    .withFaceLandmarks()
    .withFaceDescriptors();

  return detections.map((d: { detection: { box: { x: number; y: number; width: number; height: number } }; descriptor: Float32Array }) => ({
    box: readBox(d.detection.box),
    descriptor: d.descriptor,
  }));
}

export async function detectBestFace(video: HTMLVideoElement) {
  const detections = await detectAllFaces(video);
  if (!detections.length) return null;
  return detections.reduce((best: typeof detections[0], cur: typeof detections[0]) =>
    cur.box.width * cur.box.height > best.box.width * best.box.height ? cur : best
  );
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

/** Map video-space face box to canvas coords (object-cover + mirror). */
export function boxToCanvas(
  box: { x: number; y: number; width: number; height: number },
  vw: number,
  vh: number,
  cw: number,
  ch: number
) {
  const scale = Math.max(cw / vw, ch / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const offsetX = (cw - dw) / 2;
  const offsetY = (ch - dh) / 2;

  const w = box.width * scale;
  const h = box.height * scale;
  const x = cw - (box.x * scale + offsetX) - w;
  const y = box.y * scale + offsetY;

  return { x, y, width: w, height: h };
}
