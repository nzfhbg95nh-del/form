import { useEffect, useMemo, useRef, useState } from 'react'
import { openUrl, revealItemInDir } from '@tauri-apps/plugin-opener'
import { ChevronLeft, ChevronRight, ExternalLink, FolderOpen, ImageMinus, ImageOff, Images, Map as MapIcon, Plus, Tag, Trash2, X } from 'lucide-react'
import { loadBlockFiles, type BlockFileInfo, type GridBlock } from '@/biblio/lib/blocks.ts'
import { loadFileColors, type Swatch } from '@/biblio/lib/colors.ts'
import { ColorStrip } from '@/components/ColorStrip'
import { getSearchIndex } from '@/biblio/lib/searchIndex.ts'
import { nearestBlocks } from '@/biblio/lib/semanticSearch.ts'
import { loadNote, saveNote } from '@/biblio/lib/notes.ts'
import { addBlockType, loadBlockTypes, removeBlockType, type BlockType } from '@/biblio/lib/types.ts'
import { formatDate, fileUrl, originalPath, thumbPath } from '@/biblio/lib/media.ts'
import { layoutMasonry } from '@/biblio/lib/grid.ts'
import { useGrid } from '@/biblio/store/grid.ts'
import { Tile } from './AllGrid.tsx'
import { BlockMenu } from './BlockMenu.tsx'
import { PickerPopover } from './CollectionPicker.tsx'
import { NameInput } from './NameInput.tsx'
import { collectionPath, loadBlockCollectionIds, manualCollections } from '@/biblio/lib/collections.ts'
import { addBlocksToBoard, addedMessage, boardsContaining, createBoard, useFormBoards } from '@/biblio/lib/formBoards.ts'
import { FEATURES } from '@/biblio/flags.ts'
import { useCollections } from '@/biblio/store/collections.ts'
import { useMapRequest } from '@/biblio/store/map.ts'
import { useLibraryNav } from '@/biblio/store/nav.ts'
import { useToast } from '@/biblio/store/toast.ts'
import { useApp } from '@/store/app'
import { canGo } from '@/lib/tabs'
import { useTrash } from '@/biblio/store/trash.ts'
import { carouselTrashPlan } from '@/biblio/lib/trashPlan.ts'
import { useLibrary } from '@/biblio/store/library.ts'

const SOURCE_LABEL = { instagram: 'Instagram', pinterest: 'Pinterest', manual: 'Ajoutée à la main' } as const

/** Un nouveau bloc ouvert = un nouvel exemplaire (la clé repart de zéro : première image, rien de cassé). */
export function Lightbox() {
  const openId = useGrid((s) => s.openId)
  return openId ? <LightboxContent key={openId} /> : null
}

/** Où l'on avait fait défiler la vue détail ouverte dans son propre onglet (par image) : on y revient en retournant sur l'onglet. */
const tabScroll = new Map<string, { left: number; right: number }>()
const inRefTab = (id: string) => {
  const t = useApp.getState().tabs
  return t.ids[t.active] === `view:ref:${id}`
}

