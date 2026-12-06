export function recordingConsentStatus(
  event: { termVersion: string; kind: 'grant' | 'reject' | 'revoke' } | null,
  currentVersion: string | null,
) {
  if (!event) return 'pending' as const
  if (event.kind === 'revoke') return 'revoked' as const
  if (!currentVersion || event.termVersion !== currentVersion)
    return 'outdated' as const
  return event.kind === 'grant' ? ('accepted' as const) : ('refused' as const)
}
