import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { EmptyState } from '@/components/States'
import { FileDown, FileUp, Image as ImageIcon, ImageDown, ImagePlus, Images, MoreHorizontal, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react'
import { exportBoard, exportBoardImages, importBoard } from '@/lib/boardTransfer'
import { getDb } from '@/biblio/lib/db.ts'
import { addedMessage, addFilesToBoard, createBoard, setBoardCoverFromFile } from '@/biblio/lib/formBoards.ts'
import { readDrop } from '@/biblio/lib/dropFiles.ts'
import { markFreshBoard } from '@/lib/freshBoard'
import { findBoards, imagesLabel, listBoards, withCoverAsset, type BoardCard, type BoardSort } from '@/biblio/lib/moodboardList.ts'
import { useToast } from '@/biblio/store/toast.ts'
import { useApp } from '@/store/app'

const nf = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

/** L'aperçu d'un moodboard : jusqu'à trois de ses images (une grande à gauche, deux petites à droite), comme les collections. */
function Mosaic({ thumbs }: { thumbs: string[] }) {
  const [a, b, c] = thumbs
  const img = (src: string) => <img src={src} alt="" draggable={false} decoding="async" className="h-full w-full object-cover" />
  return (
    <div className="grid aspect-[4/3] w-full gap-0.5 relative overflow-hidden rounded-2xl shadow-[var(--shadow-soft)] after:pointer-events-none after:absolute after:inset-0 after:bg-black/0 after:transition-colors after:duration-200 after:content-[''] group-hover:after:bg-black/10" style={{ background: 'var(--bg-hover)', gridTemplateColumns: b ? '2fr 1fr' : '1fr', gridTemplateRows: c ? '1fr 1fr' : '1fr' }}>
      {a ? <div className={c ? 'row-span-2' : ''}>{img(a)}</div> : <div className="flex items-center justify-center" style={{ color: 'var(--fg-muted)' }}><Images size={32} /></div>}
      {b && <div>{img(b)}</div>}
      {c && <div>{img(c)}</div>}
    </div>
  )
}

/** Choisir, parmi les images du moodboard, celle qui passe en avant sur sa carte. */
function CoverChooser({ card, onClose }: { card: BoardCard; onClose: () => void }) {
  const update = useApp((s) => s.update)
  const [assets, setAssets] = useState<{ id: string; src: string }[] | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const db = await getDb()
      const rows = await db.select<{ id: string; thumb_url: string | null; data_url: string }[]>('SELECT id, thumb_url, data_url FROM board_assets WHERE board_id = $1 ORDER BY created_at DESC LIMIT 300', [card.id])
      if (!cancelled) setAssets(rows.map((r) => ({ id: r.id, src: r.thumb_url || r.data_url })))
    })().catch(() => { if (!cancelled) setAssets([]) })
    return () => { cancelled = true }
  }, [card.id])
  const pick = async (id: string | null) => {
    const current = useApp.getState().objects.find((o) => o.id === card.id)
    await update(card.id, { properties: withCoverAsset(current?.properties ?? null, id) })
    onClose()
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center form-overlay p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Choisir l'image de couverture"
        className="flex max-h-[85vh] w-full max-w-2xl flex-col form-dialog"
        style={{ background: 'var(--bg)', color: 'var(--fg)' }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-base font-semibold">Couverture de « {card.name} »</h2>
          <button className="rounded p-1 hover:bg-[var(--bg-hover)]" onClick={onClose} aria-label="Fermer"><X size={16} /></button>
        </div>
        <p className="mb-3 text-sm" style={{ color: 'var(--fg-muted)' }}>Clique sur l'image du moodboard qui doit passer en avant sur sa carte, ou prends-en une sur ton ordinateur.</p>
        {assets === null ? null : assets.length === 0 ? (
          <p className="py-6 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>Ce moodboard n'a pas encore d'image : prends-en une sur ton ordinateur.</p>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
              {assets.map((a) => (
                <button
                  key={a.id}
                  onClick={() => void pick(a.id)}
                  className="aspect-square overflow-hidden rounded-lg"
                  style={{ background: 'var(--bg-hover)', outline: card.coverAsset === a.id ? '3px solid var(--accent)' : 'none', outlineOffset: -3 }}
                  aria-label="Choisir cette image"
                >
                  <img src={a.src} alt="" draggable={false} loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void setBoardCoverFromFile(card.id, f).then((ok) => { if (!ok) useToast.getState().show('Impossible de lire cette image.'); onClose() }) }} />
          <button className="btn" onClick={() => fileInput.current?.click()}><ImagePlus size={14} /> Depuis l'ordinateur…</button>
          {card.coverAsset && <button className="btn" onClick={() => void pick(null)}>Revenir aux images les plus récentes</button>}
        </div>
      </div>
    </div>
  )
}

/** Une ligne du menu d'un moodboard : une petite icône teintée, puis le texte. */
function MenuItem({ icon, children, danger = false, onClick }: { icon: ReactNode; children: ReactNode; danger?: boolean; onClick: () => void }) {
  const tint = danger ? 'var(--red)' : 'var(--fg)'
  return (
    <button className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--bg-hover)]" onClick={onClick} style={danger ? { color: 'var(--red)' } : undefined}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${tint} ${danger ? 14 : 8}%, transparent)`, color: tint }}>{icon}</span>
      {children}
    </button>
  )
}

/** Le menu ⋯ d'une carte : favori, renommer, couverture, exports, corbeille. */
function CardMenu({ card, onRename }: { card: BoardCard; onRename: () => void }) {
  const update = useApp((s) => s.update)
  const trash = useApp((s) => s.trash)
  const restore = useApp((s) => s.restore)
  const [mode, setMode] = useState<'closed' | 'menu' | 'cover'>('closed')
  const close = () => setMode('closed')
  // Pas de question : le moodboard va dans la corbeille de Form, et le message permet de le remettre aussitôt.
  const remove = async () => {
    close()
    await trash(card.id)
    useToast.getState().show(`« ${card.name} » est à la corbeille.`, { label: 'Annuler', run: () => void restore(card.id) })
  }
  return (
    <div className="pointer-events-auto absolute bottom-2 right-2 z-10" onClick={(e) => e.stopPropagation()}>
      <button
        className="rounded-md bg-black/55 p-1 text-white opacity-0 group-hover:opacity-100 focus:opacity-100"
        style={mode !== 'closed' ? { opacity: 1 } : undefined}
        aria-label={`Actions pour ${card.name}`}
        onClick={() => setMode(mode === 'closed' ? 'menu' : 'closed')}
      >
        <MoreHorizontal size={16} />
      </button>
      {mode === 'cover' && <CoverChooser card={card} onClose={close} />}
      {mode === 'menu' && (
        <>
          <div className="fixed inset-0 z-10" onMouseDown={close} />
          <div className={'absolute bottom-8 right-0 z-20 w-64 rounded-xl border p-1.5 shadow-lg'} style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
            <MenuItem icon={<Star size={14} />} onClick={() => { close(); void update(card.id, { is_favorite: card.favorite ? 0 : 1 }) }}>{card.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}</MenuItem>
            <MenuItem icon={<Pencil size={14} />} onClick={() => { close(); onRename() }}>Renommer</MenuItem>
            <MenuItem icon={<ImageIcon size={14} />} onClick={() => setMode('cover')}>Changer la couverture…</MenuItem>
            <MenuItem icon={<FileDown size={14} />} onClick={() => { close(); void exportBoard(card.id) }}>Exporter en fichier…</MenuItem>
            <MenuItem icon={<ImageDown size={14} />} onClick={() => { close(); void exportBoardImages(card.id) }}>Exporter les images en dossier…</MenuItem>
            <MenuItem icon={<Trash2 size={14} />} danger onClick={() => void remove()}>Mettre à la corbeille</MenuItem>
          </div>
        </>
      )}
    </div>
  )
}

/** Le nom sous la carte : un clic le rend modifiable (Entrée ou clic ailleurs enregistre, Échap annule). */
function CardName({ card, editing, onEditing }: { card: BoardCard; editing: boolean; onEditing: (on: boolean) => void }) {
  const update = useApp((s) => s.update)
  const [value, setValue] = useState(card.name)
  useEffect(() => { if (editing) setValue(card.name) }, [editing, card.name])
  const save = () => {
    const next = value.trim()
    if (next && next !== card.name) void update(card.id, { title: next })
    onEditing(false)
  }
  if (editing) {
    return (
      <input
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        className="-mx-1 w-[calc(100%+8px)] rounded-md border px-1 text-sm font-medium outline-none"
        style={{ borderColor: 'var(--accent)', background: 'var(--bg)' }}
        value={value}
        aria-label="Nom du moodboard"
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') onEditing(false) }}
      />
    )
  }
  return (
    <button className="-mx-1 block max-w-full truncate rounded-md px-1 text-left text-sm font-medium hover:bg-[var(--bg-hover)]" title="Clique pour renommer" onClick={() => onEditing(true)}>{card.name}</button>
  )
}

/** Une carte de moodboard : l'aperçu (un clic l'ouvre), le nom (un clic le renomme), l'étoile et le menu ⋯. */
function BoardTile({ card, thumbs, onOpen }: { card: BoardCard; thumbs: string[]; onOpen: () => void }) {
  const update = useApp((s) => s.update)
  const [renaming, setRenaming] = useState(false)
  return (
    <div className="group relative flex flex-col gap-2">
      <button className="block w-full text-left" onClick={onOpen} aria-label={`Ouvrir ${card.name}`}>
        <Mosaic thumbs={thumbs} />
      </button>
      <div className="min-w-0 px-0.5">
        <CardName card={card} editing={renaming} onEditing={setRenaming} />
        <div className="truncate text-xs" style={{ color: 'var(--fg-muted)' }}>
          {imagesLabel(card.images)} · {nf.format(new Date(card.updatedAt))}{card.parentName ? ` · dans « ${card.parentName} »` : ''}
        </div>
      </div>
      {/* L'étoile : en haut à droite de l'image, visible au survol (toujours visible pour un favori). */}
      <button
        className={'absolute right-2 top-2 z-10 rounded-md bg-black/55 p-1 text-white transition-opacity focus:opacity-100 ' + (card.favorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}
        title={card.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        aria-label={card.favorite ? `Retirer ${card.name} des favoris` : `Ajouter ${card.name} aux favoris`}
        aria-pressed={card.favorite}
        onClick={() => void update(card.id, { is_favorite: card.favorite ? 0 : 1 })}
      >
        <Star size={14} className={card.favorite ? 'fill-yellow-400 text-yellow-400' : ''} />
      </button>
      {/* Les trois petits points : en bas à droite de l'image (le calque a la même forme que l'aperçu, 4/3). */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/3]"><CardMenu card={card} onRename={() => setRenaming(true)} /></div>
    </div>
  )
}

/**
 * La page « Moodboards » de la bibliothèque : les moodboards de Form (ceux de la barre latérale comme ceux posés dans une page avec « /moodboard »).
 * Ce sont les mêmes pages : un moodboard créé ici est aussi dans Form, et inversement. Un clic ouvre le moodboard.
 */
export function MoodboardsView() {
  const objects = useApp((s) => s.objects)
  const select = useApp((s) => s.select)
  const importInput = useRef<HTMLInputElement>(null)
  const [thumbs, setThumbs] = useState<Record<string, string[]>>({})
  const boards = useMemo(() => listBoards(objects), [objects])
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<BoardSort>(() => (localStorage.getItem('form-boards-sort') === 'name' ? 'name' : 'recent'))
  const changeSort = (next: BoardSort) => { setSort(next); try { localStorage.setItem('form-boards-sort', next) } catch { /* sans importance */ } }
  const found = useMemo(() => findBoards(boards, query, sort), [boards, query, sort])
  // Les favoris passent en haut, dans leur propre rangée (sauf pendant une recherche : tout est mélangé).
  const favorites = query ? [] : found.filter((b) => b.favorite)
  const others = query ? found : found.filter((b) => !b.favorite)
  // Les aperçus sont relus quand un moodboard change (images ajoutées depuis la bibliothèque ou sur sa toile).
  const key = boards.map((b) => b.id + b.updatedAt + (b.coverAsset ?? '')).join('|')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const db = await getDb()
      const next: Record<string, string[]> = {}
      for (const b of boards) {
        const pick = (r: { thumb_url: string | null; data_url: string }) => r.thumb_url || r.data_url
        // L'image de couverture choisie passe en avant ; les plus récentes complètent l'aperçu.
        const first = b.coverAsset ? await db.select<{ thumb_url: string | null; data_url: string }[]>('SELECT thumb_url, data_url FROM board_assets WHERE board_id = $1 AND id = $2', [b.id, b.coverAsset]) : []
        const rest = await db.select<{ thumb_url: string | null; data_url: string }[]>(
          `SELECT thumb_url, data_url FROM board_assets WHERE board_id = $1${first.length > 0 ? ' AND id <> $2' : ''} ORDER BY created_at DESC LIMIT ${first.length > 0 ? 2 : 3}`,
          first.length > 0 ? [b.id, b.coverAsset] : [b.id],
        )
        next[b.id] = [...first, ...rest].map(pick).filter(Boolean)
      }
      if (!cancelled) setThumbs(next)
    })().catch(() => undefined)
    return () => { cancelled = true }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pas de fenêtre : le moodboard est créé et ouvert tout de suite, son nom sélectionné pour être tapé.
  const create = async () => {
    const id = await createBoard('Moodboard')
    markFreshBoard(id)
    select(id)
  }
  // Des images ou un dossier glissés sur la page : un nouveau moodboard avec ces images (au nom du dossier s'il y en a un).
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const dropIn = async (data: DataTransfer) => {
    setOver(false)
    const { folder, files } = await readDrop(data)
    if (files.length === 0) {
      useToast.getState().show('Aucune image dans ce que tu as glissé.')
      return
    }
    setBusy(true)
    try {
      const name = folder ?? 'Moodboard'
      const id = await createBoard(name)
      const { added, failed } = await addFilesToBoard(id, files)
      useToast.getState().show(addedMessage(added, failed, name))
      if (!folder) markFreshBoard(id)
      select(id)
    } finally {
      setBusy(false)
    }
  }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    const id = await importBoard(file)
    if (id) select(id)
  }

  const gridClass = 'grid gap-x-5 gap-y-7'
  const gridStyle = { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }
  const card = (b: BoardCard) => <BoardTile key={b.id} card={b} thumbs={thumbs[b.id] ?? []} onOpen={() => select(b.id)} />

  return (
    <div
      className="relative flex h-full flex-col"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }}
      onDrop={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); void dropIn(e.dataTransfer) } }}
    >
      {(over || busy) && (
        <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed text-sm font-medium" style={{ borderColor: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 8%, var(--bg))', color: 'var(--accent)' }}>
          {busy ? 'Création du moodboard…' : 'Lâche ici pour créer un moodboard avec ces images'}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-8 pb-3 pt-6" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">Moodboards</h1>
          <span className="lib-count">{boards.length} moodboard{boards.length > 1 ? 's' : ''}</span>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {boards.length > 1 && (
            <>
              <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ borderColor: 'var(--border)' }}>
                <Search size={13} style={{ color: 'var(--fg-muted)' }} />
                <input className="w-40 bg-transparent text-sm outline-none" placeholder="Chercher un moodboard" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} />
                {query && <button onClick={() => setQuery('')} aria-label="Effacer la recherche" style={{ color: 'var(--fg-muted)' }}><X size={12} /></button>}
              </label>
              <select className="btn !pr-1" value={sort} onChange={(e) => changeSort(e.target.value as BoardSort)} aria-label="Trier les moodboards">
                <option value="recent">Récents d'abord</option>
                <option value="name">Par nom</option>
              </select>
            </>
          )}
          <input ref={importInput} type="file" accept=".formboard,application/json" className="hidden" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
          <button className="btn" title="Importer un moodboard exporté depuis Form (fichier .formboard)" aria-label="Importer un moodboard" onClick={() => importInput.current?.click()}><FileUp size={15} /></button>
          <button className="btn btn-primary" onClick={() => void create()}><Plus size={15} /> Nouveau moodboard</button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
        {boards.length === 0 ? (
          <EmptyState icon={<Images size={24} />} title="Aucun moodboard pour le moment" hint="Crée-en un, ou glisse ici des images ou un dossier depuis ton ordinateur : ils deviennent un moodboard." action={{ label: 'Nouveau moodboard', onClick: () => void create() }} />
        ) : (
          <div className="flex flex-col gap-8">
            {favorites.length > 0 && (
              <section>
                <h2 className="section-title mb-3">Favoris</h2>
                <div className={gridClass} style={gridStyle}>{favorites.map(card)}</div>
              </section>
            )}
            <section>
              {favorites.length > 0 && <h2 className="section-title mb-3">Tous les moodboards</h2>}
              {query && found.length === 0 ? (
                <p className="py-10 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>Aucun moodboard ne s'appelle « {query} ».</p>
              ) : (
                <div className={gridClass} style={gridStyle}>
                  {!query && (
                    <div>
                      <button
                        className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-sm font-medium transition-colors hover:bg-[var(--bg-hover)]"
                        style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
                        onClick={() => void create()}
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full" style={{ background: 'var(--bg-hover)', color: 'var(--fg)' }}><Plus size={22} /></span>
                        Nouveau moodboard
                        <span className="text-xs font-normal">ou glisse des images ici</span>
                      </button>
                    </div>
                  )}
                  {others.map(card)}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
