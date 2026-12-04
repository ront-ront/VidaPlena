'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { useAuth } from '@/components/auth-provider'
import { LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { PanelWorkspace, type WorkspaceGroup } from './panel-workspace'

const PanelLoading = () => <LoadingState label="Abrindo seção…" />
const Users = dynamic(() => import('./panels/users-panel'), {
  loading: PanelLoading,
})
const Catalog = dynamic(() => import('./panels/catalog-panel'), {
  loading: PanelLoading,
})
const Schedule = dynamic(() => import('./panels/schedule-panel'), {
  loading: PanelLoading,
})
const Terms = dynamic(() => import('./panels/terms-panel'), {
  loading: PanelLoading,
})
const Agenda = dynamic(() => import('./panels/agenda-panel'), {
  loading: PanelLoading,
})
const Waiting = dynamic(() => import('./panels/waiting-panel'), {
  loading: PanelLoading,
})
const Onsite = dynamic(
  () =>
    import('@/components/onsite-consent-form').then((m) => m.OnsiteConsentForm),
  { loading: PanelLoading },
)
const Csv = dynamic(
  () => import('@/components/imports/csv-import').then((m) => m.CsvImport),
  { loading: PanelLoading },
)
const History = dynamic(
  () =>
    import('@/components/imported-history/history-entry').then(
      (m) => m.HistoryEntryPage,
    ),
  { loading: PanelLoading },
)
const DocumentTypes = dynamic(
  () =>
    import('@/components/document-types/settings-page').then(
      (m) => m.DocumentTypeSettingsPage,
    ),
  { loading: PanelLoading },
)
const NewPatient = () => <Onsite mode="new" />
const PatientCsv = () => <Csv kind="patients" />
const AgendaCsv = () => <Csv kind="appointments" />
const internal = ['admin', 'manager'] as const

const groups: readonly WorkspaceGroup[] = [
  {
    id: 'team',
    label: 'Equipe e serviços',
    description:
      'Para disponibilizar atendimentos: convide a pessoa, vincule o perfil profissional a uma especialidade e publique seus horários. Salas são necessárias para consultas presenciais.',
    panels: [
      {
        id: 'users',
        label: 'Contas e convites',
        legacyPath: '/admin/usuarios',
        roles: internal,
        component: Users,
      },
      {
        id: 'catalog',
        label: 'Profissionais, especialidades e salas',
        legacyPath: '/gestao/catalogo',
        roles: internal,
        component: Catalog,
      },
      {
        id: 'schedule',
        label: 'Horários de atendimento',
        legacyPath: '/agenda/grade',
        roles: internal,
        component: Schedule,
      },
    ],
  },
  {
    id: 'appointments',
    label: 'Agenda',
    description:
      'Acompanhe os atendimentos do dia e organize oportunidades e importações da agenda.',
    panels: [
      {
        id: 'agenda',
        label: 'Atendimentos do dia',
        legacyPath: '/agenda',
        roles: internal,
        component: Agenda,
      },
      {
        id: 'waiting',
        label: 'Espera e encaixe',
        legacyPath: '/agenda/espera',
        roles: internal,
        component: Waiting,
      },
      {
        id: 'agenda-import',
        label: 'Importar agenda',
        legacyPath: '/importacoes/agenda',
        roles: internal,
        component: AgendaCsv,
      },
    ],
  },
  {
    id: 'patients',
    label: 'Pacientes',
    description:
      'Cadastros, acesso digital e entrada de dados anteriores. A gestão não recebe acesso ao conteúdo do prontuário.',
    panels: [
      {
        id: 'patient',
        label: 'Cadastrar ou localizar paciente',
        legacyPath: '/recepcao/pacientes/novo',
        roles: ['admin'],
        component: NewPatient,
      },
      {
        id: 'patients-import',
        label: 'Importar pacientes',
        legacyPath: '/importacoes/pacientes',
        roles: internal,
        component: PatientCsv,
      },
      {
        id: 'history-import',
        label: 'Registrar histórico anterior',
        legacyPath: '/importacoes/historico',
        roles: internal,
        component: History,
      },
    ],
  },
  {
    id: 'settings',
    label: 'Configurações',
    description:
      'Publique o termo que permite o cadastro e configure os níveis exigidos para documentos clínicos.',
    panels: [
      {
        id: 'terms',
        label: 'Termo de consentimento',
        legacyPath: '/admin/termos',
        roles: ['admin'],
        component: Terms,
      },
      {
        id: 'document-types',
        label: 'Assinaturas dos documentos',
        legacyPath: '/admin/documentos/tipos',
        roles: ['admin'],
        component: DocumentTypes,
      },
    ],
  },
]

export function AdministrationWorkspace() {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.some((role) => role === 'admin' || role === 'manager'))
    return <ForbiddenState />
  return (
    <Suspense fallback={<LoadingState />}>
      <PanelWorkspace
        title="Sua clínica, organizada"
        label="Administração"
        description="Encontre as tarefas da clínica por assunto e resolva cada etapa sem sair desta área."
        groups={groups}
        defaultPanel="users"
      />
    </Suspense>
  )
}
