import { IncorporatedSessionFile } from '@/components/teleconsultations/incorporated-session-file'
export default async function Page({
  params,
}: {
  params: Promise<{ patientId: string; id: string }>
}) {
  const { id } = await params
  return <IncorporatedSessionFile incorporationId={id} />
}
