import { SplitSlider } from '@/components/SplitSlider'
import { TypeTriage } from './TypeTriage.tsx'
import { thresholdEstimate } from '@/biblio/lib/classifyEstimate.ts'
import { useEffect, useState } from 'react'
import { open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { desktopDir, documentDir } from '@tauri-apps/api/path'
import { revealItemInDir } from '@tauri-apps/plugin-opener'
import { Download, FolderOpen, RefreshCw, Shapes, Trash2 } from 'lucide-react'
import { SelectMenu, SettingRow, SettingsSection } from '@/components/SettingsUi'
import { AUTO_FREQUENCIES, parseFrequency, type AutoFrequency } from '@/biblio/lib/autoUpdate.ts'
import { getSetting, setSetting } from '@/biblio/lib/library.ts'
import { formatBytes, formatSeconds } from '@/biblio/lib/vectors.ts'
import { useAi } from '@/biblio/store/ai.ts'
import { useLibrary } from '@/biblio/store/library.ts'
import { useTrash } from '@/biblio/store/trash.ts'
import { DuplicatesView } from './DuplicatesView.tsx'
import { MoveLibrary } from './MoveLibrary.tsx'
import { RecipeFolder } from './RecipeFolder.tsx'
import { SaverSection } from './SaverSection.tsx'
import { TrashView } from './TrashView.tsx'

const nf = new Intl.NumberFormat('fr-FR')

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <SettingRow label={label}>
      <span className="text-sm tabular-nums">{nf.format(value)}</span>
    </SettingRow>
  )
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--bg-hover)' }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${total > 0 ? pct : 100}%`, background: 'var(--accent)', opacity: total > 0 ? 1 : 0.4 }} />
    </div>
  )
}

/**
 * IA locale : seulement le classement par type. Les empreintes, les couleurs et le texte des vidéos se calculent tout seuls après
 * chaque mise à jour ; les boutons de téléchargement des modèles n'apparaissent que si un modèle manque encore.
 */
