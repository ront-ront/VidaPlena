import { PreparationPage } from '@/components/teleconsultations/preparation-page'
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <PreparationPage appointmentId={id} />
}
