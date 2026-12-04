import { EmergencyAccessPage } from '@/components/clinical/emergency-access-page'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; grantId?: string }>
}) {
  const { patientId, grantId } = await searchParams
  return <EmergencyAccessPage patientId={patientId} grantId={grantId} />
}
