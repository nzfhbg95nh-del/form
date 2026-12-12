// Ajouter les images de la bibliothèque aux moodboards de Form. Un moodboard de Form garde une copie de chaque image dans sa base
// (réduite à 2 400 px, avec une miniature) : on réutilise la même préparation que pour un glisser-déposer.

import { useMemo } from 'react'
import { loadBlockFiles, type GridBlock } from '@/biblio/lib/blocks.ts'
import { getDb } from '@/biblio/lib/db.ts'
import { fileUrl, originalPath, thumbPath } from '@/biblio/lib/media.ts'
import { useBoardReload } from '@/biblio/store/boardReload.ts'
import { useGrid } from '@/biblio/store/grid.ts'
import { useLibrary } from '@/biblio/store/library.ts'
import { processImage } from '@/lib/images'
import { addedMessage, assetName, assetPrefix, placeNewItems, slidesOf } from '@/biblio/lib/formBoardsPure.ts'
import { withCoverAsset } from '@/biblio/lib/moodboardList.ts'
import { makeImage, makeVideo, parseBoard, serializeBoard, type BoardItem } from '@/lib/moodboard'
import { videoTitle } from '@/lib/video'
import { useApp } from '@/store/app'

/** Les moodboards de Form (ceux qui ne sont pas à la corbeille). */
export function useFormBoards() {
  const objects = useApp((s) => s.objects)
  return useMemo(() => objects.filter((o) => o.type === 'moodboard' && !o.deleted_at).map((o) => ({ id: o.id, name: o.title || 'Moodboard' })), [objects])
}

/** Crée un moodboard (sans l'ouvrir) et rend son identifiant. */
export async function createBoard(name: string): Promise<string> {
  const repo = useApp.getState().repo
  if (!repo) throw new Error('Form n\'est pas prêt.')
  const board = await repo.createPage(null, 'moodboard')
  const patch = { title: name.trim() || 'Moodboard', icon: '🖼️' }
  await repo.updateObject(board.id, patch)
  useApp.setState((s) => ({ objects: [...s.objects, { ...board, ...patch }] }))
  return board.id
}

/**
 * Choisit une photo comme couverture d'un moodboard, sans la poser sur sa toile : elle est seulement gardée avec le moodboard
 * (on peut ensuite la poser sur la toile comme n'importe quelle image). Rend faux si la photo est illisible.
 */
export async function setBoardCoverFromFile(boardId: string, cover: Blob & { name?: string }): Promise<boolean> {
  const repo = useApp.getState().repo
  const board = useApp.getState().objects.find((o) => o.id === boardId)
  const prepared = await processImage(cover).catch(() => null)
  if (!repo || !board || !prepared) return false
  const assetId = crypto.randomUUID()
  await repo.saveBoardAsset({
    board_id: boardId, id: assetId, name: cover.name || 'couverture',
    width: prepared.width, height: prepared.height, data_url: prepared.dataUrl, thumb_url: prepared.thumbUrl, created_at: new Date().toISOString(),
  })
  const properties = withCoverAsset(board.properties ?? null, assetId)
  await repo.updateObject(boardId, { properties })
  useApp.setState((s) => ({ objects: s.objects.map((o) => (o.id === boardId ? { ...o, properties } : o)) }))
  return true
}
/** Crée un moodboard avec une photo de couverture ; si la photo est illisible, il est quand même créé (sans couverture). */
export async function createBoardWithCover(name: string, cover: Blob & { name?: string }): Promise<{ id: string; coverFailed: boolean }> {
  const id = await createBoard(name)
  return { id, coverFailed: !(await setBoardCoverFromFile(id, cover)) }
}
/** Les moodboards qui contiennent déjà une image de ce bloc. */
export async function boardsContaining(blockId: string): Promise<string[]> {
  const db = await getDb()
  const prefix = assetPrefix(blockId)
  const rows = await db.select<{ board_id: string }[]>('SELECT DISTINCT board_id FROM board_assets WHERE substr(name, 1, length($1)) = $1', [prefix])
  return rows.map((r) => r.board_id)
}

async function toBlob(url: string): Promise<Blob | null> {
  try {
    const r = await fetch(url)
    return r.ok ? await r.blob() : null
  } catch {
    return null
  }
}

