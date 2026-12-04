'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { z } from 'zod'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import {
  PanelGuardContext,
  type PanelPolicy,
} from '@/components/workspaces/panel-guard'
import { confirmLeavingEvolution } from '@/lib/evolution-workspace'
import { registerWorkspaceNavigationGuard } from '@/lib/workspace-navigation'
import { clinicalRecords } from '@/services/clinical-records'
import { ClinicalAlertsSection } from './clinical-alerts'
import { useClinicalRecord } from './clinical-record-shell'
import { ClinicalTimelineView } from './clinical-timeline'
import { EncounterEvolutionPanel } from './evolution-editor'
import {
  type ClinicalTool,
  ClinicalToolContext,
  clinicalToolHref,
} from './tool-navigation'

const LoadingTool = () => (
  <LoadingState label="Abrindo ferramenta do atendimento…" />
)
const Prescription = dynamic(
  () => import('./prescription-page').then((m) => m.PrescriptionPage),
  { loading: LoadingTool },
)
const Exams = dynamic(
  () => import('./exam-orders-page').then((m) => m.ExamOrdersPage),
  { loading: LoadingTool },
)
const Documents = dynamic(
  () => import('./text-documents-page').then((m) => m.TextDocumentsPage),
  { loading: LoadingTool },
)
const tools = {
  evolution: 'Histórico e evolução',
  prescription: 'Prescrições',
  exams: 'Exames',
  documents: 'Documentos clínicos',
} as const
const toolSchema = z.enum(['evolution', 'prescription', 'exams', 'documents'])

