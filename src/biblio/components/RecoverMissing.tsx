import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { Download, Square, Wrench } from 'lucide-react'
import { askConfirm } from '@/lib/confirm'
import { buildJobs, loadSaverSettings } from '@/biblio/lib/saver.ts'
import { listMissing, RECOVERABLE, recoverMissing, recoverUrl, type RecoverProgress, type RecoverResult } from '@/biblio/lib/recover.ts'
import { useLibrary } from '@/biblio/store/library.ts'
import { useToast } from '@/biblio/store/toast.ts'

const nf = new Intl.NumberFormat('fr-FR')

/** Le message de fin, en français simple. */
export function recoverMessage(r: RecoverResult): string {
  const parts = [r.restored > 0 ? `${nf.format(r.restored)} fichier${r.restored > 1 ? 's' : ''} retrouvé${r.restored > 1 ? 's' : ''}` : 'Aucun fichier retrouvé']
  if (r.failed > 0) parts.push(`${nf.format(r.failed)} plus en ligne (supprimés par leur auteur, ou vidéos)`)
  return `${parts.join(', ')}.${r.stoppedBecause ? ` ${r.stoppedBecause}` : ''}`
}

/** Réglages › Bibliothèque : retélécharger tous les fichiers introuvables qui viennent d'Instagram ou de Pinterest. */
export function RecoverMissing() {
  const root = useLibrary((s) => s.root)
  const missingTotal = useLibrary((s) => s.stats?.missing ?? 0)
  const [counts, setCounts] = useState<{ online: number; pinterest: number; manual: number } | null>(null)
  const [progress, setProgress] = useState<RecoverProgress | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const stop = useRef(false)

  useEffect(() => {
    void listMissing().then((list) => {
      const online = list.filter((f) => RECOVERABLE.has(f.source) && recoverUrl(f) !== null).length
      const pinterest = list.filter((f) => f.source === 'pinterest').length
      setCounts({ online, pinterest, manual: list.length - online - pinterest })
    }).catch(() => setCounts(null))
  }, [missingTotal])

  // « Tout réparer » : après Instagram post par post, un retéléchargement complet (Instagram et tes tableaux Pinterest) tourne en fond ;
  // à la fin, la bibliothèque est relue et le compte des introuvables se met à jour.
  const [full, setFull] = useState<'idle' | 'running'>('idle')
  useEffect(() => {
    if (full !== 'running') return
    let off: (() => void) | undefined
    void listen<{ error: string | null; new: number }>('saver-done', (e) => {
      setFull('idle')
      setResult((r) => `${r ?? ''} Retéléchargement complet terminé : ${nf.format(e.payload.new)} fichier${e.payload.new > 1 ? 's' : ''} reçu${e.payload.new > 1 ? 's' : ''}.${e.payload.error ? ` (${e.payload.error})` : ''}`)
      void useLibrary.getState().update()
    }).then((f) => { off = f })
    return () => off?.()
  }, [full])

  if (missingTotal === 0) return null
  const repairAll = async () => {
    if (!(await askConfirm('Tout réparer ?\n\n1. Les fichiers venus d’Instagram sont retéléchargés post par post.\n2. Puis Form reparcourt tous tes enregistrés Instagram et tous tes tableaux Pinterest, et retélécharge ce qui manque, à sa place.\n\nÇa peut prendre plusieurs heures (Form fait des pauses pour ne pas te faire bloquer). Tu peux continuer à utiliser Form pendant ce temps.', { label: 'Tout réparer' }))) return
    await run()
    const { settings } = await loadSaverSettings()
    const { jobs, problem } = buildJobs(settings)
    if (problem) { setResult((r) => `${r ?? ''} Retéléchargement complet impossible : ${problem}`); return }
    try {
      const started = await invoke<boolean>('saver_start', { outDir: root, jobs, full: true })
      if (started) setFull('running')
      else setResult((r) => `${r ?? ''} Un téléchargement est déjà en cours : relance « Tout réparer » quand il sera fini.`)
    } catch (e) {
      setResult((r) => `${r ?? ''} Retéléchargement complet impossible : ${String(e)}`)
    }
  }
  const run = async () => {
    stop.current = false
    setResult(null)
    setProgress({ done: 0, total: 0, restored: 0, failed: 0, label: '' })
    try {
      const r = await recoverMissing(root, { onProgress: setProgress, shouldStop: () => stop.current })
      if (r.restored > 0) await useLibrary.getState().update()
      setResult(recoverMessage(r))
    } catch (e) {
      setResult(`La récupération a échoué : ${String(e)}`)
    } finally {
      setProgress(null)
    }
  }
  const busy = progress !== null

  return (
    <div className="mt-4 rounded-lg border border-[var(--border)] p-4 text-sm">
      <div className="mb-1 font-medium">Retrouver les fichiers introuvables</div>
      <p className="mb-3 text-[var(--fg-muted)]">
        {counts ? <>{nf.format(counts.online)} viennent d’Instagram : Form peut les retélécharger depuis le post d’origine et les remettre à leur place. </> : null}
        {counts && counts.pinterest > 0 ? <>{nf.format(counts.pinterest)} viennent de Pinterest : « Tout réparer » les retrouve en reparcourant tes tableaux (une épingle supprimée, ou d’un tableau qui n’est plus dans ton profil, ne peut pas revenir). </> : null}
        {counts && counts.manual > 0 ? <>{nf.format(counts.manual)} ont été ajoutés à la main : sans source, ils ne peuvent pas être retéléchargés. </> : null}
        Compte quelques secondes par post (Form fait des pauses pour ne pas se faire bloquer) ; tu peux arrêter et reprendre plus tard.
      </p>
      {busy ? (
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-side)]"><div className="h-full bg-[#2383e2]" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></div>
          <span className="shrink-0 tabular-nums text-[var(--fg-muted)]">{progress.label} {nf.format(progress.done)} / {nf.format(progress.total)} · {nf.format(progress.restored)} retrouvés</span>
          <button className="btn !py-0.5 !text-xs" onClick={() => { stop.current = true }}><Square size={12} /> Arrêter</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={full === 'running'} onClick={() => void repairAll()}><Wrench size={14} /> {full === 'running' ? 'Retéléchargement complet en cours…' : 'Tout réparer'}</button>
          <button className="btn" disabled={!counts || counts.online === 0} onClick={() => void run()}><Download size={14} /> Seulement Instagram, post par post</button>
        </div>
      )}
      {result && <p className="mt-2">{result}</p>}
    </div>
  )
}

/** Vue détail d'une image introuvable : retélécharger cette image seulement. */
export function RecoverOne({ blockId, onDone }: { blockId: string; onDone: () => void }) {
  const root = useLibrary((s) => s.root)
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const r = await recoverMissing(root, { blockIds: [blockId] })
      if (r.restored > 0) await useLibrary.getState().update()
      useToast.getState().show(r.noSource > 0 && r.restored === 0 && r.failed === 0 ? 'Cette image a été ajoutée à la main : pas de source pour la retélécharger.' : recoverMessage(r))
      onDone()
    } finally {
      setBusy(false)
    }
  }
  return <button className="btn mt-3" disabled={busy} onClick={() => void run()}><Download size={14} /> {busy ? 'Téléchargement…' : 'Retélécharger depuis l’original'}</button>
}
