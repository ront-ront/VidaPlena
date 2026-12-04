import { ClinicalAlertsSection } from '@/components/clinical/clinical-alerts'
import { ClinicalTimelineView } from '@/components/clinical/clinical-timeline'
import { EncounterEvolutionPanel } from '@/components/clinical/evolution-editor'
export default async function PatientRecordPage({
  searchParams,
}: {
  searchParams: Promise<{ appointmentId?: string | string[] }>
}) {
  const { appointmentId } = await searchParams
  return (
    <div className="space-y-6">
      <ClinicalAlertsSection />
      <EncounterEvolutionPanel
        appointmentId={
          typeof appointmentId === 'string' ? appointmentId : undefined
        }
      />
      <ClinicalTimelineView />
    </div>
  )
}
