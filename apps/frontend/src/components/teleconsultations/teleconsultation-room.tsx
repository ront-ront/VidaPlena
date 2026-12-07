'use client'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { ApiError } from '@/services/api-client'
import { type VideoRole, videoSessions } from '@/services/video-sessions'
import { PatientVideoRoomPage } from './patient-video-room'
import { ProfessionalVideoRoom } from './professional-video-room'
export function TeleconsultationRoomPage({
  appointmentId,
}: {
  appointmentId: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (
    !z.uuid().safeParse(appointmentId).success ||
    !user.roles.some((role) => ['patient', 'professional'].includes(role))
  )
    return <ForbiddenState />
  return (
    <AuthorizedRoom
      key={`${user.id}:${appointmentId}`}
      appointmentId={appointmentId}
    />
  )
}
function AuthorizedRoom({ appointmentId }: { appointmentId: string }) {
  const [role, setRole] = useState<VideoRole | null>(null),
    [error, setError] = useState<unknown>(null),
    [epoch, setEpoch] = useState(0)
  useEffect(() => {
    void epoch
    const controller = new AbortController()
    setRole(null)
    setError(null)
    void videoSessions
      .role(appointmentId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setRole(value)
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause)
      })
    return () => controller.abort()
  }, [appointmentId, epoch])
  if (error instanceof ApiError && [403, 404].includes(error.status))
    return <ForbiddenState />
  if (error)
    return (
      <ErrorState
        title="Não foi possível conferir sua entrada"
        nextStep="Tente novamente ou confira o atendimento pela agenda."
        onRetry={() => setEpoch((value) => value + 1)}
      />
    )
  if (!role) return <LoadingState label="Conferindo sua participação…" />
  return role === 'professional' ? (
    <ProfessionalVideoRoom appointmentId={appointmentId} />
  ) : (
    <PatientVideoRoomPage appointmentId={appointmentId} />
  )
}