function LightboxContent() {
  const { blocks, shown, openId, open, thumbsDir } = useGrid()
  const leftScroll = useRef<HTMLDivElement>(null)
  const rightScroll = useRef<HTMLElement>(null)
  // Le défilement noté à chaque mouvement (au moment de la fermeture, la page est déjà retirée et ne le dit plus).
  // Il part de l'endroit retenu : si on repart avant qu'il soit remis, on ne le perd pas.
  const scrolled = useRef((openId && inRefTab(openId) && tabScroll.get(openId)) || { left: 0, right: 0 })
  // Onglet d'une image : on retient le défilement en partant, et on le remet en revenant (les images similaires
  // arrivent un peu après : on réessaie quelques instants, le temps que la page soit assez haute).
  useEffect(() => {
    const id = openId
    if (!id || !inRefTab(id)) return
    const saved = tabScroll.get(id)
    let tries = 0
    let raf = 0
    const restore = () => {
      const l = leftScroll.current
      const r = rightScroll.current
      if (!saved || !l || !r) return
      l.scrollTop = saved.left
      r.scrollTop = saved.right
      if ((Math.abs(l.scrollTop - saved.left) > 2 || Math.abs(r.scrollTop - saved.right) > 2) && tries++ < 90) raf = requestAnimationFrame(restore)
    }
    if (saved) raf = requestAnimationFrame(restore)
    return () => {
      cancelAnimationFrame(raf)
      tabScroll.set(id, { ...scrolled.current })
    }
  }, [openId])
  // Voyager vers une autre image : chaque image regardée reste dans l'historique de l'onglet, « Précédent » y ramène (là où on avait fait défiler).
  const travel = (id: string) => {
    if (!openId || id === openId) return
    tabScroll.set(openId, { ...scrolled.current })
    tabScroll.delete(id)
    useApp.getState().travelRef(openId, id)
  }
  const close = () => {
    if (openId && inRefTab(openId)) useApp.getState().leaveRef()
    else open(null)
  }
  const tabs = useApp((s) => s.tabs)
  const inTab = !!openId && tabs.ids[tabs.active] === `view:ref:${openId}`
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const root = useLibrary((s) => s.root)
  // On navigue parmi les blocs affichés (recherche et filtres respectés).
  const index = useMemo(() => (openId ? shown.findIndex((b) => b.id === openId) : -1), [shown, openId])
  const block = useMemo(() => blocks.find((b) => b.id === openId), [blocks, openId])
  const [files, setFiles] = useState<BlockFileInfo[]>([])
  const [pos, setPos] = useState(0)
  const [broken, setBroken] = useState<string | null>(null)
  const swipeFrom = useRef<number | null>(null)
  const lastWheel = useRef(0)
  /** Glisser (ou pousser à l'horizontale) pour passer d'une image du carrousel à l'autre. */
  const swipe = (delta: number) => setPos((p) => Math.max(0, Math.min(files.length - 1, p + delta)))

  useEffect(() => {
    if (!openId) return
    let cancelled = false
    void loadBlockFiles(openId).then((f) => {
      if (cancelled) return
      setFiles(f)
      setPos((p) => Math.min(p, Math.max(0, f.length - 1)))
    })
    return () => {
      cancelled = true
    }
    // Relu aussi quand la bibliothèque change (ex. « Annuler » remet une image du carrousel).
  }, [openId, blocks])

  useEffect(() => {
    if (!openId) return
    const go = (delta: number) => {
      const next = shown[index + delta]
      if (!next) return
      if (inRefTab(openId)) travel(next.id)
      else open(next.id)
    }
    const onKey = (e: KeyboardEvent) => {
      // Dans un champ de saisie (note, tag), les flèches servent au texte.
      const t = e.target as HTMLElement | null
      const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement
      if (typing && e.key !== 'Escape') return
      if (typing) {
        t.blur()
        return
      }
      if (e.altKey) return // Alt+← et Alt+→ : Précédent et Suivant de l'onglet
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPos((p) => Math.min(files.length - 1, p + 1))
      else if (e.key === 'ArrowDown') go(1)
      else if (e.key === 'ArrowUp') go(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openId, index, shown, files.length, pos, open])

  if (!block) return null
  const file = files[pos]
  const full = file ? originalPath(root, file.rel) : null
  const fallbackThumb = file?.thumb ? fileUrl(thumbPath(thumbsDir, file.thumb)) : null

  return (
    // Deux zones qui défilent chacune de leur côté : à gauche l'image puis les images similaires, à droite les infos.
    // (Avant, tout défilait d'un bloc : faire défiler les infos emportait aussi l'image.)
    <div className="absolute inset-0 z-40 flex" style={{ background: 'var(--bg)' }} role="dialog" aria-label="Détail">
      <div className="absolute left-3 top-3 z-20 flex gap-1.5">
        <button className="btn" onClick={close} aria-label="Fermer" title="Fermer (Échap)"><X size={16} /></button>
        {inTab && canGo(tabs, 'back') && (
          <button className="btn" onClick={() => useApp.getState().goBack()} title="Revenir à ce que tu regardais avant (Alt+←)"><ChevronLeft size={16} /> Retour</button>
        )}
        {inTab && canGo(tabs, 'forward') && (
          <button className="btn" onClick={() => useApp.getState().goForward()} aria-label="Suivant" title="Repartir en avant (Alt+→)"><ChevronRight size={16} /></button>
        )}
      </div>
      <div ref={leftScroll} onScroll={(e) => { scrolled.current.left = e.currentTarget.scrollTop }} className="min-w-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <div className="relative flex h-full min-h-[520px] flex-col">
        {pos > 0 && (
          <button className="btn absolute left-3 top-1/2 z-10 -translate-y-1/2" onClick={() => swipe(-1)} aria-label="Image précédente du carrousel"><ChevronLeft size={18} /></button>
        )}
        {pos < files.length - 1 && (
          <button className="btn absolute right-3 top-1/2 z-10 -translate-y-1/2" onClick={() => swipe(1)} aria-label="Image suivante du carrousel"><ChevronRight size={18} /></button>
        )}
        <div
          className="flex min-h-0 flex-1 touch-pan-y select-none items-center justify-center p-14"
          onContextMenu={(e) => { if ((e.target as HTMLElement).tagName !== 'IMG') return; e.preventDefault(); swipeFrom.current = null; setMenu({ x: e.clientX, y: e.clientY }) }}
          onPointerDown={(e) => { if (e.button !== 0) return; swipeFrom.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerUp={(e) => {
            const from = swipeFrom.current
            swipeFrom.current = null
            if (from === null || (e.target as HTMLElement).tagName === 'VIDEO') return
            const dx = e.clientX - from
            if (Math.abs(dx) > 60) swipe(dx < 0 ? 1 : -1)
          }}
          onWheel={(e) => {
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20 && Date.now() - lastWheel.current > 500) {
              lastWheel.current = Date.now()
              swipe(e.deltaX > 0 ? 1 : -1)
            }
          }}
        >
          {!file ? null : file.missing ? (
            <Notice text="Ce fichier est introuvable sur le disque." />
          ) : file.kind === 'video' && full ? (
            <video key={full} src={fileUrl(full)} controls autoPlay muted loop className="max-h-full max-w-full rounded-md" />
          ) : full && broken !== full ? (
            <img key={full} src={fileUrl(full)} alt="" draggable={false} onError={() => setBroken(full)} className="max-h-full max-w-full rounded-md object-contain" />
          ) : fallbackThumb ? (
            <div className="flex flex-col items-center gap-2">
              <img src={fallbackThumb} alt="" className="max-h-[80%] max-w-full rounded-md object-contain" />
              <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>Aperçu réduit : ce fichier ne peut pas être affiché en grand.</span>
            </div>
          ) : (
            <Notice text="Ce format ne peut pas être affiché (par exemple HEIC)." />
          )}
        </div>

        {files.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-t p-3" style={{ borderColor: 'var(--border)' }}>
            {files.map((f, i) => (
              <button
                key={f.rel}
                onClick={() => setPos(i)}
                className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2"
                style={{ borderColor: i === pos ? 'var(--accent)' : 'transparent', background: 'var(--bg-hover)' }}
                aria-label={`Image ${i + 1}`}
              >
                {f.thumb && <img src={fileUrl(thumbPath(thumbsDir, f.thumb))} alt="" className="h-full w-full object-cover" draggable={false} />}
              </button>
            ))}
          </div>
        )}
        </div>
        <SimilarGrid block={block} onOpen={travel} />
      </div>
      {menu && <BlockMenu x={menu.x} y={menu.y} blockIds={[block.id]} fileRel={file?.rel} onClose={() => setMenu(null)} />}

      <aside ref={rightScroll} onScroll={(e) => { scrolled.current.right = e.currentTarget.scrollTop }} className="w-[22rem] shrink-0 overflow-auto overscroll-contain border-l px-6 py-7 [scrollbar-width:thin]" style={{ borderColor: 'var(--border)', background: 'var(--bg-side)' }}>
        <div className="settings-hint mb-1 text-[13px]">{SOURCE_LABEL[block.source]}</div>
        <div className="text-xl font-semibold tracking-tight break-words">{block.source === 'instagram' ? `@${block.owner}` : block.source === 'manual' ? 'Image ajoutée' : block.board}</div>
        <div className="settings-hint mt-1 flex flex-wrap gap-x-3 text-sm">
          {block.source === 'pinterest' && <span>par {block.owner}</span>}
          {block.publishedAt && <span>{formatDate(block.publishedAt)}</span>}
          {files.length > 1 && <span>Image {pos + 1} sur {files.length}</span>}
        </div>

        {/* Les actions, en icônes discrètes (un fond seulement au survol) ; la corbeille à droite. */}
        <div className="-ml-1.5 mt-3 flex gap-0.5">
          <button className="panel-icon" disabled={!block.originUrl} onClick={() => block.originUrl && void openUrl(block.originUrl)} title={block.source === 'instagram' ? 'Ouvrir le profil Instagram' : 'Ouvrir sur Pinterest'} aria-label={block.source === 'instagram' ? 'Ouvrir le profil Instagram' : 'Ouvrir sur Pinterest'}>
            <ExternalLink size={16} />
          </button>
          <button className="panel-icon" disabled={!full} onClick={() => full && void revealItemInDir(full)} title="Ouvrir dans l'Explorateur" aria-label="Ouvrir dans l'Explorateur">
            <FolderOpen size={16} />
          </button>
          {FEATURES.carte && (
            <button
              className="panel-icon"
              title="Voir sur la carte"
              aria-label="Voir sur la carte"
              onClick={() => {
                // On retient l'écran d'où l'on vient (ex. l'onglet Tout) pour y revenir après la carte.
                const app = useApp.getState()
                useMapRequest.getState().open(block.id, block.id, { view: app.view, selectedId: app.selectedId, libPage: useLibraryNav.getState().page })
              }}
            >
              <MapIcon size={16} />
            </button>
          )}
          <span className="flex-1" />
          {files.length > 1 && file && (
            <button
              className="panel-icon panel-icon-danger"
              title={`Mettre cette image à la corbeille (${pos + 1} sur ${files.length}) ; les autres images du carrousel restent`}
              aria-label="Mettre cette image à la corbeille"
              onClick={() => {
                const plan = carouselTrashPlan(files.map((f) => f.rel), [file.rel])
                if (plan.whole || plan.rels.length === 0) return
                void useTrash.getState().trashCarouselFiles(plan.rels).then(async () => {
                  const rest = await loadBlockFiles(block.id)
                  setFiles(rest)
                  setPos((p) => Math.min(p, Math.max(0, rest.length - 1)))
                })
              }}
            >
              <ImageMinus size={16} />
            </button>
          )}
          <button
            className="panel-icon panel-icon-danger"
            title={files.length > 1 ? 'Mettre tout le carrousel à la corbeille' : 'Mettre à la corbeille'}
            aria-label={files.length > 1 ? 'Mettre tout le carrousel à la corbeille' : 'Mettre à la corbeille'}
            onClick={() => {
              const next = shown[index + 1] ?? shown[index - 1]
              void useTrash.getState().trash([block.id]).then(() => {
                // Dans son onglet, on revient à ce qu'on regardait avant ; ailleurs, on passe à l'image suivante.
                if (inRefTab(block.id)) close()
                else open(next && next.id !== block.id ? next.id : null)
              })
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>

        {file && <ColorPalette key={file.rel} rel={file.rel} />}

        {/* Les propriétés, comme celles d'une page de Form : le nom à gauche, la valeur à droite. */}
        <div className="mt-5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <BlockTypes key={block.id} blockId={block.id} />
          <BlockCollections blockId={block.id} />
          {FEATURES.moodboards && <BlockMoodboards block={block} />}
        </div>

        <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <BlockNote blockId={block.id} />
        </div>
      </aside>
    </div>
  )
}

/** Les blocs qui ressemblent le plus à celui-ci (un carrousel est comparé par sa première image), en grille comme la page « Tout ». */
function SimilarGrid({ block, onOpen }: { block: GridBlock; onOpen: (id: string) => void }) {
  const { blocks, thumbsDir, size } = useGrid()
  const [ids, setIds] = useState<string[]>([])
  const [width, setWidth] = useState(0)
  const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    setIds([])
    void getSearchIndex().then((index) => {
      if (cancelled) return
      const j = index.rels.indexOf(block.rel)
      if (j < 0 || !index.dim) return
      const query = index.matrix.subarray(j * index.dim, (j + 1) * index.dim)
      setIds(nearestBlocks(query, index.matrix, index.dim, index.blockOf, index.ids, block.id, 60).map((n) => n.id))
    })
    return () => {
      cancelled = true
    }
  }, [block.id, block.rel])

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ids.length > 0])

  const byId = useMemo(() => new Map(blocks.map((b) => [b.id, b])), [blocks])
  const similar = useMemo(() => ids.map((id) => byId.get(id)).filter((b): b is GridBlock => !!b), [ids, byId])
  const layout = useMemo(() => layoutMasonry(similar.map((b) => b.ratio), Math.max(width, 1), size, 12), [similar, width, size])
  if (similar.length === 0) return null

  return (
    <div className="px-4 pb-8 pt-6">
      <div className="mb-3 text-center text-base font-semibold">Images similaires</div>
      <div ref={wrap} className="relative" style={{ height: width > 50 ? layout.height : 0 }}>
        {width > 50 && similar.map((b, i) => (
          <Tile key={b.id} block={b} place={layout.items[i]} thumbsDir={thumbsDir} videoSrc={null} selected={false} onClick={(_e, id) => onOpen(id)} onHover={() => undefined} onMenu={(x, y, id) => setMenu({ x, y, id })} />
        ))}
      </div>
      {menu && <BlockMenu x={menu.x} y={menu.y} blockIds={[menu.id]} onClose={() => setMenu(null)} />}
    </div>
  )
}

