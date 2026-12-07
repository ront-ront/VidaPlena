import { Router } from 'express'
import type { AccessTokens } from '../../../application/ports/authentication'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageRecordingConsent } from '../../../application/use-cases/manage-recording-consent'
import {
  recordingConsentBody,
  recordingControlBody,
} from './contracts/recording-consent'
import { videoParams } from './contracts/video-sessions'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'

export function createRecordingConsentRouter(
  tokens: AccessTokens,
  authorize: Authorize,
  service: ManageRecordingConsent,
) {
  const router = Router(),
    session = accessGuard(tokens, authorize, 'session'),
    path = '/teleconsultations/:appointmentId/sessions/:id/recording-consent'
  router.get(path, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params)
    res.json(
      await service.read(
        principalOf(res),
        appointmentId,
        id,
        auditContext(req, res),
      ),
    )
  })
  router.post(path, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params)
    res
      .status(201)
      .json(
        await service.record(
          principalOf(res),
          appointmentId,
          id,
          parseInput(recordingConsentBody, req.body),
          auditContext(req, res),
        ),
      )
  })
  router.post(
    '/teleconsultations/:appointmentId/sessions/:id/recording-control',
    session,
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      const { appointmentId, id } = parseInput(videoParams, req.params)
      res.json(
        await service.control(
          principalOf(res),
          appointmentId,
          id,
          parseInput(recordingControlBody, req.body),
          auditContext(req, res),
        ),
      )
    },
  )
  return router
}
