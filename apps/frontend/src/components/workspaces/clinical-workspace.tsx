'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Suspense } from 'react'
import { useAuth } from '@/components/auth-provider'
import { LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { PanelWorkspace, type WorkspaceGroup } from './panel-workspace'

const LoadingPanel = () => <LoadingState label="Abrindo seção…" />
const Agenda = dynamic(
  () =>
    import('@/components/clinical/clinical-agenda').then(
      (m) => m.ClinicalAgendaView,
    ),
  { loading: LoadingPanel },
)
const Schedule = dynamic(() => import('./panels/schedule-panel'), {
  loading: LoadingPanel,
})
const OwnSchedule = () => <Schedule ownOnly />
const roles = ['professional'] as const
const groups: readonly WorkspaceGroup[] = [
  {
    id: 'day',
    label: 'Meus atendimentos',
    description:
      'Confira sua agenda, acompanhe a fila e abra o atendimento do paciente.',
    panels: [
      {
        id: 'day',
        label: 'Agenda e fila',
        legacyPath: '/clinico/agenda',
        roles,
        component: Agenda,
      },
    ],
  },
  {
    id: 'schedule',
    label: 'Meus horários',
    description: 'Organize sua disponibilidade e os bloqueios da sua agenda.',
    panels: [
      {
        id: 'schedule',
        label: 'Disponibilidade e bloqueios',
        legacyPath: '/agenda/grade',
        roles,
        component: OwnSchedule,
      },
    ],
  },
]
export function ClinicalWorkspace() {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes('professional')) return <ForbiddenState />
  return (
    <div className="space-y-6">
      <Suspense fallback={<LoadingState />}>
        <PanelWorkspace
          title="Seu dia de atendimento"
          label="Área clínica"
          description="Sua agenda e seus horários. Ao abrir um paciente, conduza o atendimento com todas as ferramentas no mesmo prontuário."
          groups={groups}
          defaultPanel="day"
        />
      </Suspense>
      <details className="rounded-xl border border-border p-4 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-medium text-muted-foreground">
          Precisa consultar um paciente sem vínculo?
        </summary>
        <p className="mb-3 leading-6 text-muted-foreground">
          O acesso de urgência exige necessidade clínica, justificativa e
          registro em auditoria.
        </p>
        <Link
          href="/prontuarios/acesso-urgente"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          Solicitar acesso de urgência
        </Link>
      </details>
    </div>
  )
}