/** Une ligne de propriété, comme dans une page de Form : l'icône et le nom en gris à gauche, la valeur à droite. */
function PropRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="settings-hint flex w-[6.5rem] shrink-0 items-center gap-2 py-1.5 text-sm">{icon}{label}</div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** La valeur cliquable d'une ligne : ses pastilles, ou « Vide » ; un clic ouvre le choix. */
function PropValue({ empty, onClick, label, children }: { empty: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; label: string; children?: React.ReactNode }) {
  return (
    <div role="button" tabIndex={0} aria-label={label} className="flex min-h-[32px] w-full cursor-pointer flex-wrap items-center gap-1 rounded-md px-1.5 py-1 text-sm hover:bg-[var(--bg-hover)]"
      onClick={(e) => onClick(e as unknown as React.MouseEvent<HTMLButtonElement>)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(e as unknown as React.MouseEvent<HTMLButtonElement>) } }}>
      {empty ? <span className="settings-hint">Vide</span> : children}
    </div>
  )
}

/** Une pastille (type, collection, moodboard) ; la croix la retire sans ouvrir le choix. */
function Pill({ children, onRemove, removeLabel, title, accent = false }: { children: React.ReactNode; onRemove?: () => void; removeLabel?: string; title?: string; accent?: boolean }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px]" title={title}
      style={{ background: accent ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'var(--slider-track)', color: 'var(--fg)' }}>
      <span className="truncate">{children}</span>
      {onRemove && (
        <button type="button" className="settings-hint -mr-0.5 rounded hover:text-[var(--fg)]" aria-label={removeLabel} onClick={(e) => { e.stopPropagation(); onRemove() }}><X size={12} /></button>
      )}
    </span>
  )
}

