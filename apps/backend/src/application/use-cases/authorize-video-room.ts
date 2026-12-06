import { teleconsultConsentStatus } from '../../domain/rules/teleconsult-consent'
import type { VideoRoom, VideoTransaction } from '../ports/video-sessions'

export async function isVideoRoomCurrent(
  tx: VideoTransaction,
  room: VideoRoom,
  now: Date,
) {
  const c = tx.context,
    a = c.appointment
  return (
    room.status !== 'ended' &&
    !!a &&
    a.modality === 'remote' &&
    ['confirmed', 'waiting', 'in_service'].includes(a.status) &&
    c.dataActive &&
    !!c.term &&
    teleconsultConsentStatus(c.latest, c.term.version, a.version) ===
      'accepted' &&
    room.appointmentVersion === a.version &&
    room.termVersion === c.term.version &&
    room.expiresAt > now &&
    !(await tx.members(room.id)).some(
      (m) => m.reconnectUntil && m.reconnectUntil <= now,
    ) &&
    !(await tx.endRequested(room))
  )
}
export async function isNormalVideoCompletion(
  tx: VideoTransaction,
  room: VideoRoom,
  now: Date,
) {
  const c = tx.context,
    a = c.appointment
  return (
    !!a &&
    a.status === 'completed' &&
    a.version === room.appointmentVersion + 1 &&
    c.dataActive &&
    !!c.term &&
    c.term.version === room.termVersion &&
    teleconsultConsentStatus(
      c.latest,
      c.term.version,
      room.appointmentVersion,
    ) === 'accepted' &&
    room.expiresAt > now &&
    !(await tx.endRequested(room))
  )
}
