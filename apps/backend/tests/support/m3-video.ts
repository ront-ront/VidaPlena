import { createHash, randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { WebSocket } from 'ws'
import { startServer } from '../../src/shared/infra/http/bootstrap'
import { createClinicalFixture } from './m2-clinical'

export async function createVideoFixture(
  overrides: Record<string, string> = {},
) {
  const f = await createClinicalFixture(overrides),
    sockets = new Set<WebSocket>()
  let server: Awaited<ReturnType<typeof startServer>> | undefined
  try {
    server = await startServer(
      { ...f.config, port: 0 },
      { ...f.runtime, close: async () => {} },
    )
    const wsUrl = `ws://127.0.0.1:${(server.server.address() as AddressInfo).port}/v1/teleconsultations/signal`,
      remoteVersion = 'm3-remote-test'
    await request(f.app)
      .post('/v1/admin/consent-documents')
      .set('Authorization', f.admin.token)
      .send({
        kind: 'teleconsultation',
        version: remoteVersion,
        bodyReference: 'Termo remoto fictício para testes M3.',
      })
      .expect(201)
    async function open(minor = false) {
      const patient = await f.patient(),
        actor = minor ? await f.patient() : patient
      let guardianLinkId: string | undefined
      if (minor) {
        await f.db.patientProfile.update({
          where: { id: patient.patientId },
          data: { birthDate: new Date('2020-01-01') },
        })
        guardianLinkId = (
          await f.db.guardianLink.create({
            data: {
              patientId: patient.patientId,
              guardianUserId: actor.user.id,
              relationship: 'responsável',
            },
          })
        ).id
        await f.db.consentEvent.create({
          data: {
            patientId: patient.patientId,
            documentVersionId: f.documentId,
            actorUserId: actor.user.id,
            guardianLinkId,
            action: 'accept',
            source: 'portal',
            consentingPersonName: actor.user.fullName,
            consentingRelationship: 'responsável',
          },
        })
      }
      const v = await f.visit(patient),
        base = `/v1/teleconsultations/${v.appointmentId}`,
        professional = f.professionalAccounts[0]
      await request(f.app)
        .post(`${base}/consent`)
        .set('Authorization', actor.token)
        .send({ termVersion: remoteVersion, accepted: true, guardianLinkId })
        .expect(201)
      async function join(account: typeof actor) {
        const csrf = randomBytes(32).toString('base64url')
        await f.db.session.update({
          where: { id: account.session.id },
          data: {
            csrfTokenHash: createHash('sha256').update(csrf).digest('hex'),
          },
        })
        const grant = (
          await request(f.app)
            .post(`${base}/sessions`)
            .set('Authorization', account.token)
            .send({
              clientCapabilities: {
                camera: true,
                microphone: true,
                uploadMbps: f.config.video.minUploadMbps,
                downloadMbps: f.config.video.minDownloadMbps,
                testedAt: new Date().toISOString(),
              },
            })
            .expect(201)
        ).body
        const ws = new WebSocket(`${wsUrl}?ticket=${grant.wsTicket}`, {
          origin: 'http://localhost:3000',
          headers: { Cookie: `vp_csrf=${csrf}` },
        })
        sockets.add(ws)
        await new Promise<void>((resolve, reject) => {
          ws.once('open', resolve)
          ws.once('error', reject)
        })
        return grant
      }
      const grant = await join(actor)
      await join(professional)
      return {
        ...v,
        actor,
        professional,
        grant,
        guardianLinkId,
        base,
        consentPath: `${base}/sessions/${grant.sessionId}/recording-consent`,
      }
    }
    async function clear() {
      for (const ws of sockets) ws.terminate()
      sockets.clear()
      await f.clearActive()
    }
    return {
      ...f,
      waitForSignal: (sessionId: string, type: string) =>
        new Promise<Record<string, unknown>>((resolve, reject) => {
          const watched = [...sockets]
          const cleanup = () => {
            clearTimeout(timer)
            for (const ws of watched) ws.off('message', message)
          }
          const message = (bytes: Buffer) => {
            try {
              const value = JSON.parse(bytes.toString())
              if (value.sessionId === sessionId && value.type === type) {
                cleanup()
                resolve(value)
              }
            } catch {
              /* Other signals are irrelevant. */
            }
          }
          const timer = setTimeout(() => {
            cleanup()
            reject(new Error('Evento WS esperado não chegou.'))
          }, 5000)
          for (const ws of watched) ws.on('message', message)
        }),
      open,
      clear,
      close: async () => {
        try {
          await clear()
        } finally {
          try {
            await server?.close()
          } finally {
            await f.close()
          }
        }
      },
    }
  } catch (error) {
    try {
      await server?.close()
    } finally {
      await f.close()
    }
    throw error
  }
}
