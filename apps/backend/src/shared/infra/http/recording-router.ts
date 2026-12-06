import { Router } from 'express'
import type { AccessTokens } from '../../../application/ports/authentication'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageFiles } from '../../../application/use-cases/manage-files'
import type { ManageRecordingDeletion } from '../../../application/use-cases/manage-recording-deletion'
import type { ManageRecordings } from '../../../application/use-cases/manage-recordings'
import { recordingRevokeBody } from './contracts/recordings'
import { videoParams } from './contracts/video-sessions'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'
import { parseRecordingMultipart } from './recording-multipart'
export function createRecordingRouter(
  tokens: AccessTokens,
  authorize: Authorize,
  service: ManageRecordings,
  files: ManageFiles,
  maxBytes: number,
  deletion: ManageRecordingDeletion,
) {
  const router = Router(),
    session = accessGuard(tokens, authorize, 'session'),
    path = '/teleconsultations/:appointmentId/sessions/:id/recordings'
  router.post(`${path}/revoke`, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params)
    parseInput(recordingRevokeBody, req.body)
    res.json(
      await deletion.revoke(
        principalOf(res),
        appointmentId,
        id,
        auditContext(req, res),
      ),
    )
  })
  router.get(path, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params)
    res.json(
      await service.list(
        principalOf(res),
        appointmentId,
        id,
        auditContext(req, res),
      ),
    )
  })
  router.post(path, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params),
      actor = principalOf(res),
      context = auditContext(req, res)
    const saved = await parseRecordingMultipart(
      req,
      actor,
      appointmentId,
      id,
      service,
      files,
      context,
      maxBytes,
    )
    try {
      res
        .status(201)
        .json(await service.commit(actor, saved.intent, saved.fileId, context))
    } catch (error) {
      await files.discardUnlinked(saved.fileId)
      throw error
    }
  })
  return router
}
