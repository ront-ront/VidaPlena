import { type ErrorRequestHandler, type RequestHandler, Router } from 'express'
import { ApplicationError } from '../../../application/errors/application-error'
import type { AuditWriter } from '../../../application/ports/audit-writer'
import type { AccessTokens } from '../../../application/ports/authentication'
import type { VideoPolicy } from '../../../application/ports/video-sessions'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageVideoSessions } from '../../../application/use-cases/manage-video-sessions'
import { teleconsultParams } from './contracts/teleconsult-consent'
import {
  createVideoBody,
  endVideoBody,
  videoParams,
} from './contracts/video-sessions'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'

export function createVideoSessionRouter(
  tokens: AccessTokens,
  authorize: Authorize,
  service: ManageVideoSessions,
  policy: VideoPolicy,
  audit: AuditWriter,
) {
  const router = Router(),
    session = accessGuard(tokens, authorize, 'session')
  const probes = new Map<string, { until: number; count: number }>()
  router.use('/teleconsultations', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-transform')
    next()
  })
  const deviceCheck = (actor: ReturnType<typeof principalOf>) => {
    if (!policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    if (
      !actor.roles.some((role) => role === 'patient' || role === 'professional')
    )
      throw new ApplicationError('FORBIDDEN')
    return { policy: service.publicPolicy() }
  }
  router.get('/teleconsultations/device-check', session, (_req, res) =>
    res.json(deviceCheck(principalOf(res))),
  )
  router.get(
    '/teleconsultations/:appointmentId/preflight',
    session,
    async (req, res) => {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      res.json(await service.preflight(principalOf(res), appointmentId))
    },
  )
  const networkProbe: RequestHandler = async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST')
      res.sendStatus(405)
      return
    }
    const actor = principalOf(res)
    if (req.params.appointmentId) {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      await service.preflight(actor, appointmentId)
    } else deviceCheck(actor)
    const now = Date.now()
    for (const [key, entry] of probes)
      if (entry.until <= now) probes.delete(key)
    const limit = probes.get(actor.userId) ?? { until: now + 60000, count: 0 }
    if (++limit.count > policy.probeRequestsPerMinute) {
      res.setHeader('Retry-After', Math.ceil((limit.until - now) / 1000))
      throw new ApplicationError('RATE_LIMITED')
    }
    probes.set(actor.userId, limit)
    if (req.method === 'GET') {
      res
        .type('application/octet-stream')
        .setHeader('Content-Encoding', 'identity')
      res.send(Buffer.alloc(policy.probeBytes))
      return
    }
    if (
      req.get('content-type') !== 'application/octet-stream' ||
      (req.get('content-encoding') &&
        req.get('content-encoding') !== 'identity') ||
      req.get('content-length') !== String(policy.probeBytes)
    )
      throw new ApplicationError('VALIDATION_ERROR')
    let bytes = 0
    for await (const chunk of req) {
      bytes += chunk.length
      if (
        bytes > policy.probeBytes ||
        !Buffer.from(chunk).every((byte) => byte === 0)
      )
        throw new ApplicationError('VALIDATION_ERROR')
    }
    if (bytes !== policy.probeBytes)
      throw new ApplicationError('VALIDATION_ERROR')
    res.json({ bytes })
  }
  router.all('/teleconsultations/network-probe', session, networkProbe)
  router.all(
    '/teleconsultations/:appointmentId/network-probe',
    session,
    networkProbe,
  )
  router.post(
    '/teleconsultations/:appointmentId/sessions',
    session,
    async (req, res) => {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      res
        .status(201)
        .json(
          await service.create(
            principalOf(res),
            appointmentId,
            parseInput(createVideoBody, req.body).clientCapabilities,
            auditContext(req, res),
          ),
        )
    },
  )
  router.get(
    '/teleconsultations/:appointmentId/sessions/:id',
    session,
    async (req, res) => {
      const { appointmentId, id } = parseInput(videoParams, req.params)
      res.json(await service.read(principalOf(res), appointmentId, id))
    },
  )
  router.post(
    '/teleconsultations/:appointmentId/sessions/:id/end',
    session,
    async (req, res) => {
      const { appointmentId, id } = parseInput(videoParams, req.params)
      res.json(
        await service.end(
          principalOf(res),
          appointmentId,
          id,
          parseInput(endVideoBody, req.body).reason,
          auditContext(req, res),
        ),
      )
    },
  )
  const denied: ErrorRequestHandler = async (error, req, res, next) => {
    if (
      [req.route?.path]
        .flat()
        .some(
          (path) =>
            typeof path === 'string' && path.includes('/teleconsultations/'),
        )
    ) {
      const actor = res.locals.principal
      try {
        await audit.append({
          ...auditContext(req, res),
          actorUserId: actor?.userId,
          actorRoles: actor?.roles ?? [],
          action: 'video.access_denied',
          resourceType: 'VideoSession',
          resourceId:
            typeof req.params.appointmentId === 'string'
              ? req.params.appointmentId
              : 'video',
          metadata: {
            reasonCode:
              error instanceof ApplicationError ? error.code : 'unavailable',
          },
        })
      } catch {
        /* The request remains denied if the audit sink is unavailable. */
      }
    }
    next(error)
  }
  router.use(denied)
  return router
}
