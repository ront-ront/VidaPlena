import { z } from 'zod'
import { startServer } from '../../src/shared/infra/http/bootstrap'
import { readFixtureConfig } from './runtime'

async function main() {
  const { PERF_OUTPUT_DIR } = z
    .object({ PERF_OUTPUT_DIR: z.string().min(1) })
    .parse(process.env)
  const { config } = await readFixtureConfig(PERF_OUTPUT_DIR)
  const runtime = await startServer({ ...config, host: '127.0.0.1', port: 0 })
  const address = runtime.server.address()
  if (!address || typeof address === 'string')
    throw new Error('Porta de teste indisponível.')
  process.stdout.write(
    `${JSON.stringify({ event: 'performance.server_ready', port: address.port })}\n`,
  )
  const shutdown = () => {
    void runtime.close().catch(() => {
      process.exitCode = 1
    })
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}
main().catch(() => {
  process.stderr.write(
    'Servidor isolado do ensaio falhou. Consulte os metadados locais.\n',
  )
  process.exitCode = 1
})
