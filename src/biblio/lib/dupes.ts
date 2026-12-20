// Doublons : lecture des fichiers de la bibliothèque, recherche (faite par le programme, voir `dupes.rs`) et petits calculs pour la page « Doublons ».
// La recherche ne supprime rien ; la suppression passe par la corbeille de la bibliothèque (fichiers dans la Corbeille Windows).

import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getDb } from './db.ts'
import type { Source } from './scan.ts'

export type DupeMode = 'exact' | 'near'

/** Écart d'empreinte (en bits sur 64) toléré entre deux images quasi identiques. */
export const DISTANCES: { id: number; label: string }[] = [
  { id: 2, label: 'Stricte' },
  { id: 5, label: 'Normale (recommandé)' },
  { id: 8, label: 'Large' },
]
export const DEFAULT_DISTANCE = 5

export interface DupeMember {
  rel: string
  block: string
  kind: string
  size: number
  mtime: number
  width: number | null
  height: number | null
  thumb: string | null
  source: Source
  owner: string
  board: string | null
  /** Nombre de fichiers de son bloc : plus d'un = l'image est dans un carrousel. */
  filesInBlock: number
}

export interface DupeGroup {
  id: number
  /** « exact » : même contenu ; « near » : quasi identiques. */
  kind: 'exact' | 'near'
  members: DupeMember[]
}

const pixels = (m: DupeMember) => (m.width ?? 0) * (m.height ?? 0)

/** L'image à garder par défaut : la plus grande, puis la plus lourde, puis la plus ancienne. */
export function pickKeeper(members: readonly DupeMember[]): string {
  const sorted = [...members].sort((a, b) => pixels(b) - pixels(a) || b.size - a.size || a.mtime - b.mtime || a.rel.localeCompare(b.rel))
  return sorted[0].rel
}

/** Dans un carrousel (plusieurs fichiers dans son bloc) : on supprime alors cette image seule, les autres images du carrousel restent. */
export const inCarousel = (m: DupeMember) => m.filesInBlock > 1

/** Place gagnée si on ne garde que le plus gros fichier du groupe. */
export const wastedBytes = (g: DupeGroup) => g.members.reduce((n, m) => n + m.size, 0) - Math.max(...g.members.map((m) => m.size))

/** Les groupes qui font gagner le plus de place d'abord. */
export const orderGroups = (groups: readonly DupeGroup[]): DupeGroup[] => [...groups].sort((a, b) => wastedBytes(b) - wastedBytes(a) || a.id - b.id)

/** Choix de départ : on garde la meilleure image de chaque groupe ; toutes les autres sont à supprimer (au choix de l'utilisateur ensuite). */
export function defaultChoices(groups: readonly DupeGroup[]): Map<string, 'keep' | 'delete'> {
  const out = new Map<string, 'keep' | 'delete'>()
  for (const g of groups) {
    const keeper = pickKeeper(g.members)
    for (const m of g.members) out.set(m.rel, m.rel !== keeper ? 'delete' : 'keep')
  }
  return out
}

/**
 * Clic sur une image : garder ou supprimer. Un groupe garde toujours une image : si on clique sur la seule gardée, elle part
 * et la meilleure des autres est gardée à sa place.
 */
export function toggleChoice(g: DupeGroup, rel: string, choices: ReadonlyMap<string, 'keep' | 'delete'>): Map<string, 'keep' | 'delete'> {
  const next = new Map(choices)
  if (next.get(rel) === 'delete') return next.set(rel, 'keep')
  const others = g.members.filter((m) => m.rel !== rel)
  if (others.length === 0) return next
  if (others.every((m) => next.get(m.rel) === 'delete')) next.set(pickKeeper(others), 'keep')
  return next.set(rel, 'delete')
}

/** Ce qui reste à l'écran après une suppression : tout sauf ce qui est vraiment parti. */
export function remainingGroups(groups: readonly DupeGroup[], plan: DupePlan, failed: readonly string[]): DupeGroup[] {
  const kept = new Set(failed)
  const blocks = new Set(plan.blocks.filter((b) => !kept.has(b)))
  const files = new Set(plan.files.filter((f) => !kept.has(f)))
  return groups.map((g) => ({ ...g, members: g.members.filter((m) => !(inCarousel(m) ? files.has(m.rel) : blocks.has(m.block))) })).filter((g) => g.members.length > 1)
}

/** Ce qui part dans la Corbeille Windows : des blocs entiers (images seules) et des images seules prises dans des carrousels. */
export interface DupePlan {
  blocks: string[]
  files: string[]
}

/** Ce qu'il faut supprimer d'après les choix (jamais un groupe en entier : au moins une image est gardée dans chaque groupe). */
export function deletionPlan(groups: readonly DupeGroup[], choices: ReadonlyMap<string, 'keep' | 'delete'>): DupePlan {
  const blocks = new Set<string>()
  const files = new Set<string>()
  for (const g of groups) {
    if (g.members.every((m) => choices.get(m.rel) === 'delete')) continue // sécurité : un groupe garde toujours au moins une image
    for (const m of g.members) {
      if (choices.get(m.rel) !== 'delete') continue
      if (inCarousel(m)) files.add(m.rel)
      else blocks.add(m.block)
    }
  }
  return { blocks: [...blocks], files: [...files] }
}
interface Row {
  rel: string
  block: string
  kind: string
  size: number
  mtime: number
  width: number | null
  height: number | null
  thumb: string | null
  thumb_ok: number
  source: Source
  owner: string
  board: string | null
  n: number
}

export interface ScanProgress {
  phase: string
  done: number
  total: number
}

/** Cherche les doublons dans toute la bibliothèque (hors corbeille). `distance` ne sert qu'en mode « quasi identiques ». */
export async function scanDuplicates(root: string, mode: DupeMode, distance: number, onProgress: (p: ScanProgress) => void): Promise<DupeGroup[]> {
  const d = await getDb()
  const rows = await d.select<Row[]>(
    `SELECT f.path_rel AS rel, f.block_id AS block, f.kind, f.size, f.mtime, f.width, f.height, f.thumb, f.thumb_ok, b.source, b.owner, b.board,
            (SELECT COUNT(*) FROM lib_files x WHERE x.block_id = f.block_id AND x.missing = 0) AS n
     FROM lib_files f JOIN lib_blocks b ON b.id = f.block_id
     WHERE f.missing = 0 AND b.trashed_at IS NULL`,
  )
  const byRel = new Map(rows.map((r) => [r.rel, r]))
  const files = rows.map((r) => ({ rel: r.rel, size: r.size, thumb: r.kind === 'image' && r.thumb_ok === 1 ? r.thumb : null }))
  const unlisten = await listen<ScanProgress>('dupes-progress', (e) => onProgress(e.payload))
  try {
    const found = await invoke<{ kind: 'exact' | 'near'; rels: string[] }[]>('dupes_scan', { root, files, maxDistance: mode === 'near' ? distance : null })
    const groups = found.map((g, i): DupeGroup => ({
      id: i,
      kind: g.kind,
      members: g.rels.flatMap((rel) => {
        const r = byRel.get(rel)
        return r
          ? [{ rel, block: r.block, kind: r.kind, size: r.size, mtime: r.mtime, width: r.width, height: r.height, thumb: r.thumb_ok === 1 ? r.thumb : null, source: r.source, owner: r.owner, board: r.board, filesInBlock: r.n }]
          : []
      }),
    }))
    return orderGroups(groups.filter((g) => g.members.length > 1))
  } finally {
    unlisten()
  }
}
