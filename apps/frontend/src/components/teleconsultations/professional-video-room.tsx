'use client'
import { useCallback, useRef, useState } from 'react'
import {
  ClinicalRecordShell,
  useClinicalRecord,
} from '@/components/clinical/clinical-record-shell'
import { ClinicalTimelineView } from '@/components/clinical/clinical-timeline'
import { EncounterEvolutionPanel } from '@/components/clinical/evolution-editor'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/ui/feedback'
import {
  PanelGuardContext,
  type PanelPolicy,
} from '@/components/workspaces/panel-guard'
import { confirmLeavingEvolution } from '@/lib/evolution-workspace'
import { PreparationPage } from './preparation-page'
import { RecordingPanel } from './recording-panel'
import { useBrowserVideoRoom } from './use-browser-video-room'
import { VideoRoomFrame } from './video-room-frame'

export function ProfessionalVideoRoom({
  appointmentId,
}: {
  appointmentId: string
}) {
  const { entry, setEntry, snapshot, call } = useBrowserVideoRoom(
    appointmentId,
    'professional',
  )
  const [view, setView] = useState<'both' | 'video' | 'record'>('both'),
    [notice, setNotice] = useState('')
  const policies = useRef(new Map<string, PanelPolicy>())
  const register = useCallback((id: string, policy: PanelPolicy) => {
    policies.current.set(id, policy)
    return () => {
      policies.current.delete(id)
    }
  }, [])
  const busy = () =>
    [...policies.current.values()].some((policy) => policy.busy)
  if (!entry)
    return <PreparationPage appointmentId={appointmentId} onEnter={setEntry} />
  const readable = !['ended', 'error'].includes(snapshot.phase)
  return (
    <PanelGuardContext.Provider value={register}>
      <div
        className="min-w-0 space-y-5"
        onClickCapture={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('a[href]') &&
            busy()
          ) {
            event.preventDefault()
            event.stopPropagation()
            setNotice('Aguarde a operação clínica terminar antes de sair.')
          }
        }}
      >
        <nav
          aria-label="Painéis da teleconsulta"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              ['both', 'Vídeo e prontuário'],
              ['video', 'Só vídeo'],
              ['record', 'Só prontuário'],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              variant={view === value ? 'default' : 'outline'}
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {label}
            </Button>
          ))}
        </nav>
        {notice && (
          <p role="status" className="rounded-xl bg-muted p-3 text-sm">
            {notice}
          </p>
        )}
        <RecordingPanel
          appointmentId={appointmentId}
          participantRole="professional"
          snapshot={snapshot}
          call={call}
        />
        <div
          className={`grid min-w-0 gap-6 ${view === 'both' ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}
        >
          <div
            hidden={view === 'record'}
            inert={view === 'record' || undefined}
            className="min-w-0"
          >
            <VideoRoomFrame
              appointmentId={appointmentId}
              participantRole="professional"
              snapshot={snapshot}
              call={call}
              beforeLeave={() => {
                if (busy()) {
                  setNotice(
                    'Aguarde a operação clínica terminar antes de encerrar.',
                  )
                  return false
                }
                return confirmLeavingEvolution()
              }}
            />
          </div>
          <section
            hidden={view === 'video'}
            inert={view === 'video' || undefined}
            aria-label="Prontuário durante a teleconsulta"
            className="min-w-0"
          >
            {!readable ? (
              <p role="status" className="rounded-xl bg-muted p-4 text-sm">
                A chamada terminou. Abra o prontuário pela agenda para continuar
                o registro, com nova verificação de acesso.
              </p>
            ) : snapshot.clinicalPatientId ? (
              <ClinicalRecordShell
                key={snapshot.clinicalPatientId}
                patientId={snapshot.clinicalPatientId}
              >
                <ClinicalCallContent appointmentId={appointmentId} />
              </ClinicalRecordShell>
            ) : (
              <LoadingState label="Conferindo o paciente desta consulta…" />
            )}
          </section>
        </div>
      </div>
    </PanelGuardContext.Provider>
  )
}
function ClinicalCallContent({ appointmentId }: { appointmentId: string }) {
  const { header } = useClinicalRecord()
  const sameEncounter =
    !header.currentEncounter ||
    header.currentEncounter.appointmentId === appointmentId
  return (
    <div className="space-y-5">
      {sameEncounter ? (
        <EncounterEvolutionPanel appointmentId={appointmentId} />
      ) : (
        <p role="status" className="rounded-xl bg-muted p-4 text-sm">
          Há outro atendimento em andamento para este paciente. Confira-o pela
          agenda antes de editar a evolução.
        </p>
      )}
      <ClinicalTimelineView />
    </div>
  )
}
