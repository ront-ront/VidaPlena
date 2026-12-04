import { EvolutionReader } from '@/components/clinical/evolution-reader'
export default async function EvolutionPage({
  params,
}: {
  params: Promise<{ evolutionId: string }>
}) {
  const { evolutionId } = await params
  return <EvolutionReader key={evolutionId} evolutionId={evolutionId} />
}
