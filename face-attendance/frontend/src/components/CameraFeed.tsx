"use client";

import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from "react";
import {
  loadFaceModels,
  detectAllFaces,
  captureDescriptorWithRetry,
  findBestMatch,
  boxToCanvas,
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
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizingRef = useRef(false);
  const modelsReadyRef = useRef(false);
  const cameraReadyRef = useRef(false);
  const knownRef = useRef(knownStudents);
  const onRecognizedRef = useRef(onRecognized);
  const onCameraErrorRef = useRef(onCameraError);
  const onCameraReadyRef = useRef(onCameraReady);
  const onModelsReadyRef = useRef(onModelsReady);
  const facesRef = useRef<DetectedFace[]>([]);
  const scanPausedRef = useRef(scanPaused);
  const [modelsReady, setModelsReady] = useState(false);
  const [scanStatus, setScanStatus] = useState("Starting…");

  useEffect(() => { knownRef.current = knownStudents; }, [knownStudents]);
  useEffect(() => { onRecognizedRef.current = onRecognized; }, [onRecognized]);
  useEffect(() => { scanPausedRef.current = scanPaused; }, [scanPaused]);
  useEffect(() => { onCameraErrorRef.current = onCameraError; }, [onCameraError]);
  useEffect(() => { onCameraReadyRef.current = onCameraReady; }, [onCameraReady]);
  useEffect(() => { onModelsReadyRef.current = onModelsReady; }, [onModelsReady]);

  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.onloadeddata = () => {
          cameraReadyRef.current = true;
          setScanStatus("Scanning…");
        };
        await video.play();
      }
      onCameraReadyRef.current?.();
    } catch {
      cameraReadyRef.current = false;
      setScanStatus("Camera denied");
      onCameraErrorRef.current?.("Camera access denied. Allow camera permission and reload.");
    }
  }, []);

  const captureDescriptor = useCallback(async (): Promise<Float32Array | null> => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !modelsReadyRef.current) return null;
    return captureDescriptorWithRetry(video);
  }, []);

  useImperativeHandle(ref, () => ({
    captureDescriptor,
    restartCamera: startCamera,
    isReady: () => cameraReadyRef.current && modelsReadyRef.current,
  }));

  useEffect(() => {
    loadFaceModels()
      .then(() => {
        modelsReadyRef.current = true;
        setModelsReady(true);
        setScanStatus("Scanning…");
        onModelsReadyRef.current?.();
      })
      .catch(() => {
        setScanStatus("Model load failed");
        onCameraErrorRef.current?.("Failed to load face recognition models.");
      });
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  // Face scan loop
  useEffect(() => {
    if (!modelsReady) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleNext = (delay = RECOGNIZE_INTERVAL_MS) => {
      if (!cancelled) timeoutId = setTimeout(runScan, delay);
    };

    const runScan = async () => {
      if (cancelled) return;

      if (!recognizingRef.current && !scanPausedRef.current) {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0 && cameraReadyRef.current) {
          recognizingRef.current = true;
          try {
            const detections = await detectAllFaces(video);
            const results: DetectedFace[] = [];

            for (const det of detections) {
              const match = findBestMatch(det.descriptor, knownRef.current);

              if (match.matched && onRecognizedRef.current) {
                onRecognizedRef.current(match.name).catch(() => {});
              }

              results.push({
                name: match.name,
                box: det.box,
                marked: match.matched,
                confidence: match.confidence,
              });
            }

            facesRef.current = results;
            setScanStatus(results.length > 0 ? `${results.length} face(s) detected` : "Scanning…");
          } catch {
            setScanStatus("Scan error — retrying…");
          } finally {
            recognizingRef.current = false;
          }
        }
      }

      scheduleNext();
    };

    scheduleNext(600);
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [modelsReady]);

  // Draw video + boxes on single canvas
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!video || !canvas || !container) return;

    let animId = 0;

    const draw = () => {
      const cw = container.clientWidth;
      const ch = Math.round(cw * (9 / 16));
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      if (cw > 0 && ch > 0) {
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw;
          canvas.height = ch;
        }

        const ctx = canvas.getContext("2d");
        if (ctx && vw > 0 && vh > 0) {
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, cw, ch);

          const scale = Math.max(cw / vw, ch / vh);
          const dw = vw * scale;
          const dh = vh * scale;
          const dx = (cw - dw) / 2;
          const dy = (ch - dh) / 2;

          ctx.save();
          ctx.translate(cw, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, -dx - dw, dy, dw, dh);
          ctx.restore();

          for (const face of facesRef.current) {
            const b = boxToCanvas(face.box, vw, vh, cw, ch);
            const known = face.name !== "UNKNOWN";

            ctx.strokeStyle = known ? "#22c55e" : "#ef4444";
            ctx.lineWidth = 2;
            ctx.strokeRect(b.x, b.y, b.width, b.height);

            const label = known ? face.name : "UNKNOWN";
            ctx.font = "bold 13px sans-serif";
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = known ? "rgba(34,197,94,0.9)" : "rgba(239,68,68,0.9)";
            ctx.fillRect(b.x, b.y - 20, tw + 10, 20);
            ctx.fillStyle = "#fff";
            ctx.fillText(label, b.x + 5, b.y - 5);
          }
        }
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div ref={containerRef} className={`relative bg-black overflow-hidden aspect-video ${className ?? ""}`}>
      <video ref={videoRef} autoPlay playsInline muted className="hidden" />
      <canvas ref={canvasRef} className="w-full h-full block" />
      {!modelsReady && (
        <div className="absolute top-2 right-2 z-10 px-2 py-1 rounded-lg bg-black/70 text-[10px] text-gray-300">
          Loading models…
        </div>
      )}
      <div className="absolute bottom-2 left-2 z-10 text-[10px] text-gray-300 bg-black/50 px-2 py-0.5 rounded">
        {scanStatus}
      </div>
    </div>
  );
});

export default CameraFeed;
