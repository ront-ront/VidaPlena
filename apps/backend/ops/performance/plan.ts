import { createHash } from 'node:crypto'
import { z } from 'zod'

export const performanceProfile = z.enum([
  'reference-base',
  'reference-data-3x',
  'local-5gb-base',
  'local-5gb-data-3x',
  'smoke',
])
export const performancePlanInput = z.strictObject({
  profile: performanceProfile,
  seed: z.string().min(1).max(100).default('vidaplena-m4-v1'),
  baseDate: z.iso.date(),
})
export type PerformancePlan = ReturnType<typeof makePerformancePlan>
export function deterministicId(seed: string, kind: string, index: number) {
  const hex = createHash('sha256')
    .update(JSON.stringify(['vidaplena-perf-v1', seed, kind, index]))
    .digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}
export function syntheticCpf(index: number) {
  let cpf = String(900000000 + index)
  for (const length of [9, 10]) {
    const sum = [...cpf].reduce(
      (total, digit, i) => total + Number(digit) * (length + 1 - i),
      0,
    )
    const check = (sum * 10) % 11
    cpf += check === 10 ? '0' : String(check)
  }
  return cpf
}
export function makePerformancePlan(raw: z.input<typeof performancePlanInput>) {
  const input = performancePlanInput.parse(raw)
  const multiplier = input.profile.endsWith('data-3x') ? 3 : 1
  const local = input.profile.startsWith('local-5gb-')
  const patients =
    input.profile === 'smoke' ? 16 : (local ? 250 : 5000) * multiplier
  const professionals = input.profile === 'smoke' ? 2 : 30
  const historical = patients * 20,
    heavy = 300
  const future = input.profile === 'smoke' ? 16 : patients * 2
  const attachments = Math.floor(historical / 5),
    attachmentBytes = 1024 * 1024
  // IDs/content/relationships are deterministic; encrypted IVs/storage keys/credentials stay random.
  const perPatient = (index: number) =>
    index === 0
      ? heavy
      : Math.floor((historical - heavy) / (patients - 1)) +
        (index - 1 < (historical - heavy) % (patients - 1) ? 1 : 0)
  const fingerprint = createHash('sha256')
  for (const kind of ['patient', 'professional', 'appointment', 'evolution']) {
    const count =
      kind === 'patient'
        ? patients
        : kind === 'professional'
          ? professionals
          : kind === 'appointment'
            ? historical + future
            : historical
    for (let i = 0; i < count; i++)
      fingerprint.update(deterministicId(input.seed, kind, i))
  }
  fingerprint.update(
    JSON.stringify({
      ...input,
      patients,
      professionals,
      historical,
      heavy,
      future,
      attachments,
      attachmentBytes,
    }),
  )
  return {
    ...input,
    version: 'vidaplena-perf-v1',
    reference: input.profile.startsWith('reference-'),
    patients,
    professionals,
    historical,
    heavy,
    future,
    attachments,
    attachmentBytes,
    estimatedFileBytes: attachments * (attachmentBytes + 28),
    fingerprint: fingerprint.digest('hex'),
    perPatient,
  }
}
