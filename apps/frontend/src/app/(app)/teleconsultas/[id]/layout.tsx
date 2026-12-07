import type { ReactNode } from 'react'
import { VideoEntryProvider } from '@/components/teleconsultations/video-entry-provider'
export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ id: string }>
  children: ReactNode
}) {
  const { id } = await params
  return <VideoEntryProvider appointmentId={id}>{children}</VideoEntryProvider>
}
