import * as React from 'react'
import { cn } from '@/lib/utils'

/** Shared field styling for inputs, selects and textareas. */
export const fieldClass =
  'w-full min-w-0 rounded-sm border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none transition-[color,box-shadow] placeholder:text-ink-3 focus:border-green focus:ring-2 focus:ring-green/25 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-3 aria-invalid:border-crit'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return <input type={type} data-slot="input" className={cn(fieldClass, className)} {...props} />
}

export { Input }
