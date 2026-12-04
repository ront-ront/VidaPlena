'use client'
import { useEffect, useSyncExternalStore } from 'react'
import {
  bindEvolutionUser,
  confirmLeavingEvolution,
  hasUnsavedEvolutions,
  subscribeEvolutionBuffers,
} from '@/lib/evolution-workspace'
import { preservesClinicalWorkspace } from './tool-navigation'

export function EvolutionRecoveryGuard({
  userId,
  anonymous,
}: {
  userId?: string
  anonymous: boolean
}) {
  const pending = useSyncExternalStore(
    subscribeEvolutionBuffers,
    hasUnsavedEvolutions,
    () => false,
  )
  useEffect(() => {
    if (userId) bindEvolutionUser(userId)
  }, [userId])
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (hasUnsavedEvolutions()) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    function navigate(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const anchor =
        event.target instanceof Element ? event.target.closest('a') : null
      if (
        !anchor ||
        anchor.hasAttribute('download') ||
        anchor.target === '_blank'
      )
        return
      const url = new URL(anchor.href, window.location.href)
      if (preservesClinicalWorkspace(anchor, url)) return
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      )
        return
      if (!confirmLeavingEvolution()) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', navigate, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', navigate, true)
    }
  }, [])
  return pending && anonymous ? (
    <div
      role="alert"
      className="relative z-20 border-b border-border bg-status-warning-background px-5 py-4 text-sm leading-6 text-status-warning-foreground"
    >
      Sua sessão terminou e há texto clínico não sincronizado nesta aba. Entre
      novamente com a mesma conta e volte ao atendimento para recuperar e
      comparar. A última versão salva permanece no servidor. Não feche nem
      recarregue esta aba antes de revisar.
    </div>
  ) : null
}
