import type { FullConfig } from '@playwright/test'
import { id } from './agenda-data'
import { videoId } from './teleconsultation-api'

// Compile dev routes before opening media. Fast Refresh can otherwise remount
// authentication while the first parallel browser is entering the room.
export default async function warmVideoRoutes(config: FullConfig) {
  const origin = config.projects[0]?.use.baseURL
  if (!origin) throw new Error('Base URL dos testes de vídeo ausente.')
  const routes = ['preparo', 'sala'].map(
    (stage) => `/teleconsultas/${videoId(8)}/${stage}`,
  )
  routes.push(`/prontuarios/${id(11)}/arquivos-sessao/${videoId(701)}`)
  for (const route of routes) {
    const response = await fetch(new URL(route, origin), {
      signal: AbortSignal.timeout(60000),
    })
    if (!response.ok) throw new Error(`Rota de vídeo indisponível: ${route}`)
    await response.arrayBuffer()
  }
}
