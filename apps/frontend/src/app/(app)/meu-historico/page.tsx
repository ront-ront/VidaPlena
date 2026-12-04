import { PatientHistoryPage } from '@/components/patient-history/history-page'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>
}) {
  const { patientId } = await searchParams
  return <PatientHistoryPage initialPatientId={patientId} />
}
