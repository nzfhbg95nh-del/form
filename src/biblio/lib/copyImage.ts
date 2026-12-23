// Copier une image de la bibliothèque dans le presse-papiers. Windows n'accepte que le PNG : on convertit au passage.
import { fileUrl } from './media.ts'

export async function copyImageFile(fullPath: string): Promise<void> {
  const bitmap = await createImageBitmap(await (await fetch(fileUrl(fullPath))).blob())
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  bitmap.close()
  const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!png) throw new Error('conversion impossible')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}
