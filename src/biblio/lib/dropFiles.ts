// Lire ce qu'on glisse depuis l'ordinateur : des images, ou un dossier (on prend alors toutes ses images, sous-dossiers compris, et son nom).

const IMAGE = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?|heic|heif)$/i

/** Vrai si le fichier ressemble à une image. */
export const isImageFile = (f: File) => f.type.startsWith('image/') || IMAGE.test(f.name)

function readDir(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader()
  const all: FileSystemEntry[] = []
  return new Promise((resolve) => {
    const next = () => reader.readEntries((batch) => {
      if (batch.length === 0) resolve(all)
      else { all.push(...batch); next() }
    }, () => resolve(all))
    next()
  })
}

async function collect(entry: FileSystemEntry, out: File[]) {
  if (entry.isFile) {
    const file = await new Promise<File | null>((resolve) => (entry as FileSystemFileEntry).file(resolve, () => resolve(null)))
    if (file && isImageFile(file)) out.push(file)
  } else if (entry.isDirectory) {
    for (const child of await readDir(entry as FileSystemDirectoryEntry)) await collect(child, out)
  }
}

/** Les images glissées, et le nom du dossier s'il n'y a qu'un dossier. */
export async function readDrop(data: DataTransfer): Promise<{ folder: string | null; files: File[] }> {
  const entries = Array.from(data.items).map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e)
  if (entries.length === 0) return { folder: null, files: Array.from(data.files).filter(isImageFile) }
  const files: File[] = []
  for (const e of entries) await collect(e, files)
  const folder = entries.length === 1 && entries[0].isDirectory ? entries[0].name : null
  return { folder, files }
}
