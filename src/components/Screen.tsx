import type { ReactNode } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Les briques communes des écrans (style Notion) : la même largeur, le même grand titre, la même ligne de chiffres
 * et les mêmes bandeaux d'alerte partout. Un écran neuf s'écrit avec elles plutôt qu'avec ses propres classes.
 */

/** La colonne centrée d'un écran. `wide` : pour les grands tableaux. */
export function Screen({ children, wide = false, className }: { children: ReactNode; wide?: boolean; className?: string }) {
  return <div className={cn('mx-auto px-12 pb-16 pt-10', wide ? 'max-w-6xl' : 'max-w-5xl', className)}>{children}</div>
}

/** Le grand titre d'un écran, avec un nombre discret, une phrase dessous et les boutons à droite. */
export function ScreenHeader({ title, count, subtitle, actions, back }: {
  title: ReactNode
  count?: number | string
  subtitle?: ReactNode
  actions?: ReactNode
  /** Un lien « ← … » au-dessus du titre. */
  back?: ReactNode
}) {
  return (
    <header className="mb-6">
      {back && <div className="mb-3">{back}</div>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 break-words text-3xl font-bold">
          {title}
          {count !== undefined && <span className="ml-2.5 align-middle text-base font-normal tabular-nums text-[var(--fg-muted)]">{count}</span>}
        </h1>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {subtitle && <p className="mt-1 text-sm text-[var(--fg-muted)] first-letter:uppercase">{subtitle}</p>}
    </header>
  )
}

/** Une ligne de chiffres séparés par de fins traits. */
export function FigureStrip({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('figure-strip grid grid-cols-2 gap-y-3 md:grid-cols-4', className)}>{children}</div>
}

/** Un chiffre clé. `tone` colore le chiffre et sa ligne d'aide ; `onClick` le rend cliquable. */
export function Figure({ label, value, hint, tone, onClick }: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  tone?: 'danger' | 'warn' | 'ok'
  onClick?: () => void
}) {
  const color = tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'ok' ? 'text-ok' : ''
  const body = (
    <>
      <div className="truncate text-xs text-[var(--fg-muted)]">{label}</div>
      <div className={cn('text-xl font-semibold tabular-nums', color)}>{value}</div>
      {hint && <div className={cn('truncate text-xs', color || 'text-[var(--fg-muted)]')}>{hint}</div>}
    </>
  )
  const cls = 'min-w-0 py-2 text-left'
  return onClick
    ? <button onClick={onClick} className={cn(cls, 'rounded hover:bg-[var(--bg-hover)]')}>{body}</button>
    : <div className={cls}>{body}</div>
}

/** Un bandeau d'information ou d'alerte, avec un lien d'action facultatif. */
export function Notice({ tone = 'info', children, action, className }: {
  tone?: 'info' | 'warn' | 'danger'
  children: ReactNode
  action?: { label: string; onClick: () => void }
  className?: string
}) {
  const Icon = tone === 'info' ? Info : AlertTriangle
  return (
    <div
      role={tone === 'info' ? 'note' : 'alert'}
      className={cn(
        'mb-5 flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm',
        tone === 'warn' && 'border-warn/40 bg-warn/10',
        tone === 'danger' && 'border-danger/40 bg-danger/10',
        tone === 'info' && 'border-[var(--border)] bg-[var(--bg-side)]',
        className,
      )}
    >
      <Icon size={16} className={cn('mt-0.5 shrink-0', tone === 'warn' ? 'text-warn' : tone === 'danger' ? 'text-danger' : 'text-[var(--fg-muted)]')} />
      <div className="min-w-0 flex-1">
        {children}
        {action && <> <button className="text-[var(--accent)] hover:underline" onClick={action.onClick}>{action.label}</button></>}
      </div>
    </div>
  )
}
