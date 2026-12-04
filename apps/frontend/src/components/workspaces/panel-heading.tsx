'use client'

import { type ComponentProps, useContext } from 'react'
import { PanelGuardContext } from './panel-guard'

// Keep standalone pages and embedded panels on the same functional component.
export function PanelHeading({ className, ...props }: ComponentProps<'h1'>) {
  const embedded = useContext(PanelGuardContext) !== null
  const Heading = embedded ? 'h3' : 'h1'
  return (
    <Heading
      {...props}
      className={
        embedded ? className?.replace(/text-(?:2|3)xl/g, 'text-xl') : className
      }
    />
  )
}
