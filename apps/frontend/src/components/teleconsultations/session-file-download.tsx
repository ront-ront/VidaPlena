'use client'
import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import { ApiError } from '@/services/api-client'
import { type SessionFile, sessionFiles } from '@/services/session-files'
export function SessionFileDownload({
  file,
  resolve,
  onUnavailable,
}: {
  file: SessionFile
  resolve?: (signal: AbortSignal) => Promise<SessionFile>
  onUnavailable?: (error: unknown) => void
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const mounted = useRef(false),
    request = useRef<AbortController | null>(null),
    urls = useRef(new Set<string>())
  usePanelGuard(false, busy)
  useEffect(() => {
    mounted.current = true
    const owned = urls.current
    return () => {
      mounted.current = false
      request.current?.abort()
      for (const url of owned) URL.revokeObjectURL(url)
      owned.clear()
    }
  }, [])
  async function download() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      const fresh = resolve ? await resolve(controller.signal) : file
      const blob = await sessionFiles.download(fresh, controller.signal)
      if (!mounted.current || controller.signal.aborted) return
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `anexo-teleconsulta-${fresh.sharedFileId}.${fresh.contentType === 'application/pdf' ? 'pdf' : fresh.contentType === 'image/png' ? 'png' : 'jpg'}`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => {
        URL.revokeObjectURL(url)
        urls.current.delete(url)
      }, 1000)
    } catch (cause) {
      if (mounted.current && !controller.signal.aborted) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível baixar. Tente novamente para verificar seu acesso.',
        )
        if (
          cause instanceof ApiError &&
          ([401, 403, 404].includes(cause.status) ||
            cause.code === 'VIDEO_SESSION_GONE')
        )
          onUnavailable?.(cause)
      }
    } finally {
      if (request.current === controller) {
        request.current = null
        if (mounted.current) setBusy(false)
      }
    }
  }
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void download()}
      >
        <Download aria-hidden="true" />
        {busy ? 'Conferindo acesso…' : 'Baixar arquivo'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
