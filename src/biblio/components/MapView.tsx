import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Dices, Equal, Expand, ExternalLink, LayoutGrid, Map as MapIcon, MapPin, MoreHorizontal, Palette, Plus, RefreshCw, Search, Shapes, X } from 'lucide-react'
import { loadColorIndex, paletteDistance, type ColorIndex } from '@/biblio/lib/colors.ts'
import { computeMap, loadMap, type MapData } from '@/biblio/lib/mapData.ts'
import { appearLevels, kmeans2d, labelClusters, lodOf, mulberry32, nearestByVector, spreadApart } from '@/biblio/lib/mapLayout.ts'
import { fileUrl, formatDate, thumbPath } from '@/biblio/lib/media.ts'
import { boundsOf, clampZoom, fitView, zoomAt, type View } from '@/biblio/lib/viewMath.ts'
import { pickStep, STEP_LABELS, type StepKind } from '@/biblio/lib/voyage.ts'
import { useGrid } from '@/biblio/store/grid.ts'
import { useLibraryNav } from '@/biblio/store/nav.ts'
import { viewTabId } from '@/lib/tabs'
import { useApp } from '@/store/app'
import { useMapRequest } from '@/biblio/store/map.ts'
import { useToast } from '@/biblio/store/toast.ts'
import { BlockMenu } from './BlockMenu.tsx'
import { FilterBar } from './FilterBar.tsx'
import { activeCount } from '@/biblio/lib/filters.ts'

/** L'icône de chacune des quatre façons de continuer le voyage sur la carte. */
const STEP_ICONS: Record<StepKind, typeof Equal> = { same: Equal, different: Shapes, colors: Palette, surprise: Dices }

/** Les images qui apparaissent autour de celle qu'on regarde. */
const AROUND = 12
/** Autour de l'image choisie, on ne cadre que les voisines à moins de cette distance (en unités de carte, une vignette = 40). */
const NEAR_RADIUS = 600
/** Zoom minimal quand on va sur une image (une vignette fait alors au moins 40 pixels). */
const MIN_FOCUS_ZOOM = 1
/** Les dernières images visitées montrées dans « Mon chemin ». */
const TRAIL_SHOWN = 12
const SOURCE_LABEL = { instagram: 'Instagram', pinterest: 'Pinterest', manual: 'Ajoutée à la main' } as const
/** Taille (en pixels) à partir de laquelle on charge l'image en grand plutôt que la petite version. */
const BIG_TILE = 110

interface Pts {
  ids: string[]
  x: Float32Array
  y: Float32Array
  /** Numéro de chaque point dans la carte enregistrée (pour retrouver son empreinte). */
  vec: Int32Array
  /** Ordre d'apparition (mélangé une fois pour toutes : la même image représente toujours sa zone). */
  order: Int32Array
  index: Map<string, number>
  cluster: Int32Array
  centers: Float32Array
  names: string[]
}

interface Drawn {
  i: number
  x: number
  y: number
  w: number
  h: number
}

type Drag = { type: 'pan'; sx: number; sy: number; view: View; moved: boolean }

/** La mini-carte : taille et marge intérieure (en pixels d'écran). */
const MINI_W = 176
const MINI_H = 124
const MINI_PAD = 8
/** Sa place en bas à gauche ; rien si la carte est trop petite. */
const miniRect = (w: number, h: number) => (w < 420 || h < 300 ? null : { x: 12, y: h - MINI_H - 12, w: MINI_W, h: MINI_H })

/** Le dessin des points de la mini-carte, fait une fois par carte (et par thème). */
const miniCache = new WeakMap<object, { dark: boolean; img: HTMLCanvasElement; minX: number; minY: number; scale: number }>()
function miniFor(P: { x: Float32Array; y: Float32Array; ids: string[] }, dark: boolean) {
  const hit = miniCache.get(P)
  if (hit && hit.dark === dark) return hit
  if (P.ids.length === 0) return null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (let i = 0; i < P.ids.length; i++) {
    if (P.x[i] < minX) minX = P.x[i]
    if (P.x[i] > maxX) maxX = P.x[i]
    if (P.y[i] < minY) minY = P.y[i]
    if (P.y[i] > maxY) maxY = P.y[i]
  }
  const scale = Math.min((MINI_W - 2 * MINI_PAD) / Math.max(1, maxX - minX), (MINI_H - 2 * MINI_PAD) / Math.max(1, maxY - minY))
  const dpr = window.devicePixelRatio || 1
  const img = document.createElement('canvas')
  img.width = Math.round(MINI_W * dpr)
  img.height = Math.round(MINI_H * dpr)
  const g = img.getContext('2d')!
  g.scale(dpr, dpr)
  g.fillStyle = dark ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.4)'
  for (let i = 0; i < P.ids.length; i++) g.fillRect(MINI_PAD + (P.x[i] - minX) * scale - 0.6, MINI_PAD + (P.y[i] - minY) * scale - 0.6, 1.2, 1.2)
  const out = { dark, img, minX, minY, scale }
  miniCache.set(P, out)
  return out
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Un lot de points prêts à dessiner, à partir de la carte enregistrée et des blocs qui existent encore. */
function buildPoints(data: MapData, known: ReadonlySet<string>, labelsOfBlock: (id: string) => string[]): Pts {
  const keep: number[] = []
  data.ids.forEach((id, j) => {
    if (known.has(id)) keep.push(j)
  })
  const n = keep.length
  const ids = keep.map((j) => data.ids[j])
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const vec = Int32Array.from(keep)
  keep.forEach((j, i) => {
    x[i] = data.xy[2 * j]
    y[i] = data.xy[2 * j + 1]
  })
  const rand = mulberry32(11)
  const order = Int32Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = order[i]
    order[i] = order[j]
    order[j] = t
  }
  const xy = new Float32Array(2 * n)
  for (let i = 0; i < n; i++) {
    xy[2 * i] = x[i]
    xy[2 * i + 1] = y[i]
  }
  const k = Math.max(1, Math.min(18, Math.round(Math.sqrt(n) / 6)))
  const { centers, assign } = kmeans2d(xy, n, k, mulberry32(5))
  const names = labelClusters(assign, k, (i) => labelsOfBlock(ids[i]))
  return { ids, x, y, vec, order, index: new Map(ids.map((id, i) => [id, i])), cluster: assign, centers, names }
}

