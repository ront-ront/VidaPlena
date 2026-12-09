'use client'
import { useEffect, useSyncExternalStore } from 'react'
import { recordingRevocations } from '@/lib/recording/revocation-queue'

export function RecordingRevocationRecovery({ userId }: { userId?: string }) {
  const snapshot = useSyncExternalStore(
    recordingRevocations.subscribe,
    () => (userId ? recordingRevocations.snapshot(userId) : ''),
    () => '',
  )
  const count = snapshot
    ? (JSON.parse(snapshot) as { items: unknown[] }).items.length
    : 0
  useEffect(() => {
    recordingRevocations.activate(userId ?? null)
    const online = () => {
      void recordingRevocations.flush()
    }
    const storage = (event: StorageEvent) => {
      if (userId && event.key === `vp-recording-revocations:${userId}`)
        recordingRevocations.reload(userId)
    }
    window.addEventListener('online', online)
    window.addEventListener('storage', storage)
    return () => {
      recordingRevocations.activate(null)
      window.removeEventListener('online', online)
      window.removeEventListener('storage', storage)
    }
  }, [userId])
  if (!count) return null
  return (
    <div
      role="status"
      className="border-b border-border bg-status-warning-background px-4 py-3 text-sm text-status-warning-foreground"
    >
      Há revogação de gravação aguardando confirmação. Mantenha sua sessão
      conectada; a plataforma tentará novamente automaticamente.
    </div>
  )
}
