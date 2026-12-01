import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

/** shadcn/ui Badge with the compact industrial "chip" shape. Colors come from className. */
const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-xs px-1.5 py-0.5 text-[12px] leading-4 font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'bg-canvas text-ink-2',
        success: 'bg-green-50 text-green-700',
        warning: 'bg-warn-100 text-warn',
        destructive: 'bg-crit-100 text-crit',
        info: 'bg-info-50 text-info',
      },
      size: {
        sm: '',
        md: 'px-2 py-1 text-[13px]',
      },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
  },
)

function Badge({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span'
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant, size }), className)} {...props} />
}

export { Badge, badgeVariants }
