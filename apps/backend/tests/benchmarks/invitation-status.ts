import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { ProvisioningStore } from '../../src/application/ports/provisioning-store'
import { invitationFixture } from '../support/invitation-status'

async function main() {
  const [output, legacyPath] = process.argv.slice(2)
  assert.ok(output && legacyPath)
  const { PrismaProvisioningStore: LegacyStore } = await import(
    pathToFileURL(legacyPath).href
  )
  const f = await invitationFixture()
  try {
    const previous: Pick<ProvisioningStore, 'transaction' | 'list'> =
      new LegacyStore(f.db)
    const oldService = f.withStore({
      transaction: previous.transaction.bind(previous),
      list: previous.list.bind(previous),
      readPatientInvitation: (run) => previous.transaction(run),
    })
    const current = f.service,
      actor = f.actor(f.admin),
      cases: string[] = []
    async function compare(patientId: string, label: string) {
      async function result(service: typeof current) {
        try {
          return {
            result: await service.patientInvitationStatus(actor, patientId),
          }
        } catch (error) {
          return { code: (error as { code: string }).code }
        }
      }
      assert.deepEqual(await result(current), await result(oldService), label)
      cases.push(label)
    }
    const invited = await f.patient()
    await compare(invited.patientId, 'invited/active consent')
    for (const status of ['active', 'inactive', 'locked', 'invited'] as const) {
      await f.db.user.update({
        where: { id: invited.user.id },
        data: { status },
      })
      await compare(invited.patientId, `target ${status}`)
    }
    for (const consent of ['refuse', 'revoke'] as const) {
      const patient = await f.patient(consent)
      await compare(patient.patientId, consent)
    }
    const p = await f.patient()
    await f.db.userRoleAssignment.updateMany({
      where: { userId: p.user.id },
      data: { revokedAt: new Date() },
    })
    await compare(p.patientId, 'target without role')
    await f.db.userRoleAssignment.create({
      data: { userId: p.user.id, roleCode: 'professional' },
    })
    await compare(p.patientId, 'target professional')
    await f.db.patientProfile.update({
      where: { id: p.patientId },
      data: { userId: null },
    })
    await compare(p.patientId, 'no own account')
    await compare('00000000-0000-4000-8000-000000000001', 'missing patient')
    for (const change of ['mfa', 'session'] as const) {
      await f.db.session.update({
        where: { id: f.admin.session.id },
        data:
          change === 'mfa'
            ? { mfaVerifiedAt: null }
            : { revokedAt: new Date() },
      })
      await compare(invited.patientId, `invalid actor ${change}`)
      await f.db.session.update({
        where: { id: f.admin.session.id },
        data: { revokedAt: null, mfaVerifiedAt: new Date() },
      })
    }
    const sample = await f.patient(),
      actors = await Promise.all(
        Array.from({ length: 8 }, () => f.account('admin')),
      )
    const sequential: Record<string, number[]> = { before: [], after: [] },
      batches: Record<string, number[]> = { before: [], after: [] }
    const services = { before: oldService, after: current }
    for (let round = 0; round < 36; round++)
      for (const label of round % 2
        ? (['after', 'before'] as const)
        : (['before', 'after'] as const)) {
        const start = performance.now()
        await services[label].patientInvitationStatus(actor, sample.patientId)
        if (round >= 6) sequential[label].push(performance.now() - start)
      }
    for (let round = 0; round < 12; round++)
      for (const label of round % 2
        ? (['after', 'before'] as const)
        : (['before', 'after'] as const)) {
        const start = performance.now()
        const values = await Promise.all(
          actors.map((a) =>
            services[label].patientInvitationStatus(
              f.actor(a),
              sample.patientId,
            ),
          ),
        )
        assert.ok(values.every((v) => v.canResend))
        if (round >= 2) batches[label].push(performance.now() - start)
      }
    function stats(values: number[]) {
      const ordered = values.toSorted((a, b) => a - b)
      return {
        count: values.length,
        minMs: ordered[0],
        medianMs:
          (ordered[(ordered.length - 1) >> 1] + ordered[ordered.length >> 1]) /
          2,
        maxMs: ordered.at(-1),
        rawMs: values,
      }
    }
    await f.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: 'new-term',
        bodyReference: 'Outro termo fictício',
        effectiveAt: new Date(),
        publishedBy: f.admin.user.id,
      },
    })
    await compare(sample.patientId, 'new current term, old acceptance')
    await writeFile(
      output,
      `${JSON.stringify(
        {
          spec: 'BE-010/P-108',
          previousRevision: '766f754',
          semanticCases: cases,
          sequential: {
            before: stats(sequential.before),
            after: stats(sequential.after),
          },
          eightDistinctActorsBatch: {
            before: stats(batches.before),
            after: stats(batches.after),
          },
          limitation:
            'Local use-case timing and full batch wall time, not HTTP p95 or SLO; eight distinct actors avoid intentional per-session activity row serialization. No performance target changed.',
        },
        null,
        2,
      )}\n`,
    )
    console.log(
      JSON.stringify({
        semanticCases: cases.length,
        sequentialSamplesPerRevision: 30,
        batchSamplesPerRevision: 10,
      }),
    )
  } finally {
    await f.close()
  }
}
void main()
