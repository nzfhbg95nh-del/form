import { useEffect, useMemo, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Check, X } from 'lucide-react'
import { loadTypeGuesser, OTHER_TYPE_ID } from '@/biblio/lib/classifyRun.ts'
import { getDb } from '@/biblio/lib/db.ts'
import { fileUrl, thumbPath } from '@/biblio/lib/media.ts'
import { addBlockType } from '@/biblio/lib/types.ts'
import { useAi } from '@/biblio/store/ai.ts'
import { useGrid } from '@/biblio/store/grid.ts'
import { useToast } from '@/biblio/store/toast.ts'

const PAGE = 24
const nf = new Intl.NumberFormat('fr-FR')

/**
 * « Trier les Autres » : les images que l'IA a mises dans « Autres », chacune avec les 3 types qu'elle hésite à leur donner.
 * Un clic range l'image (choix à la main : il devient un exemple pour l'IA), « Vraiment autre » la laisse dans Autres pour de bon.
 * En terminant, le classement est refait : l'IA a appris de ces choix.
 */
export function TypeTriage({ onClose }: { onClose: () => void }) {
  const types = useGrid((s) => s.typeIndex.types)
  const blocks = useGrid((s) => s.blocks)
  const [thumbsDir, setThumbsDir] = useState(useGrid.getState().thumbsDir)
  const [ids, setIds] = useState<string[] | null>(null)
  const [guess, setGuess] = useState<((id: string, n?: number) => { typeId: string; score: number }[]) | null>(null)
  const [done, setDone] = useState<Map<string, string>>(new Map())
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    if (!thumbsDir) void invoke<string>('thumbs_dir').then(setThumbsDir).catch(() => undefined)
    void (async () => {
      const d = await getDb()
      const rows = await d.select<{ id: string }[]>(
        "SELECT t.block_id AS id FROM lib_block_types t JOIN lib_blocks b ON b.id = t.block_id WHERE t.type_id = $1 AND t.origin = 'auto' AND b.trashed_at IS NULL",
        [OTHER_TYPE_ID],
      )
      setIds(rows.map((r) => r.id))
      const g = await loadTypeGuesser()
      setGuess(() => g)
    })().catch(() => setIds([]))
  }, [thumbsDir])

  const byId = useMemo(() => new Map(blocks.map((b) => [b.id, b])), [blocks])
  const nameOf = (id: string) => types.find((t) => t.id === id)?.name ?? id
  const visible = (ids ?? []).filter((id) => byId.has(id)).slice(0, shown)

  const choose = async (blockId: string, typeId: string) => {
    await addBlockType(blockId, typeId === OTHER_TYPE_ID ? 'Autres' : nameOf(typeId))
    setDone((m) => new Map(m).set(blockId, typeId))
  }

  const finish = () => {
    onClose()
    if (done.size === 0) return
    useToast.getState().show(`${nf.format(done.size)} image${done.size > 1 ? 's' : ''} rangée${done.size > 1 ? 's' : ''} : l'IA refait le classement avec ces nouveaux exemples.`)
    void useAi.getState().classify().then(() => useGrid.getState().loadTypes())
  }

  return (
    <div className="form-overlay fixed inset-0 z-[60] flex flex-col p-4" role="dialog" aria-label="Trier les Autres">
      <div className="form-dialog mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 px-2 pb-3 pt-1">
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">Trier les Autres</div>
            <div className="text-xs text-[var(--fg-muted)]">
              {ids === null ? 'Ouverture…' : `${nf.format(ids.length)} images dans « Autres ». `}
              Choisis le bon type en un clic : chaque choix apprend à l'IA. « Vraiment autre » les laisse dans Autres.
            </div>
          </div>
          {done.size > 0 && <span className="text-xs text-[var(--fg-muted)]">{nf.format(done.size)} rangée{done.size > 1 ? 's' : ''}</span>}
          <button className="btn" onClick={onClose}><X size={14} /> Fermer</button>
          <button className="btn btn-dark" onClick={finish}><Check size={14} /> Terminer et reclasser</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl p-3" style={{ background: 'var(--bg-side)' }}>
          {ids !== null && visible.length === 0 && <p className="p-4 text-sm text-[var(--fg-muted)]">Rien à trier : aucune image dans « Autres ».</p>}
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
            {visible.map((id) => {
              const b = byId.get(id)!
              const picked = done.get(id)
              const options = guess ? guess(id, 3) : []
              return (
                <div key={id} className="flex flex-col overflow-hidden rounded-xl transition-opacity" style={{ background: 'var(--bg)', boxShadow: 'var(--shadow-soft)', opacity: picked ? 0.45 : 1 }}>
                  <div className="h-40 w-full" style={{ background: 'var(--bg-hover)' }}>
                    {b.thumb && thumbsDir && <img src={fileUrl(thumbPath(thumbsDir, b.thumb))} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex flex-col gap-1.5 p-2">
                    {picked ? (
                      <div className="flex items-center gap-1.5 px-1 py-1 text-sm font-medium"><Check size={14} style={{ color: '#448361' }} /> {picked === OTHER_TYPE_ID ? 'Vraiment autre' : nameOf(picked)}</div>
                    ) : (
                      <>
                        {guess === null && <div className="px-1 text-xs text-[var(--fg-muted)]">L'IA réfléchit…</div>}
                        {options.map((o) => (
                          <button key={o.typeId} className="btn justify-between" onClick={() => void choose(id, o.typeId)}>
                            <span className="truncate">{nameOf(o.typeId)}</span>
                            <span className="text-[11px] tabular-nums text-[var(--fg-muted)]">{Math.round(o.score * 100)} %</span>
                          </button>
                        ))}
                        <button className="rounded-lg px-2 py-1 text-left text-xs text-[var(--fg-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--fg)]" onClick={() => void choose(id, OTHER_TYPE_ID)}>Vraiment autre</button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          {ids !== null && (ids.filter((id) => byId.has(id)).length > shown) && (
            <div className="mt-4 flex justify-center"><button className="btn" onClick={() => setShown((n) => n + PAGE)}>Voir {PAGE} images de plus</button></div>
          )}
        </div>
      </div>
    </div>
  )
}
