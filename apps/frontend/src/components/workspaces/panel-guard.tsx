'use client'

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'

export type PanelPolicy = { dirty: boolean; busy: boolean }
export const PanelGuardContext = createContext<
  ((id: string, policy: PanelPolicy) => () => void) | null
>(null)

export function usePanelGuard(dirty: boolean, busy = false) {
  const register = useContext(PanelGuardContext)
  const id = useId()
  useEffect(() => register?.(id, { dirty, busy }), [register, id, dirty, busy])
}

// A successful receipt establishes a new baseline. Failed submissions never do.
// Used only for navigation; values remain in component memory, never storage.
export function usePanelFormGuard(
  value: unknown,
  receipt: unknown,
  busy = false,
) {
  const snapshot = JSON.stringify(value)
  const [baseline, setBaseline] = useState(snapshot)
  const lastReceipt = useRef(receipt)
  useEffect(() => {
    if (receipt && receipt !== lastReceipt.current) setBaseline(snapshot)
    lastReceipt.current = receipt
  }, [receipt, snapshot])
  usePanelGuard(snapshot !== baseline, busy)
}
