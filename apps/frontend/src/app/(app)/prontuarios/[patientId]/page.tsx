import { Suspense } from 'react'
import { ClinicalEncounterWorkspace } from '@/components/clinical/encounter-workspace'
import { LoadingState } from '@/components/ui/feedback'
export default function PatientRecordPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ClinicalEncounterWorkspace />
    </Suspense>
  )
}
