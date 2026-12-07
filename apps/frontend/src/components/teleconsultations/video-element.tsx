'use client'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
export function VideoElement({
  stream,
  local = false,
  label,
}: {
  stream: MediaStream | null
  local?: boolean
  label: string
}) {
  const ref = useRef<HTMLVideoElement>(null),
    [playBlocked, setPlayBlocked] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let active = true
    element.srcObject = stream
    setPlayBlocked(false)
    if (stream)
      void element.play().catch(() => {
        if (active) setPlayBlocked(true)
      })
    return () => {
      active = false
      element.pause()
      element.srcObject = null
    }
  }, [stream])
  return (
    <div className="relative min-w-0 overflow-hidden rounded-xl bg-foreground">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={local}
        aria-label={label}
        className="aspect-video max-h-[65dvh] w-full object-contain"
      />
      {playBlocked && (
        <div className="absolute inset-x-3 bottom-3">
          <Button
            type="button"
            onClick={() => {
              void ref.current
                ?.play()
                .then(() => setPlayBlocked(false))
                .catch(() => setPlayBlocked(true))
            }}
          >
            Ativar áudio e vídeo da chamada
          </Button>
        </div>
      )}
    </div>
  )
}
