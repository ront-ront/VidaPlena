import { TextDocumentsPage } from '@/components/clinical/text-documents-page'
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    documentId?: string | string[]
    typeCode?: string | string[]
  }>
}) {
  const query = await searchParams,
    documentId =
      typeof query.documentId === 'string' ? query.documentId : undefined,
    typeCodeHint =
      typeof query.typeCode === 'string' ? query.typeCode : undefined
  return (
    <TextDocumentsPage
      key={`${documentId ?? 'new'}:${typeCodeHint ?? 'certificate'}`}
      documentId={documentId}
      typeCodeHint={typeCodeHint}
    />
  )
}