function AiSection() {
  const { status, dlDone, dlTotal, error, download, classifying, classDone, classTotal, lastClassify, clearAuto, classify, threshold, setThreshold, text, textDone, downloadText } = useAi()
  const [cleared, setCleared] = useState<number | null>(null)
  const [sorting, setSorting] = useState(false)
  if (!status) return null
  const downloading = status.downloading
  const partial = !status.model_ready && status.downloaded > 0
  const fr = new Intl.NumberFormat('fr-FR')

  const pct = Math.round(threshold * 100)
  const estimate = thresholdEstimate(threshold)

  return (
    <div>
      {!status.model_ready && (downloading || partial || error) && (
        <div className="mb-10">
          <SettingRow
            label={downloading ? "Téléchargement du modèle d'images" : "Le téléchargement du modèle d'images s'est arrêté"}
            hint={(downloading || partial) ? `${formatBytes(downloading ? dlDone : status.downloaded)} / ${formatBytes(status.model_size)} (une seule fois)` : undefined}
          >
            {!downloading && <button className="btn btn-primary" onClick={() => void download()}><Download size={16} /> Reprendre ({formatBytes(status.model_size)})</button>}
          </SettingRow>
          {(downloading || partial) && <ProgressBar done={downloading ? dlDone : status.downloaded} total={dlTotal || status.model_size} />}
        </div>
      )}
      {status.model_ready && text && !text.ready && (text.downloading || text.downloaded > 0 || error) && (
        <div className="mb-10">
          <SettingRow
            label={text.downloading ? 'Téléchargement du modèle de texte' : "Le téléchargement du modèle de texte s'est arrêté"}
            hint={(text.downloading || text.downloaded > 0) ? `${formatBytes(text.downloading ? textDone : text.downloaded)} / ${formatBytes(text.total)} (une seule fois)` : undefined}
          >
            {!text.downloading && <button className="btn btn-primary" onClick={() => void downloadText()}><Download size={16} /> Reprendre ({formatBytes(text.total)})</button>}
          </SettingRow>
          {(text.downloading || text.downloaded > 0) && <ProgressBar done={text.downloading ? textDone : text.downloaded} total={text.total} />}
        </div>
      )}

      <SettingsSection
        title="Classement automatique par type"
        description="Les images de tes tableaux gardent le type de leur tableau. Pour les autres, l'IA donne un type seulement si elle est assez sûre (en comparant avec ce que tu as rangé) ; elle repère aussi par description Typo, Recette et les astuces. Le reste va dans « Autres ». Tu peux corriger image par image dans la vue détail."
      >
        <SettingRow
          label="Confiance minimale"
          hint={`À ${pct} % : environ ${estimate.ranged} % des images rangées dans un type, avec ${estimate.right} % de bons types. Plus haut, moins d'erreurs mais plus d'images dans « Autres ».`}
        >
          <SplitSlider small label="" format={(v) => `${v} %`} className="w-48" min={20} max={95} step={5} value={pct} onChange={(v) => void setThreshold(v / 100)} valueLabel={`${pct} %`} ariaLabel="Confiance minimale" />
        </SettingRow>
        <SettingRow
          label="Refaire le classement"
          hint={lastClassify
            ? `Dernier classement : ${formatSeconds(lastClassify.seconds)}. ${fr.format(lastClassify.byNeighbours)} images rangées par comparaison avec les ${fr.format(lastClassify.examples)} que tu as rangées ; ${fr.format(lastClassify.fallback)} dans « Autres ».${Object.keys(lastClassify.semantic).length > 0 ? ` Par description : ${Object.entries(lastClassify.semantic).map(([id, n]) => `${id} ${fr.format(n)}`).join(', ')}.` : ''}`
            : 'Applique la confiance minimale choisie ci-dessus.'}
        >
          <button className="btn" onClick={() => void classify()} disabled={classifying}><RefreshCw size={15} className={classifying ? 'spin' : ''} /> Refaire</button>
        </SettingRow>
        {classifying && (
          <div className="pb-3">
            <div className="settings-hint text-xs">Comparaison avec tes images rangées… {classDone} / {classTotal}</div>
            <ProgressBar done={classDone} total={classTotal} />
          </div>
        )}
        <SettingRow label="Trier les « Autres »" hint="Ranger toi-même les images que l'IA n'a pas su classer.">
          <button className="btn" onClick={() => setSorting(true)} disabled={classifying}><Shapes size={15} /> Trier</button>
        </SettingRow>
        <SettingRow
          label="Annuler le classement automatique"
          hint={cleared !== null ? `Classement automatique annulé pour ${fr.format(cleared)} images.` : 'Retire les types donnés par l\'IA. Ceux que tu as choisis toi-même restent.'}
        >
          <button className="btn" onClick={() => void clearAuto().then((n) => setCleared(n))} disabled={classifying}>Annuler</button>
        </SettingRow>
        {sorting && <TypeTriage onClose={() => setSorting(false)} />}
        {error && <p className="mt-3 text-sm" style={{ color: 'var(--red)' }}>{error}</p>}
      </SettingsSection>
    </div>
  )
}

/** La corbeille de la bibliothèque : combien d'images, et l'accès à sa page. */
function TrashSection({ onOpen }: { onOpen: () => void }) {
  const count = useTrash((s) => s.count)
  const refresh = useTrash((s) => s.refresh)
  useEffect(() => {
    void refresh()
  }, [refresh])
  return (
    <SettingsSection title="Corbeille">
      <SettingRow
        label={count === 0 ? 'La corbeille est vide' : `${nf.format(count)} image${count > 1 ? 's' : ''} à la corbeille`}
        hint="Elles ont disparu de la bibliothèque, mais leurs fichiers sont intacts."
      >
        <button className="btn" onClick={onOpen}><Trash2 size={15} /> Ouvrir la corbeille</button>
      </SettingRow>
    </SettingsSection>
  )
}

