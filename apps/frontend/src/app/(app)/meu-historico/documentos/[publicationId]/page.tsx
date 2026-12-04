import { PublishedDocumentPage } from '@/components/patient-history/published-document'
export default async function Page({
  params,
}: {
  params: Promise<{ publicationId: string }>
}) {
  const { publicationId } = await params
  return <PublishedDocumentPage publicationId={publicationId} />
}
