"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Camera } from "lucide-react"
import { Button } from "@/components/ui/button"

interface SelfieCameraProps {
  capturedPreview: string | null
  onCapture: (blob: Blob, previewUrl: string) => void
  disabled?: boolean
  autoStart?: boolean
}

export function SelfieCamera({
  capturedPreview,
  onCapture,
  disabled,
  autoStart = false,
}: SelfieCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  const startCamera = useCallback(async () => {
    setCameraError(null)
    setCameraStarting(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      })
    } catch {
      setCameraError("Camera access denied or unavailable on this device.")
    } finally {
      setCameraStarting(false)
    }
  }, [])

  useEffect(() => {
    if (autoStart && !capturedPreview) {
      void startCamera()
    }
    return () => stopStream()
  }, [autoStart, capturedPreview, startCamera, stopStream])

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const previewUrl = URL.createObjectURL(blob)
        onCapture(blob, previewUrl)
        stopStream()
      },
      "image/jpeg",
      0.85,
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative flex aspect-[3/4] max-h-[55dvh] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E2EBEE] bg-[#F4F8F9] sm:max-h-72">
        {capturedPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={capturedPreview}
            alt="Captured attendance selfie"
            className="h-full w-full object-cover"
          />
        ) : cameraActive ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="relative flex h-44 w-36 items-center justify-center rounded-[999px] border-2 border-dashed border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,26,0.28)]">
                <svg
                  viewBox="0 0 64 80"
                  className="size-24 text-white/40"
                  fill="none"
                  aria-hidden
                >
                  <ellipse
                    cx="32"
                    cy="32"
                    rx="16"
                    ry="20"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                  <path
                    d="M12 74c3-11 11-16 20-16s17 5 20 16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <span className="mt-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-[#0F171A] shadow-xs backdrop-blur-xs">
                Look straight ahead inside the oval
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 text-center text-muted-foreground">
            <Camera className="size-8 opacity-60" />
            <p className="text-xs">
              {cameraStarting
                ? "Opening front camera…"
                : (cameraError ?? "Starting camera…")}
            </p>
          </div>
        )}
      </div>

      {!capturedPreview && cameraActive && (
        <Button
          type="button"
          className="h-11 w-full rounded-full text-sm font-semibold"
          disabled={disabled}
          onClick={capturePhoto}
        >
          <Camera className="mr-1.5 size-4" />
          Capture Selfie
        </Button>
      )}

      {!capturedPreview && cameraError && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full rounded-full"
          disabled={disabled || cameraStarting}
          onClick={() => void startCamera()}
        >
          <Camera className="mr-1.5 size-3.5" />
          Retry Camera
        </Button>
      )}
    </div>
  )
}
