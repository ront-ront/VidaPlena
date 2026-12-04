import { AuthoredEvolutions } from '@/components/clinical/evolution-reader'
export default async function AuthoredEvolutionsPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string | string[] }>
}) {
  const { patientId } = await searchParams
  return (
    <AuthoredEvolutions
      key={typeof patientId === 'string' ? patientId : ''}
      patientId={typeof patientId === 'string' ? patientId : ''}
    />
  )
}
