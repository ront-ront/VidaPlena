'use client'
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useRef,
} from 'react'
import { useAuth } from '@/components/auth-provider'
import {
  currentDeviceCheck,
  type DeviceCheckResult,
} from '@/services/teleconsultations'
export type PreparedVideoEntry = {
  check: DeviceCheckResult
  termVersion: string
}
type Context = {
  appointmentId: string
  save(value: PreparedVideoEntry): void
  peek(): PreparedVideoEntry | null
  clear(): void
}
const VideoEntryContext = createContext<Context | null>(null)
export function VideoEntryProvider({
  appointmentId,
  children,
}: {
  appointmentId: string
  children: ReactNode
}) {
  const { user } = useAuth()
  return (
    <EntryScope
      key={`${user?.id ?? 'anonymous'}:${appointmentId}`}
      appointmentId={appointmentId}
    >
      {children}
    </EntryScope>
  )
}
function EntryScope({
  appointmentId,
  children,
}: {
  appointmentId: string
  children: ReactNode
}) {
  const entry = useRef<PreparedVideoEntry | null>(null)
  const context = useMemo<Context>(
    () => ({
      appointmentId,
      save: (value) => {
        entry.current = value
      },
      peek: () =>
        entry.current && currentDeviceCheck(entry.current.check)
          ? entry.current
          : null,
      clear: () => {
        entry.current = null
      },
    }),
    [appointmentId],
  )
  return (
    <VideoEntryContext.Provider value={context}>
      {children}
    </VideoEntryContext.Provider>
  )
}
export function useVideoEntry() {
  const value = useContext(VideoEntryContext)
  if (!value) throw new Error('Preparo fora do contexto da consulta.')
  return value
}
