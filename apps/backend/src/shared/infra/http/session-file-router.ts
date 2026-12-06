import { Router } from 'express'
import type { AccessTokens } from '../../../application/ports/authentication'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageFiles } from '../../../application/use-cases/manage-files'
import type { ManageSessionFiles } from '../../../application/use-cases/manage-session-files'
import {
  clinicalSessionFileParams,
  sessionFileIncorporationBody,
  sessionFileParams,
} from './contracts/session-files'
import { videoParams } from './contracts/video-sessions'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'
import { parseSessionFileMultipart } from './session-file-multipart'

export function createSessionFileRouter(
  tokens: AccessTokens,
  authorize: Authorize,
  service: ManageSessionFiles,
  files: ManageFiles,
  maxBytes: number,
) {
  const router = Router(),
    session = accessGuard(tokens, authorize, 'session'),
    base = '/teleconsultations/:appointmentId/sessions/:id/files'
  router.get('/clinical/session-files/:id', session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { id } = parseInput(clinicalSessionFileParams, req.params)
    res.json(
      await service.clinicalDetail(
        principalOf(res),
        id,
        auditContext(req, res),
      ),
    )
  })
  router.get(base, session, async (req, res) => {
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
  router.post(base, session, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const { appointmentId, id } = parseInput(videoParams, req.params),
      actor = principalOf(res),
      context = auditContext(req, res)
    const uploaded = await parseSessionFileMultipart(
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
        .json(
          await service.commit(
            actor,
            uploaded.intent,
            uploaded.fileId,
            context,
          ),
        )
    } catch (error) {
      await files.discardUnlinked(uploaded.fileId)
      throw error
    }
  })
  router.post(
    `${base}/:sharedFileId/attach-to-record`,
    session,
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      const { appointmentId, id, sharedFileId } = parseInput(
        sessionFileParams,
        req.params,
      )
      res
        .status(201)
        .json(
          await service.attach(
            principalOf(res),
            appointmentId,
            id,
            sharedFileId,
            parseInput(sessionFileIncorporationBody, req.body),
            auditContext(req, res),
          ),
        )
    },
  )
  return router
}
