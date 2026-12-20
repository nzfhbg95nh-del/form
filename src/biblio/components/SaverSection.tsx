import { useEffect, useRef, useState } from 'react'
import { askConfirm } from '@/lib/confirm'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { Download, RotateCcw, Square } from 'lucide-react'
import { buildJobs, EMPTY_SAVER, instagramWait, loadSaverSettings, onlySite, saveSaverSettings, type SaverSettings } from '@/biblio/lib/saver.ts'
import { getSetting, setSetting } from '@/biblio/lib/library.ts'
import { DOWNLOAD_FREQUENCIES, type AutoFrequency } from '@/biblio/lib/autoUpdate.ts'
import { adoptCookies, ALERT_KEY, DOWNLOAD_FREQUENCY_KEY, DOWNLOAD_LAST_DAY_KEY, downloadFrequency, loginCheck, loginClose, loginImport, loginLabel, loginOpen, SITE_NAMES, type LoginStatus, type Site } from '@/biblio/lib/siteLogin.ts'
import { useAi } from '@/biblio/store/ai.ts'
import { useLibrary } from '@/biblio/store/library.ts'
import { useTriage } from '@/biblio/store/triage.ts'
import { SelectMenu, SettingRow, SettingsSection } from '@/components/SettingsUi'

const nf = new Intl.NumberFormat('fr-FR')
const input = 'lib-input rounded-lg px-3 py-1.5 text-sm outline-none disabled:opacity-50'
const MAX_LINES = 200

interface Line {
  text: string
  kind: string
}

/** Connexion au site dans une fenêtre de Form : Victor tape son mot de passe lui-même, Form garde la session et prépare le fichier de cookies. */
function LoginRow({ site, disabled, onFile }: { site: Site; disabled: boolean; onFile: (file: string) => void }) {
  const [status, setStatus] = useState<LoginStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const wasConnected = useRef(false)
  const onFileRef = useRef(onFile)
  useEffect(() => {
    onFileRef.current = onFile
  })
  useEffect(() => {
    let gone = false
    const tick = async () => {
      try {
        const st = await loginCheck(site)
        if (gone) return
        setStatus(st)
        if (st.connected && st.cookiesFile) {
          onFileRef.current(st.cookiesFile)
          // Connexion réussie dans la fenêtre : on la referme.
          if (!wasConnected.current) void loginClose(site).catch(() => undefined)
        }
        wasConnected.current = st.connected
      } catch (e) {
        if (!gone) setError(String(e))
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), 3000)
    return () => {
      gone = true
      window.clearInterval(timer)
    }
  }, [site])
  const name = SITE_NAMES[site]
  return (
    <SettingRow
      label="Connexion"
      hint={
        <>
          <span style={{ color: status?.connected ? '#2b8a3e' : undefined }}>{loginLabel(status)}</span>
          {error && <span className="mt-0.5 block" style={{ color: 'var(--red)' }}>{error}</span>}
        </>
      }
    >
      {!status?.connected && (
        <button
          className="btn"
          title="Si tu es déjà connecté dans l'autre version de Form (Form Travail ou la vraie Form), Form reprend cette connexion sans repasser par le site."
          onClick={() => {
            setError(null)
            void loginImport(site)
              .then(() => loginCheck(site))
              .then((st) => {
                setStatus(st)
                if (st.connected && st.cookiesFile) onFileRef.current(st.cookiesFile)
                else setError('La connexion reprise n\'est pas acceptée.')
              })
              .catch((e) => setError(String(e)))
          }}
          disabled={disabled}
        >
          Reprendre l'autre Form
        </button>
      )}
      <button className={'btn' + (status?.connected ? '' : ' btn-primary')} onClick={() => { setError(null); void loginOpen(site).catch((e) => setError(String(e))) }} disabled={disabled}>
        {status?.connected ? 'Me reconnecter' : `Me connecter à ${name}`}
      </button>
    </SettingRow>
  )
}

/** Le rythme du téléchargement automatique, et l'alerte « connexion à refaire » laissée par le dernier essai. */
function AutoDownloadOption() {
  const [frequency, setFrequency] = useState<AutoFrequency | null>(null)
  const [last, setLast] = useState('')
  const [alert, setAlertText] = useState('')
  useEffect(() => {
    void Promise.all([downloadFrequency(), getSetting(DOWNLOAD_LAST_DAY_KEY), getSetting(ALERT_KEY)]).then(([f, day, a]) => {
      setFrequency(f)
      setLast(day ?? '')
      setAlertText(a ?? '')
    })
  }, [])
  if (frequency === null) return null
  return (
    <>
      <SettingRow
        label="Téléchargement automatique de Pinterest"
        hint={
          (frequency === 'never' ? 'Rien ne se télécharge à l\'ouverture de Form : seulement quand tu cliques.' : 'À l\'ouverture de Form, seulement les nouveautés, au rythme choisi.')
          + ' Instagram n\'est jamais téléchargé tout seul.'
          + (frequency !== 'never' ? (last ? ` Dernier : ${last.split('-').reverse().join('/')}.` : ' Aucun pour le moment.') : '')
        }
      >
        <SelectMenu items={DOWNLOAD_FREQUENCIES} value={frequency} label="Fréquence du téléchargement automatique" onChange={(f) => { setFrequency(f); void setSetting(DOWNLOAD_FREQUENCY_KEY, f) }} />
      </SettingRow>
      {alert && <p className="pb-3 text-sm" style={{ color: '#d9730d' }}>{alert}</p>}
    </>
  )
}

