"use client";

import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from "react";
import {
  loadFaceModels,
  detectAllFaces,
  captureDescriptorWithRetry,
  findBestMatch,
} from "@/lib/face";
import type { KnownStudent } from "@/lib/db";

export interface DetectedFace {
  name: string;
  box: { x: number; y: number; width: number; height: number };
  marked: boolean;
  confidence: number;
}

export interface CameraFeedHandle {
  captureDescriptor: () => Promise<Float32Array | null>;
  restartCamera: () => void;
  isReady: () => boolean;
}

interface CameraFeedProps {
  knownStudents: KnownStudent[];
  scanPaused?: boolean;
  onRecognized?: (name: string) => Promise<void>;
  onCameraError?: (message: string) => void;
  onCameraReady?: () => void;
  onModelsReady?: () => void;
  className?: string;
}

const RECOGNIZE_INTERVAL_MS = 2000;

const CameraFeed = forwardRef<CameraFeedHandle, CameraFeedProps>(function CameraFeed(
  { knownStudents, scanPaused = false, onRecognized, onCameraError, onCameraReady, onModelsReady, className },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizingRef = useRef(false);
  const modelsReadyRef = useRef(false);
  const knownRef = useRef(knownStudents);
  const onRecognizedRef = useRef(onRecognized);
  const facesRef = useRef<DetectedFace[]>([]);
  const scanPausedRef = useRef(scanPaused);
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [cameraReady, setCameraReady] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);

  useEffect(() => { knownRef.current = knownStudents; }, [knownStudents]);
  useEffect(() => { onRecognizedRef.current = onRecognized; }, [onRecognized]);
  useEffect(() => { scanPausedRef.current = scanPaused; }, [scanPaused]);
  useEffect(() => { facesRef.current = faces; }, [faces]);

  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      setCameraReady(true);
      onCameraReady?.();
    } catch {
      setCameraReady(false);
      onCameraError?.("Camera access denied. Allow camera permission and reload.");
    }
  }, [onCameraError, onCameraReady]);

  const captureDescriptor = useCallback(async (): Promise<Float32Array | null> => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !modelsReadyRef.current) return null;
    return captureDescriptorWithRetry(video);
  }, []);

  useImperativeHandle(ref, () => ({
    captureDescriptor,
    restartCamera: startCamera,
    isReady: () => cameraReady && modelsReadyRef.current,
  }));

  useEffect(() => {
    loadFaceModels()
      .then(() => {
        modelsReadyRef.current = true;
        setModelsReady(true);
        onModelsReady?.();
      })
      .catch(() => onCameraError?.("Failed to load face recognition models."));
  }, [onCameraError, onModelsReady]);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  useEffect(() => {
    if (!cameraReady || !modelsReady) return;

    const interval = setInterval(async () => {
      if (recognizingRef.current || scanPausedRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      recognizingRef.current = true;
      try {
        const detections = await detectAllFaces(video);
        const results: DetectedFace[] = [];

        for (const det of detections) {
          const match = findBestMatch(det.descriptor, knownRef.current);
          const box = det.detection.box;

          if (match.matched && onRecognizedRef.current) {
            onRecognizedRef.current(match.name).catch(() => {});
          }

          results.push({
            name: match.name,
            box: { x: box.x, y: box.y, width: box.width, height: box.height },
            marked: match.matched,
            confidence: match.confidence,
          });
        }

        setFaces(results);
      } catch {
        // Skip frame on transient errors
      } finally {
        recognizingRef.current = false;
      }
    }, RECOGNIZE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [cameraReady, modelsReady]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    let animId = 0;
    let lastW = 0;
    let lastH = 0;

    const draw = () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const displayW = video.clientWidth;
      const displayH = video.clientHeight;

      if (vw && vh && displayW && displayH) {
        if (displayW !== lastW || displayH !== lastH) {
          canvas.width = displayW;
          canvas.height = displayH;
          lastW = displayW;
          lastH = displayH;
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, displayW, displayH);
          const scaleX = displayW / vw;
          const scaleY = displayH / vh;

          for (const face of facesRef.current) {
            const w = face.box.width * scaleX;
            const h = face.box.height * scaleY;
            const x = displayW - (face.box.x + face.box.width) * scaleX;
            const y = face.box.y * scaleY;
            const known = face.name !== "UNKNOWN";

            ctx.strokeStyle = known ? "#22c55e" : "#ef4444";
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, w, h);

            ctx.fillStyle = known ? "rgba(34,197,94,0.85)" : "rgba(239,68,68,0.85)";
            ctx.font = "bold 12px sans-serif";
            const label = known ? face.name : "UNKNOWN";
            const tw = ctx.measureText(label).width;
            ctx.fillRect(x, y - 18, tw + 8, 18);
            ctx.fillStyle = "#fff";
            ctx.fillText(label, x + 4, y - 5);
          }
        }
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className={`relative bg-black overflow-hidden ${className ?? ""}`}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full aspect-video object-cover -scale-x-100"
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none -scale-x-100"
      />
      {!modelsReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs text-gray-300">
          Loading face models…
        </div>
      )}
    </div>
  );
});

export default CameraFeed;
