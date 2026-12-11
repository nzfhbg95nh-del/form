import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { TabRail } from './TabRail'

/** Vrai quand une page des Réglages a une saisie pas encore enregistrée (Mon entreprise). */
export const unsavedSettings = { dirty: false }

/** Titre d'une page de réglages : grand titre et une phrase d'explication. */
export function SettingsHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 className="text-[22px] font-semibold leading-tight">{title}</h1>
      {subtitle && <p className="settings-hint mt-1.5 max-w-[60ch] text-sm leading-relaxed">{subtitle}</p>}
    </header>
  )
}

/** Un groupe de réglages, comme dans Notion : un titre souligné d'un trait fin, sans cadre, puis les lignes. */
export function SettingsSection({ title, description, icon, children }: { title: string; description?: ReactNode; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="settings-section mb-10 last:mb-0" data-setting={title}>
      <h2 className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5 text-[15px] font-semibold">
        {icon && <span className="text-[var(--fg-muted)]">{icon}</span>}
        {title}
      </h2>
      {description && <p className="settings-hint mt-3 max-w-[64ch] text-[13px] leading-relaxed">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/**
 * Un réglage sur une ligne : son nom et une petite explication à gauche, le contrôle (menu, interrupteur, bouton) à droite.
 * `stack` : le contrôle passe sous le texte (champ long, liste de couleurs…).
 */
export function SettingRow({ label, hint, children, stack = false }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; stack?: boolean }) {
  return (
    <div className={'settings-row py-3 ' + (stack ? 'block' : 'flex items-center justify-between gap-10')} data-setting={typeof label === 'string' ? label : undefined}>
      <div className="min-w-0">
        <div className="text-sm text-[var(--fg)]">{label}</div>
        {hint && <div className="settings-hint mt-0.5 max-w-[56ch] text-xs leading-snug">{hint}</div>}
      </div>
      {children && <div className={stack ? 'mt-3' : 'flex shrink-0 items-center gap-2'}>{children}</div>}
    </div>
  )
}

/** Un encadré doux (sans bordure) pour prévenir : `warn` orangé, `ok` vert, `info` gris. */
export function Notice({ tone = 'warn', children }: { tone?: 'warn' | 'ok' | 'info'; children: ReactNode }) {
  const bg = tone === 'warn' ? 'color-mix(in srgb, #d9730d 11%, transparent)' : tone === 'ok' ? 'color-mix(in srgb, #2f9e57 11%, transparent)' : 'var(--bg-side)'
  return <div className="rounded-lg px-4 py-3 text-[13px] leading-relaxed" style={{ background: bg }}>{children}</div>
}

/** Un interrupteur marche / arrêt. */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="settings-switch"
    >
      <span className="settings-switch-knob" />
    </button>
  )
}

/** Un menu déroulant façon Notion : le choix en cours et une flèche ; la liste s'ouvre en dessous, le choix coché. */
export function SelectMenu<T extends string>({ items, value, onChange, label, disabled }: { items: { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = useId()
  const current = items.find((it) => it.id === value)

  useEffect(() => {
    if (!open) return
    setActive(Math.max(0, items.findIndex((it) => it.id === value)))
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    // Échap ferme le menu sans fermer la fenêtre des Réglages (écouté avant elle).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true) }
  }, [open, items, value])

  const pick = (id: T) => { onChange(id); setOpen(false) }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setOpen(true); return }
    if (!open) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(items.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(items[active].id) }
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className="settings-select"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? list : undefined}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
      >
        <span className="truncate">{current?.label ?? '—'}</span>
        <ChevronDown size={14} className="shrink-0 text-[var(--fg-muted)]" />
      </button>
      {open && (
        <div id={list} role="listbox" aria-label={label} className="form-menu absolute right-0 top-full z-10 mt-1 min-w-[200px]">
          {items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              role="option"
              aria-selected={it.id === value}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(it.id)}
              className={'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm ' + (i === active ? 'bg-[var(--bg-hover)]' : '')}
            >
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
              {it.id === value && <Check size={14} className="shrink-0 text-[var(--fg-muted)]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Une barre de choix (un seul choix à la fois), dans le même style que les onglets : le choisi est « posé » en blanc. `block` : elle prend toute la largeur. */
export function SegmentedBar<T extends string>({ items, value, onChange, label, block = false }: { items: { id: T; label: ReactNode; title?: string }[]; value: T; onChange: (id: T) => void; label: string; block?: boolean }) {
  return <TabRail kind="radio" items={items} value={value} onChange={onChange} label={label} block={block} />
}

export interface SubNavItem<T extends string> {
  id: T
  label: string
  /** Petite pastille (un nombre, « ! »…) à droite du nom. */
  badge?: string
}

/** Onglets d'une page de réglages : une seule partie est visible à la fois, au lieu d'une page interminable. */
export function SubNav<T extends string>({ items, value, onChange }: { items: SubNavItem<T>[]; value: T; onChange: (id: T) => void }) {
  return <TabRail items={items} value={value} onChange={onChange} label="Parties de la page" className="mb-6" />
}