/** Les collections du bloc : l'origine (tableau Pinterest ou Instagram) et mes collections ; un clic ouvre le choix d'une collection. */
function BlockCollections({ blockId }: { blockId: string }) {
  const { cards, add, removeBlock } = useCollections()
  const [ids, setIds] = useState<string[]>([])
  const [picker, setPicker] = useState<{ x: number; y: number } | null>(null)

  const reload = () => void loadBlockCollectionIds(blockId).then(setIds)
  useEffect(() => {
    let cancelled = false
    void loadBlockCollectionIds(blockId).then((r) => {
      if (!cancelled) setIds(r)
    })
    return () => {
      cancelled = true
    }
  }, [blockId, cards])

  const mine = manualCollections(cards)
  const inMine = mine.filter((c) => ids.includes(c.id))
  const origin = cards.filter((c) => c.kind !== 'manual' && ids.includes(c.id))

  return (
    <PropRow icon={<FolderOpen size={15} />} label="Collections">
      <PropValue empty={inMine.length === 0 && origin.length === 0} label="Ranger dans une collection" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPicker({ x: r.left, y: r.bottom + 4 }) }}>
        {origin.map((c) => <Pill key={c.id} title="D'où vient cette image">{c.kind === 'instagram' ? `@${c.name}` : c.name}</Pill>)}
        {inMine.map((c) => <Pill key={c.id} accent removeLabel={`Retirer de ${c.name}`} onRemove={() => void removeBlock(c.id, blockId).then(reload)}>{collectionPath(cards, c.id)}</Pill>)}
      </PropValue>
      {picker && <PickerPopover x={picker.x} y={picker.y} blockIds={[blockId]} onClose={() => setPicker(null)} onPick={(id) => { setPicker(null); void add(id, [blockId]).then(reload) }} />}
    </PropRow>
  )
}

