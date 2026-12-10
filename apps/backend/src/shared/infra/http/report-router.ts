import { Router } from 'express'
import type { SessionVerifier } from '../../../application/ports/session-verifier'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageReports } from '../../../application/use-cases/manage-reports'
import {
  reportBody,
  reportHeaders,
  reportHistoryQuery,
  reportHistoryResponse,
  reportJobResponse,
  reportParams,
  reportRequestResponse,
  reportTypesResponse,
} from './contracts/reports'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'
export function createReportRouter(
  tokens: SessionVerifier,
  authorize: Authorize,
  service: ManageReports,
) {
  const router = Router()
  router.use(
    '/management/reports',
    accessGuard(tokens, authorize, 'management_indicators'),
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store')
      next()
    },
  )
  router.get('/management/reports/types', async (_req, res) => {
    res.json(reportTypesResponse.parse(await service.types(principalOf(res))))
  })
  router.get('/management/reports', async (req, res) => {
    const { cursor } = parseInput(reportHistoryQuery, req.query)
    res.json(
      reportHistoryResponse.parse(
        await service.list(principalOf(res), cursor, auditContext(req, res)),
      ),
    )
  })
  router.post('/management/reports', async (req, res) => {
    const headers = parseInput(reportHeaders, req.headers),
      body = parseInput(reportBody, req.body)
    const result = await service.request(
      principalOf(res),
      headers['idempotency-key'],
      body,
      auditContext(req, res),
    )
    res
      .status(result.mode === 'sync' ? 200 : 202)
      .json(reportRequestResponse.parse(JSON.parse(JSON.stringify(result))))
  })
  router.get('/management/reports/:jobId', async (req, res) => {
    const { jobId } = parseInput(reportParams, req.params)
    res.json(
      reportJobResponse.parse(
        JSON.parse(
          JSON.stringify(
            await service.get(
              principalOf(res),
              jobId,
              auditContext(req, res),
              'operational',
            ),
          ),
        ),
      ),
    )
  })
  return router
}
