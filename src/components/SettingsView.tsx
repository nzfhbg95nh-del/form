import { useEffect, useState } from 'react'
import { Copy, FolderOpen, History, Save } from 'lucide-react'
import { open, save } from '@tauri-apps/plugin-dialog'
import { SettingRow, SettingsSection } from '@/components/SettingsUi'
import { SystemCheck } from '@/components/SystemCheck'
import { revealItemInDir } from '@tauri-apps/plugin-opener'
import { backupDirs, backupFileName, joinPath, restoreBackup, todayISO } from '@/lib/backup'
import { useLibrary } from '@/biblio/store/library'
import { isTauri } from '@/lib/repo'
import { useApp } from '@/store/app'
import { askConfirm } from '@/lib/confirm'

/** Réglages de Form : la sauvegarde de tes données (`backup`) ou la vérification de cet ordinateur (`computer`). */
export function GeneralSettings({ part }: { part: 'backup' | 'computer' }) {
  const repo = useApp((s) => s.repo)
  const [dir, setDir] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const root = useLibrary((s) => s.root)
  const desktop = isTauri()

  useEffect(() => {
    // Le dossier de sauvegarde suit la bibliothèque (« sauvegardes » dedans) ; si elle est introuvable, c'est Documents\Form sauvegardes.
    if (repo && desktop) void backupDirs(repo).then((d) => setDir(d[0] ?? null)).catch(() => setDir(null))
    void repo?.getSetting('last_backup_date').then(setLast)
  }, [repo, desktop, root])

  const run = async (fn: () => Promise<string | void>) => {
    try {
      const m = await fn()
      setMsg(null)
      // Un petit message en bas de l'écran confirme ce qui vient d'être fait.
      if (m) {
        useApp.setState({ toast: m })
        window.setTimeout(() => useApp.setState({ toast: null }), 3000)
      }
    } catch (e) {
      setMsg(`Erreur : ${String(e)}`)
    }
  }

  const backupNow = () =>
    run(async () => {
      if (!repo || !dir) return
      // Nom avec l'heure pour pouvoir sauvegarder plusieurs fois le même jour.
      const n = new Date()
      const stamp = `${String(n.getHours()).padStart(2, '0')}h${String(n.getMinutes()).padStart(2, '0')}m${String(n.getSeconds()).padStart(2, '0')}`
      await repo.backupTo(joinPath(dir, backupFileName(`${todayISO()}-${stamp}`)))
      return 'Sauvegarde effectuée.'
    })

  const exportAll = () =>
    run(async () => {
      if (!repo) return
      const target = await save({
        title: 'Enregistrer une copie de mes données',
        defaultPath: backupFileName(todayISO()),
        filters: [{ name: 'Base Form', extensions: ['db'] }],
      })
      if (target) {
        await repo.backupTo(target)
        return 'Copie enregistrée.'
      }
    })

  const restore = () =>
    run(async () => {
      const chosen = await open({
        title: 'Choisir la sauvegarde à restaurer',
        defaultPath: dir ?? undefined,
        filters: [{ name: 'Sauvegarde Form', extensions: ['db'] }],
      })
      if (typeof chosen !== 'string') return
      const ok = await askConfirm(
        'Restaurer cette sauvegarde ?\n\n' + chosen + '\n\n' +
        'Tout ce que tu as fait depuis cette sauvegarde sera remplacé par son contenu. ' +
        'Ta base actuelle est gardée de côté (fichier « form.avant-restauration-… »). Form va se fermer puis se rouvrir tout seul.',
      )
      if (!ok) return 'Restauration annulée.'
      await restoreBackup(chosen)
    })

  const lastText = last ? last.split('-').reverse().join('/') : null
  const fallback = !!dir && !!root.trim() && !dir.toLowerCase().startsWith(root.trim().toLowerCase())

  if (part === 'computer') {
    return (
      <SettingsSection title="Vérification" description="Utile quand tu installes Form sur un autre ordinateur.">
        <SystemCheck />
      </SettingsSection>
    )
  }

  return (
    <div>
      {!desktop && <p className="mb-8 text-sm text-[var(--fg-muted)]">La sauvegarde n'est disponible que dans l'application Windows.</p>}
      {msg && <p className="mb-8 text-sm" role="alert" style={{ color: 'var(--red)' }}>{msg}</p>}

      <SettingsSection title="Sauvegarde automatique" description="Une copie est faite toute seule une fois par jour. Les 30 dernières sont gardées.">
        <SettingRow label="Dernière sauvegarde" hint={lastText ? `Le ${lastText}` : 'Aucune sauvegarde pour le moment.'}>
          <button className="btn" disabled={!desktop || !dir} onClick={backupNow}><Save size={15} /> Sauvegarder maintenant</button>
        </SettingRow>
        <SettingRow
          label="Dossier des sauvegardes"
          hint={
            <>
              <span className="block truncate" title={dir ?? undefined}>{dir ?? '—'}</span>
              {fallback ? (
                <span className="mt-0.5 block" style={{ color: '#d9730d' }}>Ta bibliothèque est introuvable : en attendant, les sauvegardes vont dans ce dossier de secours.</span>
              ) : (
                <span className="mt-0.5 block">Le dossier « sauvegardes » de ta bibliothèque : il voyage avec elle quand tu la déplaces.</span>
              )}
            </>
          }
        >
          <button className="btn" disabled={!desktop || !dir} onClick={() => void run(async () => { await revealItemInDir(dir!) })}><FolderOpen size={15} /> Ouvrir</button>
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Copies et restauration">
        <SettingRow label="Enregistrer une copie ailleurs" hint="Sur une clé USB, dans OneDrive ou dans un autre dossier.">
          <button className="btn" disabled={!desktop} onClick={exportAll}><Copy size={15} /> Enregistrer…</button>
        </SettingRow>
        <SettingRow label="Restaurer une sauvegarde" hint="Revenir à une copie. Ta base actuelle est gardée de côté, puis Form redémarre.">
          <button className="btn" disabled={!desktop} onClick={restore}><History size={15} /> Restaurer…</button>
        </SettingRow>
      </SettingsSection>

    </div>
  )
}
