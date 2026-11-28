import { useEffect, useMemo, useRef, useState } from 'react'
import { Images, ImagePlus, Pencil, Trash2, X } from 'lucide-react'

interface Props {
  /** Chaque champ de la fenêtre : le nom, la photo choisie (ou rien) et si la couverture actuelle a été retirée. */
  onCreate: (name: string, cover: File | null, coverRemoved: boolean) => void
  onClose: () => void
  /** Présent = la fenêtre sert à modifier un moodboard existant (son nom et sa couverture actuelle). */
  edit?: { name: string; coverSrc: string | null }
  /** Modifier seulement : choisir la couverture parmi les images déjà posées sur le moodboard. */
  onPickFromBoard?: () => void
}

/** La fenêtre « Créer un moodboard » (ou « Modifier le moodboard ») : la photo de couverture et ses actions, le nom, et un grand bouton. */
export function NewMoodboardDialog({ onCreate, onClose, edit, onPickFromBoard }: Props) {
  const [name, setName] = useState(edit?.name ?? '')
  const [cover, setCover] = useState<File | null>(null)
  const [coverRemoved, setCoverRemoved] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const ready = name.trim().length > 0
  useEffect(() => {
    input.current?.focus()
    if (edit) input.current?.select()
  }, [edit])
  const picked = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover])
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked) }, [picked])
  // L'aperçu : la photo qu'on vient de choisir, sinon la couverture actuelle (sauf si on l'a retirée).
  const shown = picked ?? (coverRemoved ? null : (edit?.coverSrc ?? null))
  const choose = () => filePicker.current?.click()
  const submit = () => {
    if (ready) onCreate(name.trim(), cover, coverRemoved && !cover)
  }
  const title = edit ? 'Modifier le moodboard' : 'Créer un moodboard'
  const [over, setOver] = useState(false)
  const takeFile = (f: File | undefined) => {
    if (f && f.type.startsWith('image/')) {
      setCover(f)
      setCoverRemoved(false)
    }
  }
  const panel = 'flex flex-col items-center rounded-xl px-5 pb-5 pt-5 text-center'
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center form-overlay p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="form-dialog w-[min(640px,calc(100vw-32px))]"
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
        onDrop={(e) => { e.preventDefault(); setOver(false); takeFile(Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'))) }}
      >
        <div className="grid grid-cols-2 gap-3">
          {/* La couverture : un clic ou un dépôt pour la choisir. */}
          <div className={panel} style={{ background: over ? 'color-mix(in srgb, var(--accent) 10%, var(--bg-side))' : 'var(--bg-side)', outline: over ? '2px solid var(--accent)' : 'none' }}>
            <button
              className="group relative flex h-28 w-full items-center justify-center overflow-hidden rounded-lg"
              style={shown ? { background: 'var(--bg-hover)' } : undefined}
              onClick={choose}
              aria-label={shown ? 'Changer la photo de couverture' : 'Ajouter une photo de couverture'}
            >
              {shown ? (
                <>
                  <img src={shown} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
                  <span className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
                </>
              ) : (
                <span className="flex h-14 w-12 items-center justify-center rounded-lg" style={{ background: 'var(--bg)', boxShadow: 'var(--slider-shadow)', color: 'var(--fg-muted)', transform: 'rotate(-6deg)' }}><ImagePlus size={22} /></span>
              )}
            </button>
            <div className="my-4 h-px w-4/5" style={{ background: 'var(--border)' }} />
            <div className="text-[15px] font-semibold">Photo de couverture</div>
            <p className="mt-1 text-[13px] leading-snug text-[var(--fg-muted)]">{shown ? 'Clique sur la photo pour la changer.' : 'Clique ou dépose une image ici. Facultatif.'}</p>
            {(shown || onPickFromBoard) && (
              <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[12.5px]">
                {onPickFromBoard && <button className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)]" onClick={onPickFromBoard}><Images size={13} /> Parmi ses images</button>}
                {shown && (
                  <button className="inline-flex items-center gap-1 text-[#d44c47] hover:opacity-80" onClick={() => { setCover(null); if (edit?.coverSrc) setCoverRemoved(true) }}><Trash2 size={13} /> Retirer</button>
                )}
              </div>
            )}
          </div>
          <input
            ref={filePicker}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              takeFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          {/* Le nom. */}
          <div className={panel} style={{ background: 'var(--bg-side)' }}>
            <div className="flex h-28 w-full items-center justify-center">
              <span className="inline-flex h-11 min-w-[4.5rem] items-center justify-center rounded-lg px-4 text-sm font-semibold" style={{ background: 'var(--bg)', boxShadow: 'var(--slider-shadow)' }}><Pencil size={16} /></span>
            </div>
            <div className="my-4 h-px w-4/5" style={{ background: 'var(--border)' }} />
            <div className="text-[15px] font-semibold">Nom du moodboard</div>
            <input
              ref={input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit()
              }}
              placeholder="Ex. Affiches suisses, Chambre bleue…"
              aria-label="Nom du moodboard"
              className="lib-input mt-2 h-9 w-full border px-3 text-center text-sm outline-none placeholder:text-[var(--fg-muted)]"
            />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 px-1">
          <span className="min-w-0 flex-1 text-xs text-[var(--fg-muted)]">{edit ? 'Le nom et la photo se changent quand tu veux.' : 'Tu pourras changer le nom et la photo plus tard.'}</span>
          <button className="btn" onClick={onClose}><X size={14} /> Annuler</button>
          <button className="btn btn-dark disabled:opacity-40" disabled={!ready} onClick={submit}>{edit ? 'Enregistrer' : 'Créer'}</button>
        </div>
      </div>
    </div>
  )
}
