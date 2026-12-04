'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useAuth } from '@/components/auth-provider'
import { LoadingState } from '@/components/ui/feedback'
import { defaultDestination } from '@/lib/work-areas'
export default function Page() {
  const { user } = useAuth(),
    router = useRouter()
  useEffect(() => {
    if (user) router.replace(defaultDestination(user.roles))
  }, [user, router])
  return <LoadingState label="Abrindo sua área de trabalho…" />
}
