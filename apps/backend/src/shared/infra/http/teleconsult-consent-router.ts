import { Router } from 'express'
import type { AccessTokens } from '../../../application/ports/authentication'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageTeleconsultConsent } from '../../../application/use-cases/manage-teleconsult-consent'
import {
  teleconsultConsentBody,
  teleconsultParams,
  teleconsultRevokeBody,
} from './contracts/teleconsult-consent'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'

export function createTeleconsultConsentRouter(
  tokens: AccessTokens,
  authorize: Authorize,
  service: ManageTeleconsultConsent,
) {
  const router = Router()
  const session = accessGuard(tokens, authorize, 'session')
  router.use('/teleconsultations', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  router.get(
    '/teleconsultations/:appointmentId/terms',
    session,
    async (req, res) => {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      res.json(
        await service.terms(
          principalOf(res),
          appointmentId,
          auditContext(req, res),
        ),
      )
    },
  )
  router.post(
    '/teleconsultations/:appointmentId/consent',
    session,
    async (req, res) => {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      res
        .status(201)
        .json(
          await service.record(
            principalOf(res),
            appointmentId,
            parseInput(teleconsultConsentBody, req.body),
            auditContext(req, res),
          ),
        )
    },
  )
  router.post(
    '/teleconsultations/:appointmentId/consent/revoke',
    session,
    async (req, res) => {
      const { appointmentId } = parseInput(teleconsultParams, req.params)
      const { termVersion } = parseInput(teleconsultRevokeBody, req.body)
      res
        .status(201)
        .json(
          await service.revoke(
            principalOf(res),
            appointmentId,
            termVersion,
            auditContext(req, res),
          ),
        )
    },
  )
  return router
}
