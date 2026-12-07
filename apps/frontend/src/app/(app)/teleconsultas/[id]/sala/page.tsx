import { PatientVideoRoomPage } from '@/components/teleconsultations/patient-video-room'
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <PatientVideoRoomPage appointmentId={id} />
}