/**
 * Télécharger mes enregistrements Instagram et mes épingles Pinterest (ce que faisait Form) : même méthode, mêmes dossiers, mêmes noms de fichiers,
 * mêmes pauses. Seules les nouveautés sont téléchargées ; la bibliothèque se met à jour toute seule ensuite.
 */
export function SaverSection() {
  const root = useLibrary((s) => s.root)
  const update = useLibrary((s) => s.update)
  const [s, setS] = useState<SaverSettings>(EMPTY_SAVER)
  const [loaded, setLoaded] = useState(false)
  const [running, setRunning] = useState(false)
  const [site, setSite] = useState<Site>('instagram')
  const [counts, setCounts] = useState({ new: 0, skipped: 0 })
  const [lines, setLines] = useState<Line[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [wait, setWait] = useState<string | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void loadSaverSettings().then(({ settings }) => {
      setS(settings)
      setLoaded(true)
    })
  }, [])

  // Instagram doit-il attendre ? Relu au début et à la fin de chaque téléchargement, puis chaque minute : le bouton se réactive sans rouvrir la page.
  useEffect(() => {
    const read = () => void instagramWait().then(setWait).catch(() => undefined)
    read()
    const timer = window.setInterval(read, 60_000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    const offs: (() => void)[] = []
    let gone = false
    const add = (p: Promise<() => void>) => void p.then((off) => (gone ? off() : offs.push(off)))
    add(listen<Line>('saver-line', (e) => setLines((l) => [...l, e.payload].slice(-MAX_LINES))))
    add(listen<{ new: number; skipped: number }>('saver-count', (e) => setCounts(e.payload)))
    add(listen<{ error: string | null; stopped: boolean; new: number; skipped: number; notice: string | null; failed: boolean }>('saver-done', (e) => {
      const d = e.payload
      setRunning(false)
      setCounts({ new: d.new, skipped: d.skipped })
      if (d.error) setError(d.error)
      const received = `${nf.format(d.new)} nouveau${d.new > 1 ? 'x' : ''} fichier${d.new > 1 ? 's' : ''} reçu${d.new > 1 ? 's' : ''}.`
      // Instagram n'a pas répondu normalement : on dit pourquoi, au lieu d'annoncer « Terminé ».
      const summary = d.stopped
        ? `Arrêté. ${received}`
        : d.failed
          ? (d.new > 0 ? received : '')
          : `Terminé : ${nf.format(d.new)} nouveau${d.new > 1 ? 'x' : ''}, ${nf.format(d.skipped)} déjà présent${d.skipped > 1 ? 's' : ''}.`
      setMessage([summary, d.notice].filter(Boolean).join(' ') || null)
      // De nouveaux fichiers sont arrivés : tout se fait tout seul ensuite (lecture du dossier, miniatures, vidéos, empreintes d'IA, couleurs, classement).
      // L'IA est branchée d'abord, pour qu'elle prenne le relais dès que les miniatures sont prêtes.
      if (d.new > 0 && !d.error) void useAi.getState().init(true).then(() => update())
    }))
    return () => {
      gone = true
      offs.forEach((off) => off())
    }
  }, [update])
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [lines])

  const change = (patch: Partial<SaverSettings>) => setS((prev) => ({ ...prev, ...patch }))

  const start = async (chosen: Site, full = false) => {
    if (full && !(await askConfirm('Tout retélécharger ?\n\nForm reparcourt toutes tes épingles Pinterest (pas Instagram, pour protéger ton compte). Les fichiers encore présents sont sautés ; ceux qui manquent (« Fichier introuvable ») sont téléchargés de nouveau, à leur place.\n\nÇa peut prendre plusieurs heures : Form fait des pauses pour ne pas te faire bloquer. Tu peux arrêter et reprendre plus tard.', { label: 'Tout retélécharger' }))) return
    setError(null)
    setMessage(null)
    setSite(chosen)
    const { jobs, problem } = buildJobs(onlySite(s, chosen))
    if (problem) return setError(problem)
    if (!root) return setError('Le dossier de la bibliothèque est inconnu : choisis-le plus haut dans cette page.')
    setLines([])
    setCounts({ new: 0, skipped: 0 })
    try {
      await saveSaverSettings(s)
      const started = await invoke<boolean>('saver_start', { outDir: root, jobs, full })
      setRunning(started)
      if (!started) setError('Un téléchargement est déjà en cours.')
    } catch (e) {
      setError(String(e))
    }
  }

  // Chaque site a son bouton ; pendant un téléchargement, celui du site choisi devient « Arrêter ».
  const downloadButton = (of: Site, label: string) => (running && site === of
    ? <button className="btn" onClick={() => void invoke('saver_stop')}><Square size={14} /> Arrêter</button>
    : <button className="btn" aria-label={label} onClick={() => void start(of)} disabled={running || (of === 'instagram' && wait !== null)}><Download size={15} /> Télécharger</button>)
  const result = (of: Site) => {
    if (site !== of) return null
    const text = running ? `Téléchargement en cours : ${nf.format(counts.new)} nouveaux, ${nf.format(counts.skipped)} déjà présents.` : message
    return (
      <>
        {text && <p className="pb-3 text-sm" role="status">{text}</p>}
        {error && <p className="pb-3 text-sm" role="alert" style={{ color: 'var(--red)' }}>{error}</p>}
      </>
    )
  }

  return (
    <div>
      <p className="settings-hint mb-10 max-w-[64ch] text-[13px] leading-relaxed">
        Les fichiers arrivent dans « instagram » et « pinterest » de ta bibliothèque ({root || 'dossier non choisi'}). Rien ne se télécharge sans que tu le demandes : clique sur le bouton du site que tu veux.
        Tu te connectes à chaque site <b>une seule fois</b>, dans une petite fenêtre de Form : tu tapes ton mot de passe toi-même sur le site, Form ne le voit jamais.
      </p>

      {loaded && (
        <>
          <SettingsSection title="Instagram">
            <SettingRow label="Mes enregistrés" hint={wait ?? "Pour protéger ton compte : 60 fichiers au plus à la fois, 1 h d'attente entre deux, 4 fois par 24 h. Form s'arrête si Instagram proteste."}>
              {downloadButton('instagram', 'Télécharger mes enregistrés Instagram')}
            </SettingRow>
            {result('instagram')}
            <SettingRow label="Pseudo">
              <input className={input + ' w-64'} value={s.igUser} onChange={(e) => change({ igUser: e.target.value })} placeholder="ton pseudo Instagram" disabled={running} aria-label="Pseudo Instagram" />
            </SettingRow>
            <LoginRow site="instagram" disabled={running} onFile={(f) => { if (s.igCookies !== f) { change({ igCookies: f }); void adoptCookies('instagram', f) } }} />
          </SettingsSection>

          <SettingsSection title="Pinterest">
            <SettingRow label="Mes épingles et mes tableaux" hint="Seulement ce qui n'est pas encore dans la bibliothèque.">
              {downloadButton('pinterest', 'Télécharger mes épingles Pinterest')}
            </SettingRow>
            {result('pinterest')}
            <SettingRow label="Lien du profil" hint="Ou le lien d'un seul tableau.">
              <input className={input + ' w-72'} value={s.pinUrl} onChange={(e) => change({ pinUrl: e.target.value })} placeholder="https://www.pinterest.com/monpseudo/" disabled={running} aria-label="Lien du profil Pinterest" />
            </SettingRow>
            <LoginRow site="pinterest" disabled={running} onFile={(f) => { if (s.pinCookies !== f) { change({ pinCookies: f }); void adoptCookies('pinterest', f) } }} />
            <SettingRow label="Tout retélécharger Pinterest" hint="Reparcourt tes épingles et retélécharge les fichiers qui manquent.">
              <button className="btn" onClick={() => void start('pinterest', true)} disabled={running}><RotateCcw size={15} /> Tout retélécharger</button>
            </SettingRow>
            <AutoDownloadOption />
          </SettingsSection>

          <SettingsSection title="Après un téléchargement">
            <p className="settings-hint pb-3 text-[13px] leading-relaxed">La bibliothèque se met à jour toute seule dès que les fichiers sont arrivés.</p>
            {!running && <TriageButton />}
            {lines.length > 0 && (
              <div ref={logRef} className="mt-2 max-h-56 overflow-auto rounded-lg p-3 font-mono text-xs" style={{ background: 'var(--bg-side)' }} aria-label="Journal du téléchargement">
                {lines.map((l, i) => (
                  <div key={i} className="whitespace-pre-wrap break-all" style={{ color: l.kind === 'log' ? '#d9730d' : l.kind === 'title' ? 'var(--fg)' : 'var(--fg-muted)', fontWeight: l.kind === 'title' ? 600 : 400 }}>{l.text}</div>
                ))}
              </div>
            )}
          </SettingsSection>
        </>
      )}
    </div>
  )
}

/** Après un téléchargement : ouvrir le tri rapide des nouveautés. */
function TriageButton() {
  const count = useTriage((st) => st.count)
  const lastResult = useLibrary((st) => st.lastResult)
  const phase = useLibrary((st) => st.phase)
  useEffect(() => {
    void useTriage.getState().refresh()
  }, [lastResult, phase])
  if (count === 0) return null
  return (
    <SettingRow label={`${nf.format(count)} nouvelle${count > 1 ? 's' : ''} image${count > 1 ? 's' : ''} à trier`} hint="Ranger rapidement ce qui vient d'arriver.">
      <button className="btn" onClick={() => useTriage.getState().show()}>Trier les nouveautés</button>
    </SettingRow>
  )
}
