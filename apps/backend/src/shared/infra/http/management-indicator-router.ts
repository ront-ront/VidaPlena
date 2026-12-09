import { Router } from 'express'
import type { SessionVerifier } from '../../../application/ports/session-verifier'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ReadManagementIndicators } from '../../../application/use-cases/read-management-indicators'
import {
  indicatorsQuery,
  indicatorsResponse,
} from './contracts/management-indicators'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'

export function createManagementIndicatorRouter(
  tokens: SessionVerifier,
  authorize: Authorize,
  service: ReadManagementIndicators,
) {
  const router = Router()
  router.get(
    '/management/indicators',
    accessGuard(tokens, authorize, 'management_indicators'),
    async (req, res) => {
      const result = await service.execute(
        principalOf(res),
        parseInput(indicatorsQuery, req.query),
        auditContext(req, res),
      )
      res.setHeader('Cache-Control', 'no-store')
      res.json(indicatorsResponse.parse(result))
    },
  )
  return router
}
