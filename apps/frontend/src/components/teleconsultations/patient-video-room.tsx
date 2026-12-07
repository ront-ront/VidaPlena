'use client'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { PreparationPage } from './preparation-page'
import { useBrowserVideoRoom } from './use-browser-video-room'
import { VideoRoomFrame } from './video-room-frame'
export function PatientVideoRoomPage({
  appointmentId,
}: {
  appointmentId: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (
    !user.roles.includes('patient') ||
    !z.uuid().safeParse(appointmentId).success
  )
    return <ForbiddenState />
  return (
    <PatientRoom
      key={`${user.id}:${appointmentId}`}
      appointmentId={appointmentId}
    />
  )
}
function PatientRoom({ appointmentId }: { appointmentId: string }) {
  const { entry, setEntry, snapshot, call } = useBrowserVideoRoom(
    appointmentId,
    'patient',
  )
  if (!entry)
    return <PreparationPage appointmentId={appointmentId} onEnter={setEntry} />
  return (
    <VideoRoomFrame
      appointmentId={appointmentId}
      participantRole="patient"
      snapshot={snapshot}
      call={call}
    />
  )
}
