import * as React from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fieldClass } from './input'

/**
 * shadcn/ui NativeSelect. A real <select> keeps mobile pickers, form semantics and
 * automation (`selectOption`) working. `wrapperClassName` sizes the wrapper (full width by default).
 */
function NativeSelect({
  className,
  wrapperClassName,
  ...props
}: React.ComponentProps<'select'> & { wrapperClassName?: string }) {
  return (
    <div className={cn('group/native-select relative w-full has-[select:disabled]:opacity-60', wrapperClassName)} data-slot="native-select-wrapper">
      <select data-slot="native-select" className={cn(fieldClass, 'appearance-none pe-8', className)} {...props} />
      <ChevronDownIcon
        className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3 select-none"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  )
}

function NativeSelectOption(props: React.ComponentProps<'option'>) {
  return <option data-slot="native-select-option" {...props} />
}

export { NativeSelect, NativeSelectOption }
