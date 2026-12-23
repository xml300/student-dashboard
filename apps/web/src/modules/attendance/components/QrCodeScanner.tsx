import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertCircle,
  Camera,
  CameraOff,
  Loader2,
  QrCode,
  SwitchCamera,
} from "lucide-react";

interface QrCodeScannerProps {
  disabled?: boolean;
  submitting?: boolean;
  onScan: (rawValue: string) => void;
}

const SCAN_INTERVAL_MS = 150;

export default function QrCodeScanner({
  disabled = false,
  submitting = false,
  onScan,
}: QrCodeScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodeAtRef = useRef<number>(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
    setStarting(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      if (disabled) return;

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Camera access is unavailable. Use a supported browser over a secure (HTTPS) connection."
        );
        return;
      }

      stopCamera();
      setCameraError(null);
      setStarting(true);

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;

        if (navigator.mediaDevices.enumerateDevices) {
          navigator.mediaDevices
            .enumerateDevices()
            .then((devices) => {
              const videoInputs = devices.filter((d) => d.kind === "videoinput");
              setHasMultipleCameras(videoInputs.length > 1);
            })
            .catch(() => {});
        }

        setScanning(true);
        setStarting(false);
      } catch (err) {
        stopCamera();
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission was denied. Allow camera access in your browser settings and try again."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("No camera was detected on this device.");
        } else if (name === "NotReadableError") {
          setCameraError(
            "Your camera is currently in use by another application."
          );
        } else {
          setCameraError(
            err instanceof Error
              ? err.message
              : "Could not start the camera. Please try again."
          );
        }
      }
    },
    [disabled, stopCamera]
  );

  // Attach active MediaStream to <video> and run QR decode loop
  useEffect(() => {
    if (!scanning || !streamRef.current) return;

    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    video.srcObject = streamRef.current;

    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = (now: number) => {
      if (cancelled) return;

      if (
        ctx &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        now - lastDecodeAtRef.current >= SCAN_INTERVAL_MS
      ) {
        lastDecodeAtRef.current = now;
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });

        if (result?.data) {
          stopCamera();
          onScanRef.current(result.data);
          return;
        }
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    video
      .play()
      .then(() => {
        if (!cancelled) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      })
      .catch(() => {
        if (!cancelled) {
          stopCamera();
          setCameraError("Unable to start video playback from camera.");
        }
      });

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scanning, stopCamera]);

  // Stop camera if disabled or on unmount
  useEffect(() => {
    if (disabled) {
      stopCamera();
    }
  }, [disabled, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleToggleCamera = () => {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    if (scanning) {
      startCamera(nextMode);
    }
  };

  return (
    <div className="space-y-3">
      {cameraError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[6px] border border-status-absent/30 bg-status-absent-soft px-3.5 py-2.5 text-xs text-status-absent"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{cameraError}</span>
        </div>
      )}

      {scanning ? (
        <div className="space-y-3">
          <div className="relative aspect-square max-h-[340px] w-full overflow-hidden rounded-[8px] border border-border bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />

            {/* Viewfinder reticle */}
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              aria-hidden="true"
            >
              <div className="relative h-52 w-52 sm:h-56 sm:w-56">
                <span className="absolute top-0 left-0 h-7 w-7 border-t-3 border-l-3 border-white rounded-tl-[6px]" />
                <span className="absolute top-0 right-0 h-7 w-7 border-t-3 border-r-3 border-white rounded-tr-[6px]" />
                <span className="absolute bottom-0 left-0 h-7 w-7 border-b-3 border-l-3 border-white rounded-bl-[6px]" />
                <span className="absolute bottom-0 right-0 h-7 w-7 border-b-3 border-r-3 border-white rounded-br-[6px]" />
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
              <span className="rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                Point camera at the classroom QR code
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasMultipleCameras && (
              <button
                type="button"
                onClick={handleToggleCamera}
                className="btn-secondary flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-medium"
              >
                <SwitchCamera className="h-4 w-4" aria-hidden="true" />
                <span>Switch Camera</span>
              </button>
            )}
            <button
              type="button"
              onClick={stopCamera}
              className="btn-secondary flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-medium"
            >
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              <span>Stop Camera</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[8px] border border-dashed border-border-strong bg-surface-muted/40 p-5 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            {submitting || starting ? (
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            ) : (
              <QrCode className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              {submitting
                ? "Verifying QR Code..."
                : starting
                  ? "Starting Camera..."
                  : "Scan Classroom QR Code"}
            </p>
            <p className="text-xs text-muted-foreground">
              Use your device camera to scan the rotating QR code displayed by your lecturer.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startCamera(facingMode)}
            disabled={disabled || submitting || starting}
            className="btn-primary w-full min-h-[48px] inline-flex items-center justify-center gap-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>
              {submitting
                ? "Verifying..."
                : starting
                  ? "Opening Camera..."
                  : "Open QR Scanner"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