export function ClinicalEncounterWorkspace() {
  const { header, reload, fail } = useClinicalRecord()
  const params = useSearchParams(),
    router = useRouter()
  const parsed = toolSchema.safeParse(params.get('tool') ?? 'evolution')
  const tool = parsed.success ? parsed.data : null
  const appointment = z.uuid().safeParse(params.get('appointmentId'))
  const appointmentId = appointment.success ? appointment.data : undefined
  const location = useMemo(
    () => ({ patientId: header.patient.id, appointmentId }),
    [header.patient.id, appointmentId],
  )
  const base = `/prontuarios/${header.patient.id}`
  const query = params.toString()
  const [openedEvolution, setOpenedEvolution] = useState(tool === 'evolution')
  const [checking, setChecking] = useState(false),
    [notice, setNotice] = useState('')
  const policies = useRef(new Map<string, PanelPolicy>())
  const previous = useRef<{ href: string; state: unknown } | null>(null)
  const pendingNavigation = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      pendingNavigation.current?.abort()
      pendingNavigation.current = null
    },
    [],
  )
  const register = useCallback((id: string, policy: PanelPolicy) => {
    policies.current.set(id, policy)
    return () => {
      policies.current.delete(id)
    }
  }, [])
  const operationInProgress = useCallback(() => {
    if ([...policies.current.values()].some((p) => p.busy)) {
      setNotice(
        'Aguarde a operação terminar antes de trocar de ferramenta ou sair do atendimento.',
      )
      return true
    }
    return false
  }, [])
  useEffect(
    () => registerWorkspaceNavigationGuard(() => !operationInProgress()),
    [operationInProgress],
  )
  useEffect(() => {
    if (tool === 'evolution') setOpenedEvolution(true)
  }, [tool])
  useEffect(() => {
    previous.current = {
      href: new URL(
        `${base}${query ? `?${query}` : ''}`,
        window.location.origin,
      ).href,
      state: window.history.state,
    }
  }, [base, query])
  useEffect(() => {
    function follow(event: globalThis.MouseEvent) {
      const anchor =
        event.target instanceof Element ? event.target.closest('a[href]') : null
      if (
        !event.defaultPrevented &&
        anchor &&
        !event.ctrlKey &&
        !event.metaKey &&
        operationInProgress()
      ) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    function unload(event: BeforeUnloadEvent) {
      if ([...policies.current.values()].some((p) => p.busy))
        event.preventDefault()
    }
    function back(event: PopStateEvent) {
      if (!previous.current || previous.current.href === window.location.href)
        return
      pendingNavigation.current?.abort()
      pendingNavigation.current = null
      setChecking(false)
      const target = new URL(window.location.href)
      const preserves =
        target.pathname === base &&
        toolSchema.safeParse(target.searchParams.get('tool') ?? 'evolution')
          .success
      const modal = !!document.querySelector('[role="dialog"]')
      if (
        !operationInProgress() &&
        !modal &&
        (preserves || confirmLeavingEvolution())
      )
        return
      if (modal)
        setNotice(
          'Feche a confirmação aberta antes de trocar de ferramenta ou sair.',
        )
      event.stopImmediatePropagation()
      window.history.pushState(
        previous.current.state,
        '',
        previous.current.href,
      )
    }
    document.addEventListener('click', follow, true)
    window.addEventListener('beforeunload', unload)
    window.addEventListener('popstate', back, true)
    return () => {
      document.removeEventListener('click', follow, true)
      window.removeEventListener('beforeunload', unload)
      window.removeEventListener('popstate', back, true)
    }
  }, [base, operationInProgress])
  async function choose(
    event: MouseEvent<HTMLAnchorElement>,
    next: ClinicalTool,
  ) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (pendingNavigation.current || next === tool || operationInProgress())
      return
    const controller = new AbortController()
    pendingNavigation.current = controller
    setChecking(true)
    setNotice('')
    try {
      const fresh = await clinicalRecords.header(
        header.patient.id,
        controller.signal,
      )
      if (controller.signal.aborted) return
      if (
        fresh.linkBasis.id !== header.linkBasis.id ||
        fresh.linkBasis.kind !== header.linkBasis.kind ||
        fresh.linkBasis.scope !== header.linkBasis.scope ||
        fresh.linkBasis.expiresAt !== header.linkBasis.expiresAt ||
        fresh.currentEncounter?.id !== header.currentEncounter?.id ||
        fresh.currentEncounter?.status !== header.currentEncounter?.status
      )
        reload()
      router.push(clinicalToolHref(header.patient.id, next, {}, location), {
        scroll: false,
      })
    } catch (cause) {
      if (!controller.signal.aborted) fail(cause)
    } finally {
      if (pendingNavigation.current === controller) {
        pendingNavigation.current = null
        setChecking(false)
      }
    }
  }
  const allowed = header.linkBasis.scope !== 'pre'
  return (
    <ClinicalToolContext.Provider value={location}>
      <PanelGuardContext.Provider value={register}>
        <div data-clinical-workspace={base} className="min-w-0 space-y-6">
          <nav
            aria-label="Áreas do prontuário"
            className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2"
          >
            {(Object.entries(tools) as [ClinicalTool, string][])
              .filter(([id]) => allowed || id === 'evolution')
              .map(([id, label]) => (
                <Link
                  key={id}
                  href={clinicalToolHref(header.patient.id, id, {}, location)}
                  prefetch={false}
                  onClick={(e) => void choose(e, id)}
                  aria-current={tool === id ? 'page' : undefined}
                  aria-disabled={checking || undefined}
                  className={`inline-flex min-h-11 items-center rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tool === id ? 'bg-secondary text-primary' : 'hover:bg-muted'}`}
                >
                  {label}
                </Link>
              ))}
          </nav>
          <p className="text-xs leading-5 text-muted-foreground">
            O rascunho da evolução permanece nesta aba ao alternar ferramentas.
            Revise e salve antes de sair do paciente.
          </p>
          {checking && (
            <LoadingState label="Conferindo acesso ao atendimento…" />
          )}
          {notice && (
            <p
              role="status"
              className="rounded-xl bg-status-warning-background p-3 text-sm text-status-warning-foreground"
            >
              {notice}
            </p>
          )}
          {openedEvolution && (
            <div
              hidden={tool !== 'evolution'}
              inert={tool !== 'evolution' || undefined}
              className="space-y-6"
            >
              <ClinicalAlertsSection />
              <EncounterEvolutionPanel appointmentId={appointmentId} />
            </div>
          )}
          {tool === 'evolution' && <ClinicalTimelineView />}
          {!tool ? (
            <ErrorState
              title="Ferramenta indisponível"
              nextStep="Escolha uma das ferramentas deste prontuário."
            />
          ) : tool !== 'evolution' && !allowed ? (
            <ForbiddenState />
          ) : tool === 'prescription' ? (
            <Prescription
              key={`rx:${params.get('documentId') ?? 'new'}`}
              documentId={params.get('documentId') ?? undefined}
            />
          ) : tool === 'exams' ? (
            <Exams
              key={`exams:${params.get('documentId') ?? 'new'}`}
              documentId={params.get('documentId') ?? undefined}
            />
          ) : tool === 'documents' ? (
            <Documents
              key={`docs:${params.get('documentId') ?? 'new'}:${params.get('typeCode') ?? 'certificate'}`}
              documentId={params.get('documentId') ?? undefined}
              typeCodeHint={params.get('typeCode') ?? undefined}
            />
          ) : null}
        </div>
      </PanelGuardContext.Provider>
    </ClinicalToolContext.Provider>
  )
}
