'use client'

import { createContext, useContext } from 'react'

export type ClinicalTool = 'evolution' | 'prescription' | 'exams' | 'documents'
export type ClinicalToolLocation = { patientId: string; appointmentId?: string }
export const ClinicalToolContext = createContext<ClinicalToolLocation | null>(
  null,
)
const paths = {
  evolution: '',
  prescription: '/prescricao',
  exams: '/exames',
  documents: '/documentos',
}

export function useClinicalToolNavigation(patientId: string) {
  const workspace = useContext(ClinicalToolContext)
  return (tool: ClinicalTool, values: Record<string, string> = {}) =>
    clinicalToolHref(patientId, tool, values, workspace)
}

export function clinicalToolHref(
  patientId: string,
  tool: ClinicalTool,
  values: Record<string, string> = {},
  workspace: ClinicalToolLocation | null = null,
) {
  const embedded = workspace?.patientId === patientId
  const params = new URLSearchParams()
  if (embedded) {
    if (workspace.appointmentId)
      params.set('appointmentId', workspace.appointmentId)
    if (tool !== 'evolution') params.set('tool', tool)
  }
  for (const [key, value] of Object.entries(values)) params.set(key, value)
  return `/prontuarios/${patientId}${embedded ? '' : paths[tool]}${params.size ? `?${params}` : ''}`
}

export function preservesClinicalWorkspace(
  anchor: HTMLAnchorElement,
  target: URL,
) {
  const workspace = anchor.closest('[data-clinical-workspace]')
  const current = new URL(window.location.href)
  const allowed = ['evolution', 'prescription', 'exams', 'documents']
  const currentTool = current.searchParams.get('tool') ?? 'evolution'
  const nextTool = target.searchParams.get('tool') ?? 'evolution'
  return (
    workspace?.getAttribute('data-clinical-workspace') === current.pathname &&
    target.origin === current.origin &&
    target.pathname === current.pathname &&
    allowed.includes(nextTool) &&
    nextTool !== currentTool
  )
}
