import { Suspense } from 'react'
import { AuditPageView } from '@/components/audit/audit-page'
import { LoadingState } from '@/components/ui/feedback'

export default function AuditPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AuditPageView />
    </Suspense>
  )
}
