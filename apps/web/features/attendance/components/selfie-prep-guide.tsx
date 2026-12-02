"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"
import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"

interface SelfiePrepGuideProps {
  hasGps: boolean
  onReady: () => void
}

function CharacterSvg({
  variant,
}: {
  variant: "happy" | "mask" | "sunglasses" | "dim"
}) {
  const stroke = variant === "dim" ? "#94A3B8" : "#0F171A"
  const fill = variant === "dim" ? "#E2E8F0" : "#ECFDF5"
  return (
    <svg viewBox="0 0 64 64" className="size-full" fill="none" aria-hidden>
      <path
        d="M17 55c1.5-6.5 7-10 15-10s13.5 3.5 15 10"
        fill={fill}
        stroke={stroke}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M19 29c0-9 5.5-16 13-16s13 7 13 16"
        fill={variant === "dim" ? "#CBD5E1" : "#1E293B"}
      />
      <rect
        x="21"
        y="19"
        width="22"
        height="24"
        rx="11"
        fill="#FFFFFF"
        stroke={stroke}
        strokeWidth="2.3"
      />
      <path
        d="M21 25c3.5-1 7-4 11-4 4.5 0 8 2.5 11 4 0-5-5-9-11-9s-11 4-11 9Z"
        fill={variant === "dim" ? "#94A3B8" : "#1E293B"}
      />
      {variant === "sunglasses" ? (
        <g>
          <rect x="22.5" y="26.5" width="8.5" height="5.5" rx="2" fill={stroke} />
          <rect x="33" y="26.5" width="8.5" height="5.5" rx="2" fill={stroke} />
          <path
            d="M31 28.5h2M21 28.5h1.5M41.5 28.5H43"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <circle cx="27" cy="29.5" r="1.7" fill={stroke} />
          <circle cx="37" cy="29.5" r="1.7" fill={stroke} />
          <path
            d="M25 26.2c1-.8 2.8-.8 3.8 0M35.2 26.2c1-.8 2.8-.8 3.8 0"
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      )}
      {variant === "mask" ? (
        <path
          d="M21.8 33.5h20.4l-.6 4.8c-.7 3.8-4.8 6.2-9.6 6.2s-8.9-2.4-9.6-6.2l-.6-4.8Z"
          fill="#0F171A"
        />
      ) : (
        <path
          d="M28 36.5c1.2 1.6 2.6 2.3 4 2.3s2.8-.7 4-2.3"
          stroke={stroke}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

function LocationPinSvg() {
  return (
    <svg viewBox="0 0 64 64" className="size-full" fill="none" aria-hidden>
      <path
        d="M32 12c-8.8 0-16 7.2-16 16 0 11 16 24 16 24s16-13 16-24c0-8.8-7.2-16-16-16Z"
        fill="#ECFDF5"
        stroke="#0F171A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="27" r="6" fill="#10B981" />
      <path
        d="M23 54c3 1.4 6 2 9 2s6-.6 9-2"
        stroke="#0F171A"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function SelfiePrepGuide({ hasGps, onReady }: SelfiePrepGuideProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const ctx = gsap.context(() => {
      gsap.from(".prep-hero", {
        scale: 0.75,
        opacity: 0,
        duration: 0.5,
        ease: "back.out(1.7)",
      })

      gsap.to(".prep-hero-float", {
        y: -4,
        duration: 1.8,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      })

      gsap.to(".prep-ring", {
        scale: 1.07,
        opacity: 0.55,
        duration: 1.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      })

      gsap.from(".prep-check-badge", {
        scale: 0,
        rotate: -45,
        duration: 0.45,
        delay: 0.25,
        ease: "back.out(2)",
      })

      gsap.from(".prep-item", {
        y: 12,
        opacity: 0,
        duration: 0.35,
        stagger: 0.07,
        delay: 0.15,
        ease: "power2.out",
      })
    }, root)

    return () => ctx.revert()
  }, [])

  const items: {
    label: string
    badge: "bad" | "none"
    icon: React.ReactNode
  }[] = [
    {
      label: "No face cover",
      badge: "bad",
      icon: <CharacterSvg variant="mask" />,
    },
    {
      label: "No sunglasses",
      badge: "bad",
      icon: <CharacterSvg variant="sunglasses" />,
    },
    {
      label: "Good lighting",
      badge: "bad",
      icon: <CharacterSvg variant="dim" />,
    },
    {
      label: hasGps ? "GPS attached" : "Location check",
      badge: "none",
      icon: <LocationPinSvg />,
    },
  ]

  return (
    <div ref={rootRef} className="space-y-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="prep-hero relative flex size-24 items-center justify-center">
          <div className="prep-ring absolute inset-0 rounded-full border-2 border-[#10B981]" />
          <div className="prep-hero-float size-18">
            <CharacterSvg variant="happy" />
          </div>
          <span className="prep-check-badge absolute right-0 bottom-0 flex size-6.5 items-center justify-center rounded-full bg-[#10B981] text-white shadow-sm">
            <Check className="size-3.5 stroke-[2.75]" />
          </span>
        </div>
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#0F171A]">
            Ready for your selfie?
          </h3>
          <p className="text-xs text-muted-foreground">
            Quick check before opening the camera
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {items.map((item) => (
          <div
            key={item.label}
            className="prep-item flex flex-col items-center gap-2 rounded-2xl border border-[#E2EBEE] bg-[#F8FAFC] p-3 text-center"
          >
            <div className="relative flex size-11 items-center justify-center rounded-xl bg-white p-1 shadow-2xs">
              {item.icon}
              {item.badge === "bad" && (
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[#DC2626] text-white shadow-2xs">
                  <X className="size-2.5 stroke-[3]" />
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[#0F171A]">{item.label}</p>
          </div>
        ))}
      </div>

      <Button
        type="button"
        className="h-11 w-full rounded-full text-sm font-semibold"
        onClick={onReady}
      >
        I&apos;m ready
      </Button>
    </div>
  )
}