/** Moodboards de Form : ceux qui contiennent déjà une image de ce bloc ; un clic ouvre le menu pour l'ajouter à un moodboard (existant ou nouveau). */
function BlockMoodboards({ block }: { block: GridBlock }) {
  const boards = useFormBoards()
  const [naming, setNaming] = useState(false)
  const [menu, setMenu] = useState(false)
  const [containing, setContaining] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    void boardsContaining(block.id).then((ids) => {
      if (!cancelled) setContaining(ids)
    })
    return () => {
      cancelled = true
    }
  }, [block.id, tick])

  const add = async (boardId: string, name: string) => {
    setBusy(true)
    try {
      const { added, failed } = await addBlocksToBoard(boardId, [block])
      useToast.getState().show(addedMessage(added, failed, name))
    } catch (e) {
      useToast.getState().show(e instanceof Error ? e.message : String(e))
    }
    setBusy(false)
    setTick((t) => t + 1)
  }
  const inBoards = boards.filter((b) => containing.includes(b.id))
  const openBoard = (id: string) => {
    useGrid.getState().open(null)
    useApp.getState().select(id)
  }
  return (
    <PropRow icon={<Images size={15} />} label="Moodboards">
      <div className="relative">
        <PropValue empty={inBoards.length === 0} label="Ajouter à un moodboard" onClick={() => !busy && setMenu((m) => !m)}>
          {inBoards.map((b) => (
            <button key={b.id} type="button" title={`Ouvrir ${b.name}`} onClick={(e) => { e.stopPropagation(); openBoard(b.id) }}><Pill>{b.name}</Pill></button>
          ))}
        </PropValue>
        {menu && <BoardMenu boards={boards.filter((b) => !containing.includes(b.id))} onClose={() => setMenu(false)} onPick={(b) => void add(b.id, b.name)} onNew={() => setNaming(true)} />}
      </div>
      {naming && (
        <NameInput className="mt-1" placeholder="Nom du moodboard" confirmLabel="Créer" onCancel={() => setNaming(false)} onSubmit={(name) => void createBoard(name).then((id) => add(id, name.trim() || 'Moodboard')).then(() => setNaming(false))} />
      )}
    </PropRow>
  )
}

