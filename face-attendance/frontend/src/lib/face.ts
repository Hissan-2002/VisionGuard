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

export async function detectFaces(video: HTMLVideoElement) {
  const api = await getFaceApi();
  return api.detectAllFaces(video).withFaceLandmarks().withFaceDescriptors();
}

export async function detectSingleFace(video: HTMLVideoElement) {
  const api = await getFaceApi();
  return api.detectSingleFace(video).withFaceLandmarks().withFaceDescriptor();
}
