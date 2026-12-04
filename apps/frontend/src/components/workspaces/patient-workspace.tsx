'use client'

import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { PanelWorkspace, type WorkspaceGroup } from './panel-workspace'

const LoadingPanel = () => <LoadingState label="Abrindo seção…" />
const Appointments = dynamic(() => import('./panels/my-appointments-panel'), {
  loading: LoadingPanel,
})
const Booking = dynamic(() => import('./panels/booking-panel'), {
  loading: LoadingPanel,
})
const Waiting = dynamic(() => import('./panels/waiting-panel'), {
  loading: LoadingPanel,
})
const Account = dynamic(() => import('./panels/account-panel'), {
  loading: LoadingPanel,
})
const History = dynamic(
  () =>
    import('@/components/patient-history/history-page').then(
      (m) => m.PatientHistoryPage,
    ),
  { loading: LoadingPanel },
)
const UploadPage = dynamic(
  () =>
    import('@/components/exam-upload/upload-page').then(
      (m) => m.ExamUploadPage,
    ),
  { loading: LoadingPanel },
)
const PublicationPage = dynamic(
  () =>
    import('@/components/patient-history/published-document').then(
      (m) => m.PublishedDocumentPage,
    ),
  { loading: LoadingPanel },
)
function Upload() {
  const params = useSearchParams()
  return (
    <UploadPage
      audience="patient"
      patientId={params.get('patientId') ?? ''}
      orderDocumentId={params.get('orderDocumentId') ?? ''}
    />
  )
}
function Publication() {
  const params = useSearchParams()
  const id = z.uuid().safeParse(params.get('publicationId'))
  if (!id.success)
    return (
      <ErrorState
        title="Documento indisponível"
        nextStep="Volte ao histórico e escolha um documento disponibilizado para você."
      />
    )
  return <PublicationPage publicationId={id.data} />
}
const roles = ['patient'] as const
function HistoryPanel() {
  const params = useSearchParams()
  return <History initialPatientId={params.get('patientId') ?? ''} />
}
const groups: readonly WorkspaceGroup[] = [
  {
    id: 'appointments',
    label: 'Consultas',
    description:
      'Confira seus atendimentos, procure um horário ou acompanhe uma vaga na lista de espera.',
    panels: [
      {
        id: 'appointments',
        label: 'Minhas consultas',
        legacyPath: '/minhas-consultas',
        roles,
        component: Appointments,
      },
      {
        id: 'booking',
        label: 'Agendar consulta',
        legacyPath: '/agendar',
        roles,
        component: Booking,
      },
      {
        id: 'waiting',
        label: 'Lista de espera',
        legacyPath: '/agenda/espera',
        roles,
        component: Waiting,
      },
    ],
  },
  {
    id: 'documents',
    label: 'Documentos e exames',
    description:
      'Encontre o que a equipe disponibilizou e envie resultados para avaliação.',
    panels: [
      {
        id: 'history',
        label: 'Histórico e documentos',
        legacyPath: '/meu-historico',
        roles,
        component: HistoryPanel,
      },
      {
        id: 'upload',
        label: 'Enviar resultado',
        legacyPath: '/meu-historico/exames/enviar',
        roles,
        component: Upload,
      },
      {
        id: 'document',
        label: 'Documento publicado',
        legacyPath: '/meu-historico/documentos',
        roles,
        component: Publication,
        detailFor: 'history',
        pathParameter: {
          prefix: '/meu-historico/documentos/',
          key: 'publicationId',
        },
      },
    ],
  },
  {
    id: 'account',
    label: 'Meus dados e privacidade',
    description:
      'Cuide dos contatos, confira dependentes e consentimentos e acompanhe pedidos sobre seus dados.',
    panels: [
      {
        id: 'account',
        label: 'Minha conta',
        legacyPath: '/minha-conta',
        roles,
        component: Account,
      },
    ],
  },
]

export function PatientWorkspace() {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes('patient')) return <ForbiddenState />
  if (user.consentState !== 'active')
    return (
      <div className="space-y-6">
        <p role="status" className="rounded-xl bg-secondary p-4 text-sm">
          Confira o termo vigente em sua conta para continuar a usar os serviços
          digitais.
        </p>
        <Account />
      </div>
    )
  return (
    <Suspense fallback={<LoadingState />}>
      <PanelWorkspace
        title="Seu cuidado em um só lugar"
        label="Área do paciente"
        description="Suas consultas, documentos e dados pessoais, organizados para você e seus dependentes."
        groups={groups}
        defaultPanel="appointments"
      />
    </Suspense>
  )
}
