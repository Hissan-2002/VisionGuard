"use client";

import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from "react";
import { apiFetch } from "@/lib/api";

export interface DetectedFace {
  name: string;
  box: [number, number, number, number];
  marked: boolean;
  confidence: number;
}

export interface CameraFeedHandle {
  captureFrame: () => Promise<Blob | null>;
  restartCamera: () => void;
}

interface CameraFeedProps {
  onFacesDetected?: (faces: DetectedFace[]) => void;
  onCameraError?: (message: string) => void;
  onCameraReady?: () => void;
  className?: string;
}

const RECOGNIZE_INTERVAL_MS = 1500;

const CameraFeed = forwardRef<CameraFeedHandle, CameraFeedProps>(function CameraFeed(
  { onFacesDetected, onCameraError, onCameraReady, className },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizingRef = useRef(false);
  const [faces, setFaces] = useState<DetectedFace[]>([]);
  const [cameraReady, setCameraReady] = useState(false);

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
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      onCameraReady?.();
    } catch {
      setCameraReady(false);
      onCameraError?.("Camera access denied. Allow camera permission and reload.");
    }
  }, [onCameraError, onCameraReady]);

  const captureFrameBlob = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return null;

    const canvas = document.createElement("canvas");
    const scale = 0.75;
    canvas.width = Math.floor(video.videoWidth * scale);
    canvas.height = Math.floor(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85));
  }, []);

  useImperativeHandle(ref, () => ({
    captureFrame: captureFrameBlob,
    restartCamera: startCamera,
  }));

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  useEffect(() => {
    if (!cameraReady) return;

    const interval = setInterval(async () => {
      if (recognizingRef.current) return;
      recognizingRef.current = true;

      try {
        const blob = await captureFrameBlob();
        if (!blob) return;

        const form = new FormData();
        form.append("file", blob, "frame.jpg");

        const res = await apiFetch("/recognize", { method: "POST", body: form });
        if (!res.ok) return;

        const data = await res.json();
        const detected: DetectedFace[] = data.faces ?? [];
        setFaces(detected);
        onFacesDetected?.(detected);
      } catch {
        // Backend may be temporarily unavailable during recognition ticks
      } finally {
        recognizingRef.current = false;
      }
    }, RECOGNIZE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [cameraReady, captureFrameBlob, onFacesDetected]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const draw = () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) {
        requestAnimationFrame(draw);
        return;
      }

      const displayW = video.clientWidth;
      const displayH = video.clientHeight;
      canvas.width = displayW;
      canvas.height = displayH;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, displayW, displayH);

      const scaleX = displayW / vw;
      const scaleY = displayH / vh;

      for (const face of faces) {
        const [top, right, bottom, left] = face.box;
        const w = (right - left) * scaleX;
        const h = (bottom - top) * scaleY;
        const x = displayW - right * scaleX;
        const y = top * scaleY;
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

      requestAnimationFrame(draw);
    };

    const id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [faces]);

  return (
    <div className={`relative bg-black ${className ?? ""}`}>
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
    </div>
  );
});

export default CameraFeed;
