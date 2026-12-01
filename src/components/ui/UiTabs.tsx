import type { LucideIcon } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from './tabs'

export interface TabDef {
  id: string
  label: string
  icon?: LucideIcon
  count?: number
}

/** Tab strip (shadcn/ui Tabs). The panels are rendered by the caller from `value`. */
export function UiTabs({ tabs, value, onChange }: { tabs: TabDef[]; value: string; onChange: (id: string) => void }) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.icon && <tab.icon />}
            {tab.label}
            {tab.count !== undefined && <span className="code rounded-xs bg-canvas px-1.5 text-[11px] text-ink-2">{tab.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
