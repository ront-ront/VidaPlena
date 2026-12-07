import { TeleconsultationRoomPage } from '@/components/teleconsultations/teleconsultation-room'
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TeleconsultationRoomPage appointmentId={id} />
}
