import { runVideoPerformance } from './performance'

runVideoPerformance(process.env)
  .then(({ result, reportPath }) => {
    process.stdout.write(
      `${JSON.stringify({ event: 'video.performance_finished', reportPath, state: result.state, connectedPairs: result.connectedInitially, failedPairs: result.failedPairs, referenceConformity: false })}\n`,
    )
    if (
      result.failedPairs ||
      !result.requestedCapacityMaintained ||
      result.adaptation.state === 'failed' ||
      result.recovery.state === 'failed'
    )
      process.exitCode = 1
    else if (
      result.comparisons.some((row) =>
        [row.width.met, row.height.met, row.fps.met].includes(false),
      )
    )
      process.exitCode = 99
  })
  .catch(() => {
    process.stderr.write(
      'Ensaio de vídeo falhou. Confira configuração, base controle _test, binários e diagnóstico restrito do diretório próprio.\n',
    )
    process.exitCode = 1
  })