/** Le menu « Ajouter à un moodboard » : les moodboards de Form, puis « Nouveau moodboard… » (même dessin que les menus de Form). */
function BoardMenu({ boards, onPick, onNew, onClose }: { boards: { id: string; name: string }[]; onPick: (b: { id: string; name: string }) => void; onNew: () => void; onClose: () => void }) {
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const count = boards.length + 1
  const choose = (i: number) => {
    onClose()
    if (i < boards.length) onPick(boards[i])
    else onNew()
  }

  useEffect(() => {
    root.current?.focus()
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) onClose() }
    // Échap ferme le menu sans fermer la vue détail (écouté avant elle).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true) }
  }, [onClose])

  return (
    <div
      ref={root}
      role="menu"
      aria-label="Ajouter à un moodboard"
      tabIndex={-1}
      className="form-menu absolute right-0 top-full z-20 mt-1 max-h-72 w-56 overflow-auto outline-none"
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(count - 1, i + 1)) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
        else if (e.key === 'Enter') { e.preventDefault(); choose(active) }
      }}
    >
      {boards.map((b, i) => (
        <button key={b.id} type="button" role="menuitem" onMouseEnter={() => setActive(i)} onClick={() => choose(i)} className={'flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm ' + (i === active ? 'bg-[var(--bg-hover)]' : '')}>
          <span className="min-w-0 flex-1 truncate">{b.name}</span>
        </button>
      ))}
      {boards.length > 0 && <div className="my-1 border-t" style={{ borderColor: 'var(--border)' }} />}
      <button type="button" role="menuitem" onMouseEnter={() => setActive(boards.length)} onClick={() => choose(boards.length)} className={'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm ' + (active === boards.length ? 'bg-[var(--bg-hover)]' : '')}>
        <Plus size={14} className="settings-hint" /> Nouveau moodboard…
      </button>
    </div>
  )
}

