import { ImportedHistoryDetail } from '@/components/imported-history/history-detail'
export default async function Page({
  params,
}: {
  params: Promise<{ historyId: string }>
}) {
  const { historyId } = await params
  return <ImportedHistoryDetail historyId={historyId} />
}
