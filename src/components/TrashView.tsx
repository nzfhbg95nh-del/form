import { useEffect, useState } from 'react'
import { useApp } from '@/store/app'
import { askConfirm } from '@/lib/confirm'
import { Screen, ScreenHeader } from '@/components/Screen'
import { EmptyState } from '@/components/States'
import { TabRail } from '@/components/TabRail'
import { Trash2 } from 'lucide-react'
import { TrashView as ImagesTrash } from '@/biblio/components/TrashView.tsx'
import { useTrash } from '@/biblio/store/trash.ts'

/** La corbeille de Form : les images de la bibliothèque et les pages, au même endroit. */
export function TrashView() {
  const { objects, restore, purge } = useApp()
  const imageCount = useTrash((s) => s.count)
  const refreshImages = useTrash((s) => s.refresh)
  // On n'affiche que les pages « de tête » : leurs sous-pages reviennent avec elles.
  const trashed = objects.filter((o) => {
    if (!o.deleted_at) return false
    const parent = objects.find((p) => p.id === o.parent_id)
    return !(parent && parent.deleted_at === o.deleted_at)
  })
  const [tab, setTab] = useState<'images' | 'pages' | null>(null)
  useEffect(() => {
    void refreshImages().catch(() => undefined)
  }, [refreshImages])
  // Par défaut, l'onglet qui a quelque chose à montrer.
  const current = tab ?? (imageCount === 0 && trashed.length > 0 ? 'pages' : 'images')

  return (
    <Screen>
      <ScreenHeader title="Corbeille" />
      <TabRail
        className="mb-5" label="Corbeille" value={current} onChange={setTab}
        items={[
          { id: 'images' as const, label: 'Images', badge: imageCount > 0 ? String(imageCount) : undefined },
          { id: 'pages' as const, label: 'Pages', badge: trashed.length > 0 ? String(trashed.length) : undefined },
        ]}
      />

      {current === 'images' ? (
        <ImagesTrash />
      ) : (
        <>
          {trashed.length === 0 && <EmptyState icon={<Trash2 size={24} />} title="Aucune page dans la corbeille" hint="Les pages supprimées arrivent ici. Tu peux les restaurer tant qu'elles y sont." />}
          {trashed.map((p) => (
            <div key={p.id} className="flex items-center justify-between border-b border-[var(--border)] py-2">
              <span>{p.title || 'Nouvelle page'}</span>
              <span className="flex gap-3 text-sm">
                <button className="text-[var(--accent)]" onClick={() => restore(p.id)}>Restaurer</button>
                <button
                  className="text-danger"
                  onClick={async () => {
                    if (await askConfirm('Supprimer définitivement cette page ? Impossible de revenir en arrière.')) void purge(p.id)
                  }}
                >
                  Supprimer définitivement
                </button>
              </span>
            </div>
          ))}
        </>
      )}
    </Screen>
  )
}
