import type { ReactNode } from 'react'

type Props = { title: string; children?: ReactNode; className?: string }

export default function Panel({ title, children, className = '' }: Props) {
  return (
    <section className={`flex min-h-0 min-w-0 flex-col border border-line ${className}`}>
      <header className="flex items-center justify-between border-b border-line px-3 py-1 text-xs text-dim">
        <span>[ {title} ]</span>
        <span className="text-accent">●</span>
      </header>
      <div className="min-h-0 min-w-0 flex-1 overflow-hidden p-3 text-sm">{children}</div>
    </section>
  )
}