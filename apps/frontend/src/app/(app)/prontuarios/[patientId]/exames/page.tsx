import { ExamOrdersPage } from '@/components/clinical/exam-orders-page'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ documentId?: string | string[] }>
}) {
  const { documentId } = await searchParams
  const id = typeof documentId === 'string' ? documentId : undefined
  return <ExamOrdersPage key={id ?? 'new'} documentId={id} />
}