/** Quand la bibliothèque se met à jour toute seule : jamais, à chaque démarrage (au départ), par jour, par semaine ou par mois. */
function AutoUpdate() {
  const [frequency, setFrequency] = useState<AutoFrequency | null>(null)
  const [lastDay, setLastDay] = useState('')
  useEffect(() => {
    void Promise.all([getSetting('library_auto_frequency'), getSetting('library_auto_update'), getSetting('library_auto_last_day')]).then(([f, legacy, last]) => {
      setFrequency(parseFrequency(f, legacy))
      setLastDay(last ?? '')
    })
  }, [])
  if (frequency === null) return null
  const choose = (next: AutoFrequency) => {
    setFrequency(next)
    void setSetting('library_auto_frequency', next)
    // L'ancien interrupteur reste d'accord avec le choix (une version plus ancienne lirait encore celui-là).
    void setSetting('library_auto_update', next === 'never' ? '0' : '1')
  }
  return (
    <SettingRow
      label="Mise à jour automatique"
      hint={
        'Quelques secondes après l\'ouverture de Form, quand c\'est le moment. Rien ne se lance s\'il n\'y a rien de nouveau.'
        + (frequency !== 'never' && frequency !== 'startup' ? (lastDay ? ` Dernière : ${lastDay.split('-').reverse().join('/')}.` : ' Aucune pour le moment.') : '')
      }
    >
      <SelectMenu items={AUTO_FREQUENCIES} value={frequency} onChange={choose} label="Fréquence de la mise à jour automatique" />
    </SettingRow>
  )
}

type Part = 'folder' | 'download' | 'recipes' | 'ai' | 'clean'

/** Les dossiers de la bibliothèque et à quoi ils servent. */
const FOLDERS = [
  ['instagram', 'tes enregistrements Instagram'],
  ['pinterest', 'tes épingles Pinterest'],
  ['images ajoutées', 'les images que tu ajoutes à la main'],
  ['recette', 'tes recettes (un dossier par recette, avec ses photos)'],
  ['cache', 'miniatures et modèle d\'IA : ils se refont tout seuls si on les perd'],
  ['sauvegardes', 'une copie de ta base de données par jour (recettes, pages, devis, factures)'],
] as const

