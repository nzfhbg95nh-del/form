import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, LibraryBig, Search, X } from 'lucide-react'
import { blockImageFiles } from '@/biblio/lib/formBoards.ts'
import { fileUrl, thumbPath } from '@/biblio/lib/media.ts'
import { normalize } from '@/biblio/lib/text.ts'
import { useGrid } from '@/biblio/store/grid.ts'

const STEP = 120

/**
 * Choisir des images de la bibliothèque pour les poser sur un moodboard ouvert : une grille de miniatures, une recherche
 * (auteur, tableau, texte lu dans les vidéos), un clic coche, puis « Ajouter ». Les vidéos ne sont pas proposées.
 */
export function LibraryPicker({ onPick, onClose }: { onPick: (files: File[], skipped: number) => void; onClose: () => void }) {
  const blocks = useGrid((s) => s.blocks)
  const loaded = useGrid((s) => s.loaded)
  const thumbsDir = useGrid((s) => s.thumbsDir)
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(STEP)
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!loaded) useGrid.getState().load().catch(() => setFailed(true))
  }, [loaded])
  useEffect(() => setShown(STEP), [query])

  const list = useMemo(() => {
    const q = normalize(query.trim())
    return blocks.filter((b) => b.firstKind !== 'video' && b.thumb && (!q || b.search.includes(q)))
  }, [blocks, query])

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const add = async () => {
    setBusy(true)
    try {
      const byId = new Map(blocks.map((b) => [b.id, b]))
      const { files, skipped } = await blockImageFiles(picked.map((id) => byId.get(id)!).filter(Boolean))
      onPick(files, skipped)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  // Posée dans la page et non dans la toile : sinon la toile prend la molette pour elle et la grille ne défile pas.
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center form-overlay p-6"
      // Les événements d'un portail remontent quand même jusqu'à la toile (côté React) : on les arrête ici, sinon elle prend les clics.
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onMouseDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose() }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }}
    >
      <div role="dialog" aria-modal="true" aria-label="Ajouter depuis la bibliothèque" className="form-dialog flex h-[min(720px,85vh)] w-[min(880px,calc(100vw-48px))] flex-col">
        <div className="mb-3 flex items-center gap-2">
          <LibraryBig size={16} className="text-[var(--fg-muted)]" />
          <h2 className="flex-1 text-base font-semibold">Ajouter depuis la bibliothèque</h2>
          <button className="rounded p-1 hover:bg-[var(--bg-hover)]" onClick={onClose} aria-label="Fermer"><X size={16} /></button>
        </div>
        <label className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--border)] px-2.5 py-1.5">
          <Search size={14} className="text-[var(--fg-muted)]" />
          <input autoFocus className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Chercher un auteur, un tableau…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button className="text-[var(--fg-muted)] hover:text-[var(--fg)]" onClick={() => setQuery('')} aria-label="Effacer la recherche"><X size={13} /></button>}
        </label>
        <div className="min-h-0 flex-1 overflow-auto">
          {failed ? (
            <p className="py-10 text-center text-sm text-[var(--fg-muted)]">La bibliothèque n'a pas pu être lue.</p>
          ) : !loaded ? (
            <p className="py-10 text-center text-sm text-[var(--fg-muted)]">Chargement de la bibliothèque…</p>
          ) : list.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--fg-muted)]">{query ? 'Aucune image ne correspond.' : 'Ta bibliothèque est vide.'}</p>
          ) : (
            <>
              <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                {list.slice(0, shown).map((b) => {
                  const on = picked.includes(b.id)
                  return (
                    <button
                      key={b.id}
                      className="relative aspect-square overflow-hidden rounded-lg bg-[var(--bg-hover)]"
                      style={{ outline: on ? '3px solid var(--accent)' : 'none', outlineOffset: -3 }}
                      aria-pressed={on}
                      title={b.owner + (b.board ? ` · ${b.board}` : '')}
                      onClick={() => toggle(b.id)}
                    >
                      <img src={fileUrl(thumbPath(thumbsDir, b.thumb!))} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
                      {on && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-white"><Check size={12} /></span>}
                      {b.count > 1 && <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[10px] text-white">{b.count}</span>}
                    </button>
                  )
                })}
              </div>
              {list.length > shown && <div className="mt-3 flex justify-center"><button className="btn" onClick={() => setShown(shown + STEP)}>Afficher plus ({list.length - shown})</button></div>}
            </>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="flex-1 text-xs text-[var(--fg-muted)]">{picked.length === 0 ? 'Clique sur les images à ajouter.' : `${picked.length} choisie${picked.length > 1 ? 's' : ''}`}{picked.length > 0 && <button className="ml-2 underline" onClick={() => setPicked([])}>Tout décocher</button>}</span>
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={picked.length === 0 || busy} onClick={() => void add()}>{busy ? 'Préparation…' : picked.length > 1 ? `Ajouter ${picked.length} images` : 'Ajouter'}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
