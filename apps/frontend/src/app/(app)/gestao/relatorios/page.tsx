import { Suspense } from 'react'
import { ManagementReportsPage } from '@/components/management/reports-page'
import { LoadingState } from '@/components/ui/feedback'

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ManagementReportsPage />
    </Suspense>
  )
}