/** Les couleurs dominantes de l'image affichée ; au survol le code apparaît, un clic le copie (#RRGGBB). */
function ColorPalette({ rel }: { rel: string }) {
  const [swatches, setSwatches] = useState<Swatch[]>([])

  useEffect(() => {
    let cancelled = false
    void loadFileColors(rel).then((s) => {
      if (!cancelled) setSwatches(s)
    })
    return () => {
      cancelled = true
    }
  }, [rel])

  if (swatches.length === 0) return null
  const copy = (code: string) => {
    void navigator.clipboard.writeText(code.toUpperCase()).then(() => useToast.getState().show(`${code.toUpperCase()} copié`))
  }
  return (
    <div className="mt-5">
      <ColorStrip colors={swatches} height={20} onPick={copy} />
    </div>
  )
}

const ORIGIN_HINT = { board: 'Vient de ton tableau Pinterest', manual: 'Ajouté à la main' } as const

function originHint(t: BlockType): string {
  if (t.origin !== 'auto') return ORIGIN_HINT[t.origin]
  return t.score === null ? 'Rangé dans « Autres » : cette image n\'est dans aucun de tes tableaux' : `Reconnu par l'IA (confiance ${Math.round(t.score * 100)} %)`
}

/** Types d'image d'un bloc : ceux de ses tableaux, ceux de l'IA, ceux qu'on ajoute à la main (un clic sur la ligne ouvre un champ). */
function BlockTypes({ blockId }: { blockId: string }) {
  const loadTypes = useGrid((s) => s.loadTypes)
  const allTypes = useGrid((s) => s.typeIndex.types)
  const [types, setTypes] = useState<BlockType[]>([])
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    let cancelled = false
    void loadBlockTypes(blockId).then((t) => {
      if (!cancelled) setTypes(t)
    })
    return () => {
      cancelled = true
    }
  }, [blockId])

  const refresh = async () => {
    setTypes(await loadBlockTypes(blockId))
    await loadTypes()
  }
  const commit = async (value: string) => {
    if (!value.trim()) return
    await addBlockType(blockId, value)
    setDraft('')
    await refresh()
  }

  return (
    <PropRow icon={<Tag size={15} />} label="Types">
      {!(adding && types.length === 0) && <PropValue empty={types.length === 0} label="Ajouter un type" onClick={() => setAdding(true)}>
        {types.map((t) => (
          <Pill key={t.id} accent={t.origin !== 'auto'} title={originHint(t)} removeLabel={`Retirer ${t.name}`} onRemove={() => void removeBlockType(blockId, t.id).then(refresh)}>
            {t.name}{t.origin === 'auto' && <span className="settings-hint ml-1 text-[11px] font-medium">IA</span>}
          </Pill>
        ))}
        {!adding && types.length > 0 && <span className="settings-hint flex h-5 w-5 items-center justify-center" aria-hidden><Plus size={14} /></span>}
      </PropValue>}
      {adding && (
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void commit(draft)
            if (e.key === 'Escape') { e.stopPropagation(); setDraft(''); setAdding(false) }
          }}
          onBlur={() => { if (!draft.trim()) setAdding(false) }}
          list="type-suggestions"
          placeholder="Nom du type, puis Entrée"
          className={'lib-input w-full rounded-lg border px-2.5 py-1 text-sm outline-none' + (types.length > 0 ? ' mt-1' : '')}
          aria-label="Nouveau type"
        />
      )}
      <datalist id="type-suggestions">
        {allTypes.map((t) => <option key={t.id} value={t.name} />)}
      </datalist>
    </PropRow>
  )
}

