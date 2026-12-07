import type { FullConfig } from '@playwright/test'
import { videoId } from './teleconsultation-api'

// Compile dev routes before opening media. Fast Refresh can otherwise remount
// authentication while the first parallel browser is entering the room.
export default async function warmVideoRoutes(config: FullConfig) {
  const origin = config.projects[0]?.use.baseURL
  if (!origin) throw new Error('Base URL dos testes de vídeo ausente.')
  for (const stage of ['preparo', 'sala']) {
    const response = await fetch(
      new URL(`/teleconsultas/${videoId(8)}/${stage}`, origin),
      { signal: AbortSignal.timeout(60000) },
    )
    if (!response.ok) throw new Error(`Rota de vídeo indisponível: ${stage}`)
    await response.arrayBuffer()
  }
}
