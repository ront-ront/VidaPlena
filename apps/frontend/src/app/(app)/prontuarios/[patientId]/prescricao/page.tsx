import { PrescriptionPage } from '@/components/clinical/prescription-page'
export default async function PatientPrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ documentId?: string | string[] }>
}) {
  const { documentId } = await searchParams
  return (
    <PrescriptionPage
      key={typeof documentId === 'string' ? documentId : 'new'}
      documentId={typeof documentId === 'string' ? documentId : undefined}
    />
  )
}
