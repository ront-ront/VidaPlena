export type TeleconsultConsentStatus =
  | 'pending'
  | 'accepted'
  | 'refused'
  | 'revoked'
  | 'outdated'

export function teleconsultConsentStatus(
  latest: {
    action: 'accept' | 'refuse' | 'revoke'
    termVersion: string
    appointmentVersion: number
  } | null,
  currentTermVersion: string,
  appointmentVersion: number,
): TeleconsultConsentStatus {
  if (!latest) return 'pending'
  if (latest.action === 'revoke') return 'revoked'
  if (latest.action === 'refuse') return 'refused'
  return latest.termVersion === currentTermVersion &&
    latest.appointmentVersion === appointmentVersion
    ? 'accepted'
    : 'outdated'
}
