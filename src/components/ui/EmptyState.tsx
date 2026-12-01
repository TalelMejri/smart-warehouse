import type { ReactNode } from 'react'
import { Inbox, type LucideIcon } from 'lucide-react'

export function EmptyState({ title, text, icon: Icon = Inbox, children }: { title: string; text?: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <Icon className="size-8 text-ink-3" />
      <div className="font-medium text-ink">{title}</div>
      {text && <p className="max-w-md text-sm text-ink-2">{text}</p>}
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}
