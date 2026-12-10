import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { z } from 'zod'

export async function startPerformanceServer(
  root: string,
  timeoutSeconds = 3600,
) {
  const logPath = join(root, `server-${Date.now()}.jsonl`)
  const log = createWriteStream(logPath, { flags: 'wx', mode: 0o600 })
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', resolve(__dirname, 'server.ts')],
    {
      cwd: resolve(__dirname, '../..'),
      env: { ...process.env, PERF_OUTPUT_DIR: root },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  child.stdout.pipe(log, { end: false })
  child.stderr.pipe(log, { end: false })
  const exited = new Promise<void>((resolveExit) =>
    child.once('close', () => resolveExit()),
  )
  const lines = createInterface({ input: child.stdout })
  let stopping: Promise<void> | undefined
  const stop = () => {
    stopping ??= (async () => {
      if (child.exitCode === null && child.signalCode === null)
        child.kill('SIGTERM')
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([
        exited,
        new Promise<void>((resolveTimeout) => {
          timer = setTimeout(() => {
            child.kill('SIGKILL')
            resolveTimeout()
          }, 10000)
        }),
      ])
      if (timer) clearTimeout(timer)
      await exited
      lines.close()
      await new Promise<void>((resolveClose) => log.end(resolveClose))
    })()
    return stopping
  }
  try {
    const port = await new Promise<number>((resolvePort, reject) => {
      const timer = setTimeout(
        () =>
          reject(new Error('Startup do servidor excedeu o prazo do harness.')),
        timeoutSeconds * 1000,
      )
      const done = () => clearTimeout(timer)
      child.once('error', (error) => {
        done()
        reject(error)
      })
      child.once('exit', () => {
        done()
        reject(new Error('Servidor isolado encerrou antes de ficar pronto.'))
      })
      lines.on('line', (line) => {
        try {
          const payload = JSON.parse(line)
          if (payload.event !== 'performance.server_ready') return
          const ready = z
            .object({
              event: z.literal('performance.server_ready'),
              port: z.number().int().min(1).max(65535),
            })
            .parse(payload)
          done()
          resolvePort(ready.port)
        } catch {
          /* Other private runtime logs are not protocol messages. */
        }
      })
    })
    return { port, pid: child.pid, logPath, stop }
  } catch (error) {
    await stop()
    throw error
  }
}
