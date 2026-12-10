'use client'

import { useEffect, useRef, useState } from 'react'
import { ApiError } from '@/services/api-client'
import { publicEnv } from '@/services/env'
import { type ReportJob, reports } from '@/services/reports'

export function useReportJob(id: string, onDenied: () => void) {
  const [job, setJob] = useState<ReportJob | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0)
  const alive = useRef(false),
    operation = useRef<AbortController | null>(null),
    lock = useRef(false),
    targetPage = useRef(0)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      operation.current?.abort()
    }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision é a atualização explícita da mesma consulta.
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    operation.current = controller
    let timer: ReturnType<typeof setTimeout> | undefined
    async function read() {
      lock.current = true
      setBusy(true)
      setJob(null)
      setError('')
      try {
        const current = await reports.get(id, controller.signal)
        if (!active) return
        setJob(current)
        const lastPage = Math.max(
          0,
          Math.ceil(
            (current.preview?.rows.length ?? 0) /
              publicEnv.NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS,
          ) - 1,
        )
        setPage(Math.min(targetPage.current, lastPage))
        if (current.status === 'queued' || current.status === 'running')
          timer = setTimeout(() => {
            void read()
          }, publicEnv.NEXT_PUBLIC_REPORT_POLL_SECONDS * 1000)
      } catch (failure) {
        if (!active) return
        if (failure instanceof ApiError && [401, 403].includes(failure.status))
          onDenied()
        else
          setError(
            failure instanceof ApiError && failure.status === 404
              ? 'Este pedido não está disponível para sua conta. Selecione um pedido do seu histórico.'
              : 'Não foi possível consultar o pedido. Atualize para tentar novamente.',
          )
      } finally {
        if (active) {
          lock.current = false
          setBusy(false)
        }
      }
    }
    void read()
    return () => {
      active = false
      controller.abort()
      if (timer) clearTimeout(timer)
    }
  }, [id, revision, onDenied])
  function refresh(nextPage = page) {
    if (lock.current) return
    targetPage.current = nextPage
    setJob(null)
    setRevision((value) => value + 1)
  }
  async function download() {
    if (lock.current) return
    lock.current = true
    operation.current?.abort()
    const controller = new AbortController()
    operation.current = controller
    setBusy(true)
    setJob(null)
    setError('')
    try {
      const result = await reports.download(id, controller.signal)
      if (!alive.current) return
      setJob(result.job)
      if (result.blob) {
        const url = URL.createObjectURL(result.blob),
          anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `relatorio-${result.job.type}-${result.job.filters.from}.csv`
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (failure) {
      if (!alive.current) return
      if (failure instanceof ApiError && [401, 403].includes(failure.status))
        onDenied()
      else
        setError(
          'O arquivo não pôde ser baixado. Atualize o pedido e tente novamente.',
        )
    } finally {
      if (alive.current) {
        lock.current = false
        setBusy(false)
      }
    }
  }
  return { job, error, busy, page, refresh, download }
}
