import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

/** shadcn/ui Button, themed with the Smart Warehouse brand variants. */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border text-sm font-medium whitespace-nowrap transition-colors select-none outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: 'border-forest bg-forest text-white hover:bg-forest-700',
        green: 'border-green bg-green text-white hover:bg-green-700 dark:text-[#04140d]',
        brand: 'border-brand bg-brand font-semibold [color:var(--color-on-brand)] hover:bg-brand-600',
        secondary: 'border-line-strong bg-surface text-ink hover:bg-canvas',
        outline: 'border-line-strong bg-surface text-ink hover:bg-canvas',
        ghost: 'border-transparent bg-transparent text-ink-2 hover:bg-canvas hover:text-ink',
        destructive: 'border-crit bg-crit text-white hover:bg-crit-500',
        warn: 'border-warn bg-warn text-white hover:bg-warn-500',
        link: 'border-transparent text-brand-700 underline-offset-2 hover:underline',
      },
      size: {
        default: 'px-3.5 py-2',
        sm: 'px-2.5 py-1.5 text-[13px]',
        lg: 'px-5 py-3 text-base',
        icon: 'p-2',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  type,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      // Plain buttons never submit a form by accident; submit buttons opt in with type="submit".
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