/** Une partie des réglages de la bibliothèque (chaque partie est une entrée des Réglages). */
export function LibrarySettings({ part }: { part: Part }) {
  const { root, layout, phase, label, done, total, stats, lastResult, error, setRoot, update } = useLibrary()
  const [trashOpen, setTrashOpen] = useState(false)
  const [dupesOpen, setDupesOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<string | null>(null)
  const busy = phase !== 'idle'
  const missingFolder = !!layout && !layout.exists
  const noFolder = root.trim() === ''
  useEffect(() => {
    void useLibrary.getState().init()
    void useAi.getState().init(false)
  }, [])

  // Dossier introuvable (autre ordinateur, autre profil Windows) : on cherche un dossier « Bibliotheque » sur le Bureau ou dans Documents de CET ordinateur.
  useEffect(() => {
    if (!missingFolder && !noFolder) return
    let cancelled = false
    void (async () => {
      for (const base of [await desktopDir().catch(() => ''), await documentDir().catch(() => '')]) {
        if (!base) continue
        const path = `${base.replace(/[\\/]+$/, '')}\\Bibliotheque`
        if (path !== root && (await invoke<boolean>('library_dir_exists', { path }).catch(() => false))) {
          if (!cancelled) setCandidate(path)
          return
        }
      }
      if (!cancelled) setCandidate(null)
    })()
    return () => { cancelled = true }
  }, [missingFolder, noFolder, root])

  const choose = async () => {
    const picked = await open({ directory: true, defaultPath: root || undefined, title: 'Dossier « Bibliotheque »' })
    if (typeof picked === 'string') await setRoot(picked)
  }

  const reveal = async () => {
    setNote(null)
    try {
      await revealItemInDir(root)
    } catch {
      setNote('Impossible d\'ouvrir le dossier : il est introuvable ou Windows a refusé.')
    }
  }

  if (trashOpen) return <TrashView onBack={() => setTrashOpen(false)} />
  if (dupesOpen) return <DuplicatesView onBack={() => setDupesOpen(false)} />

  return (
    <div>
      {(missingFolder || noFolder) && (
        <div className="mb-10 flex flex-wrap items-center gap-3 rounded-lg px-4 py-3 text-sm" style={{ background: 'color-mix(in srgb, var(--red) 9%, transparent)' }}>
          <span className="min-w-0 flex-1">
            {noFolder ? 'Aucun dossier choisi : Form ne sait pas où est ta bibliothèque.' : 'Le dossier de la bibliothèque est introuvable (disque débranché ou dossier déplacé ?).'}
          </span>
          {candidate && <button className="btn btn-primary" onClick={() => void setRoot(candidate)} title={candidate}><FolderOpen size={16} /> Utiliser « {candidate} »</button>}
          <button className={'btn' + (candidate ? '' : ' btn-primary')} onClick={() => void choose()}><FolderOpen size={16} /> Choisir le dossier</button>
        </div>
      )}

      <div>
        {part === 'folder' && (
          <>
            <SettingsSection title="Emplacement">
              <SettingRow
                label="Dossier « Bibliotheque »"
                hint={
                  <>
                    <span className="block truncate" title={root}>{root || 'Aucun dossier choisi'}</span>
                    <span className="mt-0.5 block">Form ne retient que son chemin : après l'avoir déplacé, redonne-le ici et rien ne casse.</span>
                  </>
                }
              >
                <button className="btn" onClick={() => void choose()} disabled={busy}><FolderOpen size={15} /> Choisir…</button>
                <button className="btn" onClick={() => void reveal()} disabled={noFolder || missingFolder}>Ouvrir</button>
              </SettingRow>
              {note && <p className="pb-2 text-xs" style={{ color: 'var(--red)' }}>{note}</p>}
              <SettingRow
                stack
                label="Ce qu'il contient"
                hint={
                  (layout?.exists
                    ? (layout.cache_in_library ? 'Le cache est dans la bibliothèque. ' : 'Le cache est encore sur le disque C: : « Déplacer ma bibliothèque… » le range dans la bibliothèque. ')
                    : '')
                  + 'Form lit tes enregistrements sans les modifier. Seule exception, « Supprimer définitivement » : le fichier part dans la Corbeille Windows.'
                }
              >
                <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                  {FOLDERS.map(([name, use]) => (
                    <div key={name} className="contents">
                      <dt>{name}</dt>
                      <dd className="settings-hint">{use}</dd>
                    </div>
                  ))}
                </dl>
              </SettingRow>
            </SettingsSection>

            <SettingsSection title="Mise à jour">
              <SettingRow
                label="Mettre à jour la bibliothèque"
                hint={lastResult && !busy
                  ? `Dernière mise à jour : ${nf.format(lastResult.scanned)} fichiers lus, ${nf.format(lastResult.added)} nouveaux, ${nf.format(lastResult.missing)} disparus.`
                  : 'Cherche les nouveaux fichiers, fait leurs miniatures, leurs empreintes d\'IA et leurs couleurs, lit le texte des vidéos et les classe.'}
              >
                <button className="btn btn-primary" onClick={() => void update()} disabled={busy || noFolder}>
                  <RefreshCw size={15} className={phase === 'sync' ? 'spin' : ''} /> Mettre à jour
                </button>
              </SettingRow>
              {busy && (
                <div className="pb-3">
                  <div className="settings-hint text-xs">{label}{total > 0 ? ` ${nf.format(done)} / ${nf.format(total)}` : ''}</div>
                  <ProgressBar done={done} total={total} />
                </div>
              )}
              {error && <p className="pb-3 text-sm" style={{ color: 'var(--red)' }}>{error}</p>}
              <AutoUpdate />
            </SettingsSection>

            {stats && (
              <SettingsSection title="En chiffres">
                <Stat label="Blocs (images, vidéos, carrousels)" value={stats.blocks} />
                <Stat label="Fichiers" value={stats.files} />
                <Stat label="Collections automatiques" value={stats.collections} />
                <Stat label="Fichiers introuvables" value={stats.missing} />
              </SettingsSection>
            )}
            <MoveLibrary disabled={busy} />
          </>
        )}

        {part === 'download' && <SaverSection />}

        {part === 'recipes' && <RecipeFolder disabled={busy} />}

        {part === 'ai' && <AiSection />}

        {part === 'clean' && (
          <>
            <SettingsSection title="Doublons">
              <SettingRow label="Images en double" hint="Trouve les images identiques ou presque, et te laisse choisir lesquelles garder. Les autres partent dans la Corbeille Windows, jamais effacées pour de bon.">
                <button className="btn" onClick={() => setDupesOpen(true)}>Chercher les doublons</button>
              </SettingRow>
            </SettingsSection>
            <TrashSection onOpen={() => setTrashOpen(true)} />
          </>
        )}
      </div>
    </div>
  )
}