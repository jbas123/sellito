"use client";

import { useEffect, useEffectEvent, useRef } from "react";

// The camera: shows the video and reads QR codes from it.
// Android's Chrome can read QRs by itself (BarcodeDetector). On phones
// that can't (iPhone), we use the jsQR library.

type Detector = { detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

type Reader = (video: HTMLVideoElement) => Promise<string | null>;

async function nativeReader(): Promise<Reader | null> {
  const Class = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  try {
    if (!Class || !(await Class.getSupportedFormats()).includes("qr_code")) return null;
    const detector = new Class({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

async function libraryReader(): Promise<Reader> {
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (video) => {
    // The whole picture, but smaller: enough to read a QR, and fast.
    const scale = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.drawImage(video, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    return jsQR(pixels.data, width, height, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

const READ_EVERY_MS = 120;

export function Camera({ reading, onCode, onBlocked }: {
  reading: boolean;               // false while another screen is on top
  onCode: (text: string) => void;
  onBlocked: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const code = useEffectEvent((text: string) => { if (reading) onCode(text); });
  const isReading = useEffectEvent(() => reading);
  const blocked = useEffectEvent(onBlocked);

  useEffect(() => {
    const video = videoRef.current!;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let starting = false;

    async function start() {
      if (starting || stopped) return;
      starting = true;
      try {
        // Without https, browsers don't even offer the camera.
        if (!navigator.mediaDevices) throw new Error("no camera");
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (stopped) return next.getTracks().forEach((t) => t.stop());
        stream = next;
        video.srcObject = next;
        // play() can be interrupted when the page is hidden; not a problem.
        await video.play().catch(() => {});
      } catch {
        if (!stopped) blocked();
      } finally {
        starting = false;
      }
    }

    async function readLoop() {
      let read = (await nativeReader()) ?? (await libraryReader());
      const tick = async () => {
        if (stopped) return;
        if (isReading() && video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth > 0) {
          try {
            const text = await read(video);
            if (text && !stopped) code(text);
          } catch {
            // Some Androids have the detector but it doesn't work.
            read = await libraryReader();
          }
        }
        timer = setTimeout(tick, READ_EVERY_MS);
      };
      tick();
    }

    // Phones turn the camera off when the screen is locked: turn it on again.
    const onVisible = () => {
      const track = stream?.getVideoTracks()[0];
      if (document.visibilityState !== "visible" || !stream) return;
      if (!track || track.readyState === "ended" || track.muted) {
        stream.getTracks().forEach((t) => t.stop());
        start();
      } else {
        video.play().catch(() => {});
      }
    };

    start();
    readLoop();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return <video ref={videoRef} playsInline muted aria-label="Cámara" className="absolute inset-0 size-full object-cover" />;
}
