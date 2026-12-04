import { ExamUploadPage } from '@/components/exam-upload/upload-page'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; orderDocumentId?: string }>
}) {
  const { patientId, orderDocumentId } = await searchParams
  return (
    <ExamUploadPage
      audience="patient"
      patientId={patientId}
      orderDocumentId={orderDocumentId}
    />
  )
}