/** Le temps passé sur un autre écran avant de rendre la mémoire des images de la carte. */
const HIDDEN_FREE_MS = 60_000

/** La page « Carte » : toutes les images placées selon leur ressemblance ; on zoome, on clique pour voir ce qui est autour, on garde le chemin parcouru. */
export function MapView() {
  const blocks = useGrid((s) => s.blocks)
  const thumbsDir = useGrid((s) => s.thumbsDir)
  const typeIndex = useGrid((s) => s.typeIndex)
  const request = useMapRequest((s) => s.request)
  const requested = useMapRequest((s) => s.blockId)
  const backTo = useMapRequest((s) => s.backTo)

  const [data, setData] = useState<MapData | null>(null)
  const [status, setStatus] = useState<'loading' | 'computing' | 'ready' | 'noai'>('loading')
  const [progress, setProgress] = useState({ phase: '', fraction: 0 })
  const [focus, setFocus] = useState<string | null>(null)
  const [around, setAround] = useState<string[]>([])
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null)
  /** Le chemin parcouru pendant le voyage (les images regardées, dans l'ordre). */
  const [trail, setTrail] = useState<string[]>([])
  const colorsRef = useRef<ColorIndex | null>(null)

  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewRef = useRef<View>({ x: 0, y: 0, zoom: 0.2 })
  const sizeRef = useRef({ w: 800, h: 600 })
  const dirty = useRef(true)
  const dragRef = useRef<Drag | null>(null)
  const hoverRef = useRef<string | null>(null)
  const drawn = useRef<Drawn[]>([])
  const fitNext = useRef(true)
  const anim = useRef<{ from: View; to: View; t0: number } | null>(null)
  const pending = useRef<string | null>(null)
  const small = useRef(new Map<string, ImageBitmap | 'loading' | 'fail'>())
  const large = useRef(new Map<string, HTMLImageElement>())
  const inflight = useRef(0)

  const byId = useMemo(() => new Map(blocks.map((b) => [b.id, b])), [blocks])
  const byIdRef = useRef(byId)
  byIdRef.current = byId

  // Les types de chaque bloc : ils servent à nommer les îlots.
  const typesOf = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const t of typeIndex.types) for (const id of typeIndex.index.get(t.id) ?? []) m.set(id, [...(m.get(id) ?? []), t.name])
    return m
  }, [typeIndex])

  const pts = useMemo(() => (data ? buildPoints(data, new Set(byId.keys()), (id) => typesOf.get(id) ?? []) : null), [data, byId, typesOf])
  const ptsRef = useRef(pts)
  ptsRef.current = pts
  const focusRef = useRef(focus)
  focusRef.current = focus
  // La recherche et les filtres sont ceux de la grille « Tout » : les images qui y répondent restent allumées, les autres s'effacent.
  const filters = useGrid((s) => s.filters)
  const shownBlocks = useGrid((s) => s.shown)
  const filtering = activeCount({ ...filters, shuffle: 0 }) > 0
  const matchIdx = useMemo(() => {
    if (!filtering || !pts) return null
    const set = new Set<number>()
    for (const b of shownBlocks) { const i = pts.index.get(b.id); if (i !== undefined) set.add(i) }
    return set
  }, [filtering, shownBlocks, pts])
  const matchRef = useRef(matchIdx)
  matchRef.current = matchIdx
  // À quel zoom chaque image apparaît (avec une recherche, les images trouvées passent devant) : fixé une fois, rien ne clignote en zoomant.
  const lod = useMemo(() => {
    if (!pts) return null
    const all = Array.from(pts.order)
    const order = matchIdx ? [...all.filter((i) => matchIdx.has(i)), ...all.filter((i) => !matchIdx.has(i))] : all
    return { order, at: appearLevels(pts.x, pts.y, order) }
  }, [pts, matchIdx])
  const lodRef = useRef(lod)
  lodRef.current = lod
  useEffect(() => { dirty.current = true }, [matchIdx, lod])
  // Les zones de la carte (avec leur nombre d'images), pour y aller d'un clic.
  const zones = useMemo(() => {
    if (!pts) return []
    const count = new Map<number, number>()
    for (let i = 0; i < pts.cluster.length; i++) count.set(pts.cluster[i], (count.get(pts.cluster[i]) ?? 0) + 1)
    return pts.names.map((name, k) => ({ k, name, count: count.get(k) ?? 0 })).filter((z) => z.name && z.count > 0).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [pts])
  const aroundRef = useRef(around)
  aroundRef.current = around
  const trailRef = useRef(trail)
  trailRef.current = trail
  useEffect(() => {
    dirty.current = true
  }, [focus, around, pts, trail])

  // ── Chargement de la carte (ou calcul la première fois) ──
  const compute = useCallback(async () => {
    setStatus('computing')
    setProgress({ phase: 'Lecture des empreintes', fraction: 0 })
    try {
      const d = await computeMap((phase, fraction) => setProgress({ phase, fraction }))
      if (d.ids.length === 0) {
        setStatus('noai')
        return
      }
      fitNext.current = true
      setData(d)
      setStatus('ready')
    } catch (err) {
      useToast.getState().show(err instanceof Error ? err.message : 'Le calcul de la carte a échoué.')
      setStatus('loading')
    }
  }, [])

  const started = useRef(false)
  useEffect(() => {
    if (blocks.length === 0 || started.current) return
    started.current = true
    void (async () => {
      const d = await loadMap()
      if (d) {
        fitNext.current = true
        setData(d)
        setStatus('ready')
      } else await compute()
    })()
  }, [blocks.length, compute])

  /** Cadre un ensemble de points dans la place disponible (la carte moins le panneau). */
  const viewFor = useCallback((idxs: number[], padding: number, maxZoom: number, withPanel: boolean): View | null => {
    const P = ptsRef.current
    if (!P || idxs.length === 0) return null
    const { w, h } = sizeRef.current
    const rect = boundsOf(idxs.map((i) => ({ x: P.x[i] - 20, y: P.y[i] - 20, w: 40, h: 40 })))
    void withPanel
    const room = { w: Math.max(200, w), h: Math.max(200, h) }
    return fitView(rect, room, padding, maxZoom)
  }, [])

  const flyTo = useCallback((to: View | null, instant = false) => {
    if (!to) return
    if (instant) {
      viewRef.current = to
      anim.current = null
    } else anim.current = { from: viewRef.current, to, t0: performance.now() }
    dirty.current = true
  }, [])

  /** Applique le cadrage de départ (toute la carte) dès que la zone a une taille. */
  const applyPendingFit = () => {
    const P = ptsRef.current
    const { w, h } = sizeRef.current
    if (!fitNext.current || !P || P.ids.length === 0 || w < 100 || h < 100) return
    fitNext.current = false
    const all = Array.from({ length: P.ids.length }, (_, i) => i)
    flyTo(viewFor(all, 40, 2, false), true)
    if (pending.current) {
      const id = pending.current
      pending.current = null
      focusOn(id)
    }
  }
  const applyPendingFitRef = useRef(applyPendingFit)
  applyPendingFitRef.current = applyPendingFit
  useEffect(() => {
    applyPendingFitRef.current()
  }, [pts])

  /** Met une image au centre de l'attention : on affiche ce qu'il y a autour, et la carte s'y déplace. */
  /** Les images les plus proches par le contenu (numéros de points), de la plus proche à la plus lointaine. */
  const rankedFor = (i: number, k: number) => {
    const P = ptsRef.current!
    const d = data!
    const byVec = new Map<number, number>()
    P.vec.forEach((v, idx) => byVec.set(v, idx))
    const out: { index: number; score: number }[] = []
    for (const h of nearestByVector(d.vectors, d.dim, d.ids.length, P.vec[i], k * 2)) {
      const idx = byVec.get(h.index)
      if (idx !== undefined) out.push({ index: idx, score: h.score })
      if (out.length >= k) break
    }
    return out
  }

  /** Met une image au centre de l'attention : on affiche ce qu'il y a autour, et la carte s'y déplace. `record` : on l'ajoute au chemin. */
  const focusOn = (id: string, fly = true, record = true) => {
    const P = ptsRef.current
    if (!P || !data) return
    const i = P.index.get(id)
    if (i === undefined) {
      useToast.getState().show("Cette image n'est pas encore sur la carte.")
      return
    }
    const list = rankedFor(i, AROUND).map((h) => h.index)
    setFocus(id)
    setAround(list.map((j) => P.ids[j]))
    if (record) setTrail((t) => (t[t.length - 1] === id ? t : [...t, id].slice(-200)))
    if (fly) {
      // Les images les plus ressemblantes peuvent être éparpillées loin sur la carte : on ne cadre que celles qui sont près,
      // et jamais plus loin qu'un zoom où l'image choisie reste bien visible (sinon la carte « dézoomait » d'un coup).
      const dist = (j: number) => Math.hypot(P.x[j] - P.x[i], P.y[j] - P.y[i])
      const near = list.filter((j) => dist(j) <= NEAR_RADIUS)
      const v = viewFor([i, ...near], 120, 3, true)
      flyTo(v && v.zoom >= MIN_FOCUS_ZOOM ? v : viewFor([i], 120, MIN_FOCUS_ZOOM, true))
    }
  }

  /** Un saut du voyage : « similaire », « un peu différent », « mêmes couleurs » ou « surprends-moi ». */
  const step = async (kind: StepKind) => {
    const P = ptsRef.current
    const from = focusRef.current ? P?.index.get(focusRef.current) : undefined
    if (!P || from === undefined) return
    if (kind === 'colors' && !colorsRef.current) colorsRef.current = await loadColorIndex()
    const colors = colorsRef.current
    const mine = colors?.get(P.ids[from])
    const visited = new Set(trailRef.current.map((id) => P.index.get(id)).filter((v): v is number => v !== undefined))
    visited.add(from)
    const far: number[] = []
    if (kind === 'surprise') {
      for (let t = 0; t < 400 && far.length < 40; t++) {
        const j = Math.floor(Math.random() * P.ids.length)
        if (P.cluster[j] !== P.cluster[from]) far.push(j)
      }
    }
    const next = pickStep(kind, rankedFor(from, 80), visited, {
      far,
      colorDistance: mine && colors ? (j) => paletteDistance(mine, colors.get(P.ids[j]) ?? []) : undefined,
    })
    if (next === null) {
      useToast.getState().show(kind === 'colors' ? "Je ne trouve pas de voisine aux couleurs proches." : 'Plus rien à proposer par ici : essaie un autre saut.')
      return
    }
    focusOn(P.ids[next])
  }

  /** ← : revient à l'image d'avant dans le chemin (et l'oublie, comme le bouton Précédent d'un navigateur). */
  const goBack = () => {
    const t = trailRef.current
    // Aucune image choisie (on l'a fermée) : on retrouve la dernière.
    if (!focusRef.current && t.length > 0) {
      focusOn(t[t.length - 1], true, false)
      return
    }
    if (t.length < 2) return
    const prev = t[t.length - 2]
    setTrail(t.slice(0, -1))
    focusOn(prev, true, false)
  }

  const focusOnRef = useRef(focusOn)
  focusOnRef.current = focusOn

  // Une demande venue d'ailleurs (« Voir sur la carte »).
  useEffect(() => {
    if (request === 0 || !requested) return
    if (ptsRef.current && !fitNext.current) focusOnRef.current(requested)
    else pending.current = requested
  }, [request, requested])
  useEffect(() => {
    if (pts && pending.current && !fitNext.current) {
      const id = pending.current
      pending.current = null
      focusOnRef.current(id)
    }
  }, [pts])

  // ── Images : petites versions (légères) de loin, grandes de près ──
  const tileImage = useCallback(
    (id: string, px: number): CanvasImageSource | null => {
      const b = byIdRef.current.get(id)
      if (!b?.thumb || !thumbsDir) return null
      const url = fileUrl(thumbPath(thumbsDir, b.thumb))
      if (px > BIG_TILE) {
        const cache = large.current
        let img = cache.get(url)
        if (img) {
          cache.delete(url)
          cache.set(url, img)
        } else if (inflight.current < 16) {
          img = new Image()
          inflight.current++
          img.onload = img.onerror = () => {
            inflight.current--
            dirty.current = true
          }
          img.src = url
          cache.set(url, img)
          if (cache.size > 160) {
            const oldest = cache.keys().next().value as string
            cache.delete(oldest)
          }
        }
        if (img?.complete && img.naturalWidth > 0) return img
      }
      const cache = small.current
      const got = cache.get(url)
      if (got && got !== 'loading' && got !== 'fail') {
        cache.delete(url)
        cache.set(url, got)
        return got
      }
      if (!got && inflight.current < 16) {
        cache.set(url, 'loading')
        inflight.current++
        void fetch(url)
          .then((r) => r.blob())
          .then((blob) => createImageBitmap(blob, { resizeWidth: 128, resizeQuality: 'medium' }))
          .then((bmp) => {
            cache.set(url, bmp)
            if (cache.size > 1600) {
              const oldest = cache.keys().next().value as string
              const v = cache.get(oldest)
              if (v && v !== 'loading' && v !== 'fail') v.close()
              cache.delete(oldest)
            }
          })
          .catch(() => cache.set(url, 'fail'))
          .finally(() => {
            inflight.current--
            dirty.current = true
          })
      }
      return null
    },
    [thumbsDir],
  )

  // ── Dessin ──
  const draw = useCallback(() => {
    const cv = canvas.current
    const c = cv?.getContext('2d')
    const P = ptsRef.current
    if (!cv || !c) return
    const { w, h } = sizeRef.current
    const dpr = window.devicePixelRatio || 1
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    drawn.current = []
    if (!P) return
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const view = viewRef.current
    const z = view.zoom
    // Plus on zoome, plus les images grandissent (mais moins vite que la carte) et plus on en voit.
    const cell = z <= 1 ? 30 : 30 * Math.pow(z, 0.8)
    const cellWorld = cell / z
    const tile = cell * 0.92
    const sx = (i: number) => P.x[i] * z + view.x
    const sy = (i: number) => P.y[i] * z + view.y
    const dims = (i: number) => {
      const r = Math.min(2.2, Math.max(0.45, byIdRef.current.get(P.ids[i])?.ratio ?? 1))
      return r >= 1 ? { w: tile, h: tile / r } : { w: tile * r, h: tile }
    }

    const focusId = focusRef.current
    const focusIdx = focusId ? P.index.get(focusId) : undefined
    const aroundIdx = aroundRef.current.map((id) => P.index.get(id)).filter((v): v is number => v !== undefined)
    const aroundSet = new Set(aroundIdx)
    const hoverIdx = hoverRef.current ? P.index.get(hoverRef.current) : undefined
    const forced = new Set<number>(aroundIdx)
    if (focusIdx !== undefined) forced.add(focusIdx)
    if (hoverIdx !== undefined) forced.add(hoverIdx)

    const margin = tile
    const match = matchRef.current
    // Chaque image a son zoom d'apparition : au-delà elle reste. Elle arrive en fondu ; les premières arrivées restent au-dessus.
    const shown: { i: number; fade: number }[] = []
    const L = lodRef.current
    if (L) {
      const now = lodOf(cellWorld)
      for (let o = L.order.length - 1; o >= 0; o--) {
        const i = L.order[o]
        const fade = Math.min(1, (now - L.at[i]) / 0.12)
        if (fade <= 0 || forced.has(i)) continue
        const x = sx(i)
        const y = sy(i)
        if (x < -margin || y < -margin || x > w + margin || y > h + margin) continue
        shown.push({ i, fade })
      }
    }
    const dim = focusId !== null
    // L'image regardée et ses voisines peuvent être presque au même endroit : on les écarte un peu à l'écran pour qu'elles ne se
    // recouvrent pas (l'image regardée ne bouge pas). Les lignes, les contours et les clics suivent ces places.
    const placed = spreadApart([...forced].map((i) => ({ i, x: sx(i), y: sy(i), ...dims(i) })), focusIdx, 6)
    const px = (i: number) => placed.get(i)?.x ?? sx(i)
    const py = (i: number) => placed.get(i)?.y ?? sy(i)
    const paint = (i: number, alpha: number) => {
      const x = px(i)
      const y = py(i)
      if (x < -margin || y < -margin || x > w + margin || y > h + margin) return
      const d = dims(i)
      const img = tileImage(P.ids[i], Math.max(d.w, d.h))
      c.globalAlpha = alpha
      if (img) c.drawImage(img, x - d.w / 2, y - d.h / 2, d.w, d.h)
      else {
        c.fillStyle = dark ? '#3a3a38' : '#dcdcd8'
        c.fillRect(x - d.w / 2, y - d.h / 2, d.w, d.h)
      }
      c.globalAlpha = 1
      drawn.current.push({ i, x, y, w: d.w, h: d.h })
    }
    for (const { i, fade } of shown) paint(i, fade * (match && !match.has(i) ? 0.12 : dim ? 0.55 : 1))

    for (const i of forced) {
      if (i === focusIdx) continue
      paint(i, 1)
    }
    if (focusIdx !== undefined) paint(focusIdx, 1)

    // contours : voisines en orange, image regardée en noir
    const ring = (i: number, color: string, width: number) => {
      const d = drawn.current.find((r) => r.i === i)
      if (!d) return
      c.strokeStyle = color
      c.lineWidth = width
      c.strokeRect(d.x - d.w / 2 - width / 2, d.y - d.h / 2 - width / 2, d.w + width, d.h + width)
    }
    for (const i of aroundSet) ring(i, '#f0a31a', 2)
    if (focusIdx !== undefined) ring(focusIdx, dark ? '#ffffff' : '#111111', 3)
    if (hoverIdx !== undefined && hoverIdx !== focusIdx) ring(hoverIdx, '#f0a31a', 2.5)

    // Les voisines hors de l'écran : une petite flèche orange au bord, dans leur direction (plus de longs traits à travers la carte).
    {
      const pad = 16
      c.fillStyle = '#f0a31a'
      for (const j of aroundIdx) {
        const x = px(j)
        const y = py(j)
        if (x >= 0 && y >= 0 && x <= w && y <= h) continue
        const dx = x - w / 2
        const dy = y - h / 2
        const k = Math.min((w / 2 - pad) / Math.max(1e-6, Math.abs(dx)), (h / 2 - pad) / Math.max(1e-6, Math.abs(dy)))
        const ax = w / 2 + dx * k
        const ay = h / 2 + dy * k
        const a = Math.atan2(dy, dx)
        c.save()
        c.translate(ax, ay)
        c.rotate(a)
        c.beginPath()
        c.moveTo(9, 0)
        c.lineTo(-6, -7)
        c.lineTo(-6, 7)
        c.closePath()
        c.globalAlpha = 0.9
        c.fill()
        c.restore()
      }
      c.globalAlpha = 1
    }

    // le nom des îlots : bien lisible de loin, et encore quand on se rapproche un peu
    const fade = Math.max(0, Math.min(1, (2.6 - z) / 0.8))
    if (fade > 0) {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = '600 17px system-ui, sans-serif'
      c.lineJoin = 'round'
      c.lineWidth = 5
      c.globalAlpha = fade
      P.names.forEach((name, k) => {
        if (!name) return
        const x = P.centers[2 * k] * z + view.x
        const y = P.centers[2 * k + 1] * z + view.y
        if (x < -100 || y < -40 || x > w + 100 || y > h + 40) return
        c.strokeStyle = dark ? 'rgba(20,20,20,.85)' : 'rgba(255,255,255,.9)'
        c.strokeText(name, x, y)
        c.fillStyle = dark ? '#f3f3f1' : '#1c1c1a'
        c.fillText(name, x, y)
      })
      c.globalAlpha = 1
    }

    // la mini-carte, en bas à gauche : toutes les images en points, et le cadre de ce qu'on voit
    const m = miniRect(w, h)
    const mini = miniFor(P, dark)
    if (m && mini) {
      c.globalAlpha = 1
      c.fillStyle = dark ? 'rgba(30,30,30,.92)' : 'rgba(255,255,255,.92)'
      c.strokeStyle = dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.12)'
      c.lineWidth = 1
      c.beginPath()
      c.roundRect(m.x, m.y, m.w, m.h, 8)
      c.fill()
      c.stroke()
      c.drawImage(mini.img, m.x, m.y, m.w, m.h)
      const toMx = (wx: number) => m.x + MINI_PAD + (wx - mini.minX) * mini.scale
      const toMy = (wy: number) => m.y + MINI_PAD + (wy - mini.minY) * mini.scale
      // le cadre visible, coupé au bord de la mini-carte
      const x0 = Math.max(m.x, toMx(-view.x / z))
      const y0 = Math.max(m.y, toMy(-view.y / z))
      const x1 = Math.min(m.x + m.w, toMx((w - view.x) / z))
      const y1 = Math.min(m.y + m.h, toMy((h - view.y) / z))
      if (x1 > x0 && y1 > y0) {
        c.strokeStyle = '#2f80ed'
        c.lineWidth = 1.5
        c.strokeRect(x0, y0, Math.max(3, x1 - x0), Math.max(3, y1 - y0))
      }
      if (focusIdx !== undefined) {
        c.fillStyle = '#f0a31a'
        c.beginPath()
        c.arc(toMx(P.x[focusIdx]), toMy(P.y[focusIdx]), 3, 0, Math.PI * 2)
        c.fill()
      }
    }
  }, [tileImage])

  // ── Boucle d'animation ──
  useEffect(() => {
    let raf = 0
    const tick = (now: number) => {
      const a = anim.current
      if (a) {
        const t = Math.min(1, (now - a.t0) / 550)
        const e = ease(t)
        viewRef.current = { x: a.from.x + (a.to.x - a.from.x) * e, y: a.from.y + (a.to.y - a.from.y) * e, zoom: a.from.zoom * Math.pow(a.to.zoom / a.from.zoom, e) }
        if (t >= 1) anim.current = null
        dirty.current = true
      }
      if (dirty.current) {
        dirty.current = false
        draw()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [draw])

  // ── Taille de la zone ──
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    // Les images gardées pour dessiner la carte (jusqu'à une centaine de Mo) sont rendues quand la page disparaît, ou quand elle reste
    // cachée un moment derrière un autre écran. Au retour, elles sont relues depuis le disque ; la position et le zoom ne bougent pas.
    const s = small.current
    const l = large.current
    const free = () => {
      for (const [url, v] of s) {
        if (v === 'loading' || v === 'fail') continue
        v.close()
        s.delete(url)
      }
      l.clear()
    }
    let hidden: ReturnType<typeof setTimeout> | undefined
    const ro = new ResizeObserver(() => {
      sizeRef.current = { w: el.clientWidth, h: el.clientHeight }
      dirty.current = true
      applyPendingFitRef.current()
      clearTimeout(hidden)
      if (el.clientWidth === 0) hidden = setTimeout(free, HIDDEN_FREE_MS)
    })
    ro.observe(el)
    sizeRef.current = { w: el.clientWidth, h: el.clientHeight }
    return () => {
      ro.disconnect()
      clearTimeout(hidden)
      free()
    }
  }, [])

  // ── Zoom à la molette ──
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      anim.current = null
      if (hoverRef.current) {
        hoverRef.current = null
        setHover(null)
      }
      const r = el.getBoundingClientRect()
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))
      viewRef.current = zoomAt(viewRef.current, factor, { x: e.clientX - r.left, y: e.clientY - r.top })
      viewRef.current = { ...viewRef.current, zoom: clampZoom(viewRef.current.zoom) }
      dirty.current = true
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // ── Pointeur ──
  const local = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const tileAt = (p: { x: number; y: number }): Drawn | undefined => {
    const list = drawn.current
    for (let k = list.length - 1; k >= 0; k--) {
      const d = list[k]
      if (Math.abs(p.x - d.x) <= d.w / 2 && Math.abs(p.y - d.y) <= d.h / 2) return d
    }
    return undefined
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    setMenu(null)
    anim.current = null
    const p = local(e)
    // Un clic sur la mini-carte y emmène la carte (au même zoom).
    const P0 = ptsRef.current
    const { w, h } = sizeRef.current
    const m = miniRect(w, h)
    const mini = P0 ? miniFor(P0, window.matchMedia('(prefers-color-scheme: dark)').matches) : null
    if (m && mini && p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h) {
      const wx = mini.minX + (p.x - m.x - MINI_PAD) / mini.scale
      const wy = mini.minY + (p.y - m.y - MINI_PAD) / mini.scale
      const z = viewRef.current.zoom
      flyTo({ zoom: z, x: w / 2 - wx * z, y: h / 2 - wy * z })
      return
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* le pointeur n'est plus actif : on continue sans le capturer */
    }
        dragRef.current = { type: 'pan', sx: p.x, sy: p.y, view: viewRef.current, moved: false }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = local(e)
    const d = dragRef.current
    if (d?.type === 'pan') {
      if (Math.hypot(p.x - d.sx, p.y - d.sy) > 3) d.moved = true
      viewRef.current = { ...d.view, x: d.view.x + p.x - d.sx, y: d.view.y + p.y - d.sy }
      dirty.current = true
      return
    }
    const mr = miniRect(sizeRef.current.w, sizeRef.current.h)
    const overMini = !!mr && p.x >= mr.x && p.x <= mr.x + mr.w && p.y >= mr.y && p.y <= mr.y + mr.h
    const t = overMini ? undefined : tileAt(p)
    const id = t ? ptsRef.current!.ids[t.i] : null
    if (id !== hoverRef.current) {
      hoverRef.current = id
      dirty.current = true
      setHover(id ? { id, x: p.x, y: p.y } : null)
    } else if (id) setHover({ id, x: p.x, y: p.y })
  }

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    dragRef.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* déjà relâché */
    }
    const P = ptsRef.current
    if (!P || !d) return
    if (d.type === 'pan' && !d.moved) {
      const t = tileAt(local(e))
      if (t) focusOn(P.ids[t.i])
      else if (focusRef.current) {
        setFocus(null)
        setAround([])
      }
    }
  }

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const t = tileAt(local(e))
    if (t) useGrid.getState().open(ptsRef.current!.ids[t.i])
  }

  const onContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const t = tileAt(local(e))
    if (t) setMenu({ x: e.clientX, y: e.clientY, ids: [ptsRef.current!.ids[t.i]] })
  }

  /** Clic droit sur une image de la colonne de droite : le menu de Form, comme sur la carte. */
  const imageMenu = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    setMenu({ x: e.clientX, y: e.clientY, ids: [id] })
  }

  /** « Retour à l'image » : on remet l'écran d'où l'on venait (ex. l'onglet Tout), puis la vue détail par-dessus ; la fermer y laisse. */
  const backToImage = () => {
    const { backTo: id, origin } = useMapRequest.getState()
    useMapRequest.getState().clearBack()
    // L'image a encore son onglet : on y retourne, sans toucher à celui de la Carte.
    if (id && useApp.getState().tabs.ids.includes(viewTabId('ref', id))) {
      useApp.getState().openRefTab(id)
      return
    }
    if (origin && !(origin.view === 'library' && origin.libPage === 'map')) {
      const app = useApp.getState()
      if (origin.view === 'page' && origin.selectedId) app.select(origin.selectedId)
      else if (origin.view === 'library') { useLibraryNav.getState().go(origin.libPage); app.show('library') }
      else app.show(origin.view as Parameters<typeof app.show>[0])
    }
    if (id) useGrid.getState().open(id)
  }

  /** Cadre les images trouvées par la recherche. */
  const fitMatches = () => {
    const m = matchRef.current
    if (!m || m.size === 0) return
    flyTo(viewFor([...m], 60, 2, false))
  }
  /** Va sur une zone : au zoom où son nom et ses images se lisent. */
  const goZone = (k: number) => {
    const P = ptsRef.current
    if (!P) return
    const { w, h } = sizeRef.current
    const z = Math.max(viewRef.current.zoom, 1.2)
    flyTo({ zoom: z, x: w / 2 - P.centers[2 * k] * z, y: h / 2 - P.centers[2 * k + 1] * z })
  }

  const fitAll = () => {
    const P = ptsRef.current
    if (!P) return
    flyTo(viewFor(Array.from({ length: P.ids.length }, (_, i) => i), 40, 2, false))
    setFocus(null)
    setAround([])
  }


  const focusBlock = focus ? byId.get(focus) : undefined
  const thumbOf = (id: string) => {
    const b = byId.get(id)
    return b?.thumb && thumbsDir ? fileUrl(thumbPath(thumbsDir, b.thumb)) : null
  }
  const label = (id: string) => {
    const b = byId.get(id)
    return b ? (b.source === 'instagram' ? `@${b.owner}` : b.board ?? b.owner) : ''
  }
  const hovered = hover ? byId.get(hover.id) : undefined
  const missing = pts && data ? blocks.length - pts.ids.length : 0

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-8 pb-3 pt-6" style={{ borderColor: 'var(--border)' }}>
        {backTo && (
          <button className="btn" onClick={backToImage} title="Revenir à l'image que tu regardais">
            <ChevronLeft size={15} /> Retour à l'image
          </button>
        )}
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="text-2xl font-bold">Carte</h1>
          <span className="lib-count truncate">
            {status === 'ready' && pts ? `${pts.ids.length.toLocaleString('fr-FR')} images${missing > 0 ? `, ${missing.toLocaleString('fr-FR')} pas encore analysées par l'IA` : ''}` : ''}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {matchIdx && (
            <button className="btn btn-sm" onClick={fitMatches} disabled={matchIdx.size === 0} title="Cadrer les images trouvées">
              <Search size={14} /> {matchIdx.size === 0 ? 'Rien trouvé sur la carte' : `Voir les ${matchIdx.size.toLocaleString('fr-FR')} trouvées`}
            </button>
          )}
          <MenuButton label="Zones" icon={<MapPin size={14} />} disabled={zones.length === 0} items={zones.map((z) => ({ label: z.name, hint: z.count.toLocaleString('fr-FR'), onClick: () => goZone(z.k) }))} />
          <MenuButton
            label="Plus d'actions"
            iconOnly
            icon={<MoreHorizontal size={15} />}
            items={[
              { label: 'Tout voir', icon: <Expand size={14} />, onClick: fitAll, disabled: status !== 'ready' },
              { label: 'Replacer toutes les images', hint: 'après de nombreux ajouts', icon: <RefreshCw size={14} />, onClick: () => void compute(), disabled: status === 'computing' || status === 'loading' },
            ]}
          />
        </div>
      </div>
      {status === 'ready' && <FilterBar />}

      <div className="flex min-h-0 flex-1">
      <div ref={wrap} className="relative min-w-0 flex-1 overflow-hidden" style={{ background: 'var(--bg)' }}>
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full"
          style={{ cursor: dragRef.current ? 'grabbing' : hover ? 'pointer' : 'grab', touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerLeave={() => {
            if (!dragRef.current) {
              hoverRef.current = null
              dirty.current = true
              setHover(null)
            }
          }}
        />

        {status === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center text-sm" style={{ color: 'var(--fg-muted)' }}>Ouverture de la carte (première fois : quelques secondes)…</div>
        )}

        {status === 'computing' && (
          <div className="absolute inset-0 flex items-center justify-center p-8">
            <div className="w-full max-w-md text-center">
              <MapIcon size={36} className="mx-auto mb-3" style={{ color: 'var(--fg-muted)' }} />
              <div className="text-lg font-semibold">Je place tes images sur la carte</div>
              <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>Les images qui se ressemblent vont se retrouver côte à côte. Ça prend une minute environ, une seule fois.</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full" style={{ background: 'var(--bg-hover)' }}>
                <div className="h-full rounded-full" style={{ width: `${Math.round(progress.fraction * 100)}%`, background: 'var(--accent)', transition: 'width .2s' }} />
              </div>
              <div className="mt-2 text-xs" style={{ color: 'var(--fg-muted)' }}>{progress.phase}…</div>
            </div>
          </div>
        )}

        {status === 'noai' && (
          <div className="absolute inset-0 flex items-center justify-center p-8 text-center">
            <div className="max-w-md">
              <MapIcon size={36} className="mx-auto mb-3" style={{ color: 'var(--fg-muted)' }} />
              <div className="text-lg font-semibold">La carte a besoin de l'analyse des images</div>
              <p className="mt-2 text-sm" style={{ color: 'var(--fg-muted)' }}>Dans Réglages &gt; Bibliothèque, lance l'analyse par l'IA : elle permet de savoir quelles images se ressemblent. Reviens ensuite ici.</p>
              <button className="btn mt-4" onClick={() => void compute()}><RefreshCw size={15} /> Réessayer</button>
            </div>
          </div>
        )}

        {hovered && hover && !dragRef.current && (
          <div className="pointer-events-none absolute rounded-lg px-3 py-1.5 text-xs shadow-lg" style={{ left: Math.min(hover.x + 16, sizeRef.current.w - 220), top: hover.y + 16, background: 'var(--fg)', color: 'var(--bg)' }}>
            <div className="font-semibold">{label(hover.id)}</div>
            <div className="opacity-80">clic : ce qu'il y a autour · double-clic : ouvrir</div>
          </div>
        )}

        </div>

        {/* La colonne de droite : l'image regardée, ce qu'on peut en faire, où aller ensuite, et le chemin parcouru. */}
        <aside className="flex w-[300px] shrink-0 flex-col overflow-y-auto overscroll-contain border-l px-5 py-5 [scrollbar-width:thin]" style={{ borderColor: 'var(--border)', background: 'var(--bg-side)' }} aria-label="Image choisie">
          {trail.length > (focus ? 1 : 0) && (
            <button className="btn btn-sm mb-3 self-start" onClick={goBack} title="Revenir à l'image que tu regardais avant"><ChevronLeft size={14} /> Retour</button>
          )}
          {focus && focusBlock ? (
            <>
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <div className="settings-hint text-[13px]">{SOURCE_LABEL[focusBlock.source]}</div>
                  <div className="text-lg font-semibold tracking-tight break-words">{label(focus)}</div>
                  <div className="settings-hint mt-0.5 flex flex-wrap gap-x-3 text-sm">
                    {focusBlock.source === 'pinterest' && <span>par {focusBlock.owner}</span>}
                    {focusBlock.publishedAt && <span>{formatDate(focusBlock.publishedAt)}</span>}
                  </div>
                </div>
                <button className="panel-icon" onClick={() => { setFocus(null); setAround([]) }} aria-label="Fermer" title="Fermer"><X size={16} /></button>
              </div>
              {/* Un cadre de taille fixe : l'image s'y loge sans changer sa hauteur, les boutons dessous ne bougent pas d'une image à l'autre. */}
              <button className="mt-3 flex h-52 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ background: 'var(--bg-hover)' }} onClick={() => useApp.getState().openRefTab(focus)} onContextMenu={(e) => imageMenu(e, focus)} title="Ouvrir dans un nouvel onglet, avec les images similaires">
                {thumbOf(focus) && <img src={thumbOf(focus)!} alt="" className="max-h-full max-w-full rounded-md object-contain" draggable={false} />}
              </button>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button className="btn btn-sm" onClick={() => useGrid.getState().open(focus)}><ExternalLink size={14} /> Ouvrir</button>
                <button className="btn btn-sm" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ x: r.left - 60, y: r.bottom + 6, ids: [focus] }) }}><Plus size={14} /> Ajouter à…</button>
                <button
                  className="btn btn-sm"
                  title="Ouvre l'image dans un nouvel onglet, avec les images similaires dessous, pour voyager de l'une à l'autre"
                  onClick={() => useApp.getState().openRefTab(focus)}
                >
                  <LayoutGrid size={14} /> Voir dans Tout
                </button>
              </div>

              <h3 className="section-title mt-6">Continuer</h3>
              {/* Les quatre façons de continuer le voyage, avec leur nom. */}
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(STEP_LABELS) as StepKind[]).map((k) => {
                  const StepIcon = STEP_ICONS[k]
                  return (
                    <button key={k} className="btn btn-sm justify-start" onClick={() => void step(k)}>
                      <StepIcon size={15} className="shrink-0" /> <span className="truncate">{STEP_LABELS[k]}</span>
                    </button>
                  )
                })}
              </div>

              <h3 className="section-title mt-6">Images proches <span className="text-sm font-normal text-[var(--fg-soft)]">{around.length}</span></h3>
              <div className="grid grid-cols-3 gap-1.5">
                {around.map((id) => (
                  <button
                    key={id}
                    className="relative aspect-square overflow-hidden rounded-md"
                    style={{ background: 'var(--bg-hover)' }}
                    title="Clic : aller à cette image · double-clic : l'ouvrir"
                    onMouseEnter={() => { hoverRef.current = id; dirty.current = true }}
                    onMouseLeave={() => { hoverRef.current = null; dirty.current = true }}
                    onClick={() => focusOn(id)}
                    onDoubleClick={() => useGrid.getState().open(id)}
                    onContextMenu={(e) => imageMenu(e, id)}
                  >
                    {thumbOf(id) && <img src={thumbOf(id)!} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="text-sm">
              <div className="text-lg font-semibold tracking-tight">Explorer la carte</div>
              <p className="settings-hint mt-1">Les images qui se ressemblent sont côte à côte. Clique sur une image pour voir ses voisines et continuer de proche en proche. Double-clic pour l'ouvrir.</p>
              <p className="settings-hint mt-2">Molette pour zoomer, glisser pour te déplacer.</p>
            </div>
          )}

          {trail.length > 0 && (
            <>
              <div className="section-title mt-6">
                <h3 className="mr-auto">Mon chemin <span className="text-sm font-normal text-[var(--fg-soft)]">{trail.length}</span></h3>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {trail.slice(-TRAIL_SHOWN).reverse().map((id, k) => (
                  <button
                    key={`${id}-${k}`}
                    className={'h-11 w-11 overflow-hidden rounded-md ' + (id === focus ? 'ring-2 ring-[var(--accent)]' : '')}
                    style={{ background: 'var(--bg-hover)' }}
                    title={label(id)}
                    onClick={() => focusOn(id, true, false)}
                    onContextMenu={(e) => imageMenu(e, id)}
                  >
                    {thumbOf(id) && <img src={thumbOf(id)!} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </button>
                ))}
              </div>
              <button className="mt-2 text-xs text-[var(--fg-soft)] hover:text-[var(--fg)]" onClick={() => setTrail(focus ? [focus] : [])}>Effacer le chemin</button>
            </>
          )}
        </aside>
      </div>

      {menu && <BlockMenu x={menu.x} y={menu.y} blockIds={menu.ids} onClose={() => setMenu(null)} />}
    </div>
  )
}

/** Un bouton qui ouvre une petite liste ; un choix la referme (clic à côté ou Échap aussi). */
function MenuButton({ label, icon, items, iconOnly = false, disabled = false }: {
  label: string
  icon: React.ReactNode
  items: { label: string; hint?: string; icon?: React.ReactNode; onClick: () => void; disabled?: boolean }[]
  iconOnly?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button className={'btn btn-sm' + (iconOnly ? ' w-8 justify-center !px-0' : '')} disabled={disabled} aria-haspopup="menu" aria-expanded={open} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} onClick={() => setOpen((o) => !o)}>
        {icon}{!iconOnly && <> {label}</>}
      </button>
      {open && (
        <div role="menu" className="form-menu absolute right-0 top-full z-30 mt-1 max-h-[60vh] w-64 overflow-y-auto p-1">
          {items.map((it) => (
            <button key={it.label} role="menuitem" disabled={it.disabled} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-[var(--bg-hover)] disabled:opacity-40" onClick={() => { setOpen(false); it.onClick() }}>
              {it.icon}<span className="min-w-0 flex-1 truncate">{it.label}</span>{it.hint && <span className="text-xs text-[var(--fg-soft)]">{it.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