/** Ajoute les images des blocs au moodboard. Rend le nombre d'images ajoutées et le nombre de fichiers illisibles. */
export async function addBlocksToBoard(boardId: string, blocks: readonly GridBlock[]): Promise<{ added: number; failed: number }> {
  const app = useApp.getState()
  const repo = app.repo
  const board = app.objects.find((o) => o.id === boardId && o.type === 'moodboard' && !o.deleted_at)
  if (!repo || !board) throw new Error("Ce moodboard n'existe plus.")
  const root = useLibrary.getState().root
  const thumbsDir = useGrid.getState().thumbsDir
  const created: BoardItem[] = []
  let failed = 0
  for (const block of blocks) {
    for (const f of slidesOf(await loadBlockFiles(block.id))) {
      // Une vidéo reste dans la bibliothèque : le moodboard garde son emplacement et la lit (il ne copie qu'une image fixe pour les autres fichiers).
      if (f.kind === 'video' && !f.missing) {
        const path = originalPath(root, f.rel)
        created.push(makeVideo({ x: 0, y: 0 }, path, videoTitle(path)))
        continue
      }
      let prepared = null
      // L'original d'abord (sauf pour une vidéo : on prend son image d'aperçu) ; sinon la miniature (HEIC, fichier absent…).
      const original = f.kind === 'image' && !f.missing ? await toBlob(fileUrl(originalPath(root, f.rel))) : null
      if (original) prepared = await processImage(original).catch(() => null)
      if (!prepared && f.thumb && thumbsDir) {
        const thumb = await toBlob(fileUrl(thumbPath(thumbsDir, f.thumb)))
        if (thumb) prepared = await processImage(thumb).catch(() => null)
      }
      if (!prepared) {
        failed++
        continue
      }
      const item = makeImage(crypto.randomUUID(), prepared.width, prepared.height, { x: 0, y: 0 })
      await repo.saveBoardAsset({
        board_id: boardId, id: item.assetId!, name: assetName(block.id, f.rel.split(/[\\/]/).pop() ?? 'image'),
        width: prepared.width, height: prepared.height, data_url: prepared.dataUrl, thumb_url: prepared.thumbUrl, created_at: new Date().toISOString(),
      })
      created.push(item)
    }
  }
  if (created.length > 0) {
    const current = parseBoard(useApp.getState().objects.find((o) => o.id === boardId)?.content ?? board.content)
    const content = serializeBoard({ ...current, items: placeNewItems(current.items, created) })
    await repo.updateObject(boardId, { content })
    useApp.setState((s) => ({ objects: s.objects.map((o) => (o.id === boardId ? { ...o, content } : o)) }))
    // Si ce moodboard est ouvert, sa toile est rechargée pour montrer les nouvelles images.
    useBoardReload.getState().bump(boardId)
  }
  return { added: created.length, failed }
}

/** Ajoute des fichiers image (glissés depuis l'ordinateur) au moodboard. Rend le nombre d'images ajoutées et le nombre de fichiers illisibles. */
export async function addFilesToBoard(boardId: string, files: readonly File[]): Promise<{ added: number; failed: number }> {
  const repo = useApp.getState().repo
  if (!repo) throw new Error('Form n\'est pas prêt.')
  const created: BoardItem[] = []
  let failed = 0
  for (const file of files) {
    const prepared = await processImage(file).catch(() => null)
    if (!prepared) {
      failed++
      continue
    }
    const item = makeImage(crypto.randomUUID(), prepared.width, prepared.height, { x: 0, y: 0 })
    await repo.saveBoardAsset({
      board_id: boardId, id: item.assetId!, name: file.name || 'image',
      width: prepared.width, height: prepared.height, data_url: prepared.dataUrl, thumb_url: prepared.thumbUrl, created_at: new Date().toISOString(),
    })
    created.push(item)
  }
  if (created.length > 0) {
    const current = parseBoard(useApp.getState().objects.find((o) => o.id === boardId)?.content ?? null)
    const content = serializeBoard({ ...current, items: placeNewItems(current.items, created) })
    await repo.updateObject(boardId, { content })
    useApp.setState((s) => ({ objects: s.objects.map((o) => (o.id === boardId ? { ...o, content } : o)) }))
    useBoardReload.getState().bump(boardId)
  }
  return { added: created.length, failed }
}

/**
 * Les images de ces blocs de la bibliothèque, prêtes à poser sur une toile ouverte (l'original, sinon la miniature).
 * Les vidéos sont laissées de côté (elles se posent avec Ajouter > Vidéo…).
 */
export async function blockImageFiles(blocks: readonly GridBlock[]): Promise<{ files: File[]; skipped: number }> {
  const root = useLibrary.getState().root
  const thumbsDir = useGrid.getState().thumbsDir
  const files: File[] = []
  let skipped = 0
  for (const block of blocks) {
    for (const f of slidesOf(await loadBlockFiles(block.id))) {
      if (f.kind === 'video') { skipped++; continue }
      const base = f.rel.split(/[\\/]/).pop() ?? 'image'
      const readable = f.kind === 'image' && !f.missing && !/\.(heic|heif)$/i.test(f.rel)
      let blob = readable ? await toBlob(fileUrl(originalPath(root, f.rel))) : null
      if (!blob && f.thumb && thumbsDir) blob = await toBlob(fileUrl(thumbPath(thumbsDir, f.thumb)))
      if (!blob) { skipped++; continue }
      files.push(new File([blob], assetName(block.id, base), { type: blob.type.startsWith('image/') ? blob.type : 'image/jpeg' }))
    }
  }
  return { files, skipped }
}

export { addedMessage }