/** La note perso d'un bloc, écrite directement en bas du panneau (elle s'enregistre toute seule). */
function BlockNote({ blockId }: { blockId: string }) {
  const [note, setNote] = useState('')
  const [ready, setReady] = useState(false)
  const dirty = useRef(false)
  const latest = useRef('')
  const area = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let cancelled = false
    void loadNote(blockId).then((n) => {
      if (cancelled) return
      setNote(n)
      latest.current = n
      setReady(true)
    })
    return () => {
      cancelled = true
      // On enregistre la note en partant (changement de bloc ou fermeture).
      if (dirty.current) void saveNote(blockId, latest.current)
    }
  }, [blockId])

  // Enregistrement automatique, un instant après la dernière frappe.
  useEffect(() => {
    if (!dirty.current) return
    const timer = setTimeout(() => {
      dirty.current = false
      void saveNote(blockId, latest.current)
    }, 700)
    return () => clearTimeout(timer)
  }, [note, blockId])

  // Le champ grandit avec le texte, comme le contenu d'une page.
  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [note, ready])

  if (!ready) return null
  return (
    <textarea
      ref={area}
      value={note}
      onChange={(e) => {
        dirty.current = true
        latest.current = e.target.value
        setNote(e.target.value)
      }}
      rows={2}
      placeholder="Ajouter une note…"
      className="panel-note w-full resize-none overflow-hidden bg-transparent px-1.5 py-1 text-sm leading-relaxed outline-none"
      aria-label="Note"
    />
  )
}
function Notice({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-sm" style={{ color: 'var(--fg-muted)' }}>
      <ImageOff size={28} />
      {text}
    </div>
  )
}
