import { Check } from 'lucide-react'

/**
 * La case à cocher de la Cuisine (courses, meal prep) : une case de 18 px, bleue une fois cochée (couleur d'accent, suit le thème).
 * La zone cliquable déborde un peu autour de la case (26 px) pour être facile à attraper.
 */
export function CheckBox({ checked, onChange, label, className = '' }: { checked: boolean; onChange: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={
        "relative flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] transition-colors before:absolute before:-inset-1 before:content-[''] " +
        (checked ? 'border-[var(--accent)] bg-[var(--accent)] text-white' : 'border-[color-mix(in_srgb,var(--fg)_45%,var(--bg))] hover:bg-[var(--bg-hover)]') +
        ' ' + className
      }
    >
      {checked && <Check size={13} strokeWidth={3} />}
    </button>
  )
}
