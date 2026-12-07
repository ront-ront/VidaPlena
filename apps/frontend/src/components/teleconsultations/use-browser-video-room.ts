'use client'
import { useEffect, useRef, useState } from 'react'
import {
  BrowserVideoSessionProvider,
  initialVideoSnapshot,
} from '@/lib/video/session-provider'
import type { VideoRole } from '@/services/video-sessions'
import { useVideoEntry } from './video-entry-provider'
export function useBrowserVideoRoom(appointmentId: string, role: VideoRole) {
  const handoff = useVideoEntry(),
    [entry, setEntry] = useState(() => handoff.peek()),
    [snapshot, setSnapshot] = useState(initialVideoSnapshot)
  const call = useRef<BrowserVideoSessionProvider | null>(null)
  useEffect(() => {
    if (!entry) return
    let active = true
    const provider = new BrowserVideoSessionProvider(
      appointmentId,
      role,
      (value) => {
        if (active) setSnapshot(value)
      },
    )
    call.current = provider
    handoff.clear()
    void provider.start(entry.check, entry.termVersion)
    return () => {
      active = false
      provider.dispose()
      if (call.current === provider) call.current = null
    }
  }, [entry, appointmentId, handoff, role])
  return { entry, setEntry, snapshot, call }
}
