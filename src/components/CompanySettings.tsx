import { useEffect, useRef, useState } from 'react'
import { centsToInput, parseEuros } from '@/lib/business'
import { readFileAsDataUrl } from '@/lib/content'
import {
  companyWarnings, defaultCompany, loadCompany, missingForIssuing, saveCompany, vatMention, type Company,
} from '@/lib/company'
import { DEFAULT_CGV, DEFAULT_CGV_DATE } from '@/lib/cgv'
import { REMINDER_FIELDS } from '@/lib/payments'
import { todayISO } from '@/lib/backup'
import { useApp } from '@/store/app'
import { askConfirm } from '@/lib/confirm'
import { Notice, SelectMenu, SettingRow, SettingsSection, Toggle, unsavedSettings } from '@/components/SettingsUi'


const field = 'lib-input w-full rounded-lg border px-3 py-1.5 text-sm outline-none disabled:opacity-50'
const primary = 'btn btn-primary whitespace-nowrap disabled:opacity-40'
const secondary = 'btn whitespace-nowrap disabled:opacity-40'

type Panel = 'identity' | 'billing' | 'taxes' | 'reminders' | 'cgv'

/** Champ de montant en euros, enregistré en centimes. */
function MoneyInput({ value, onChange }: { value: number; onChange: (cents: number) => void }) {
  const [text, setText] = useState(centsToInput(value))
  const ok = parseEuros(text) !== null
  return (
    <input
      className={field + ' text-right' + (ok ? '' : ' border-red-500')}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => { const c = parseEuros(text); if (c !== null) onChange(c); else setText(centsToInput(value)) }}
    />
  )
}

function useCompany() {
  const repo = useApp((s) => s.repo)
  const [company, setCompany] = useState<Company | null>(null)
  const [saved, setSaved] = useState<Company | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (repo) void loadCompany(repo).then((c) => { setCompany(c); setSaved(c) })
  }, [repo])

  const save = async (next: Company) => {
    if (!repo) return
    // Un texte de conditions de vente modifié à la main prend la date du jour (sauf si la date vient d'être rétablie avec le texte d'origine).
    if (saved && next.cgv !== saved.cgv && next.cgvDate === saved.cgvDate) next = { ...next, cgvDate: todayISO() }
    await saveCompany(repo, next)
    useApp.getState().setCompany(next)
    setCompany(next)
    setSaved(next)
    setMessage('Modifications enregistrées.')
    window.setTimeout(() => setMessage(null), 2500)
  }
  const dirty = company !== null && saved !== null && JSON.stringify(company) !== JSON.stringify(saved)
  // La fenêtre des Réglages demande confirmation avant de se fermer sur une saisie pas encore enregistrée.
  useEffect(() => {
    unsavedSettings.dirty = dirty
    return () => { unsavedSettings.dirty = false }
  }, [dirty])
  const reset = () => setCompany(saved)
  return { company, setCompany, save, reset, dirty, message }
}

/** Un champ à droite d'une ligne de réglage, d'une largeur fixe pour que les champs s'alignent. */
const Box = ({ w = 'w-72', children }: { w?: string; children: React.ReactNode }) => <div className={w}>{children}</div>

const PERIODS: { id: 'monthly' | 'quarterly'; label: string }[] = [
  { id: 'monthly', label: 'Chaque mois' },
  { id: 'quarterly', label: 'Chaque trimestre' },
]

/** Une partie de « Mon entreprise » (chaque partie est une entrée des Réglages). */
export function CompanySettings({ panel }: { panel: Panel }) {
  const { company, setCompany, save, reset, dirty, message } = useCompany()
  const logoInput = useRef<HTMLInputElement>(null)
  if (!company) return <div className="text-sm text-[var(--fg-muted)]">Chargement…</div>

  const set = <K extends keyof Company>(key: K, value: Company[K]) => setCompany({ ...company, [key]: value })
  const text = (key: 'legalName' | 'tradeName' | 'statusMention' | 'siret' | 'street' | 'postalCode' | 'city' | 'country' | 'phone' | 'email' | 'iban' | 'bic', label: string) => (
    <Box><input className={field} value={company[key]} onChange={(e) => set(key, e.target.value)} aria-label={label} /></Box>
  )
  const num = (key: 'paymentDays' | 'quoteValidityDays' | 'depositPercent' | 'recoveryFee' | 'reminderAfterDays', label: string) => (
    <Box w="w-28">
      <input
        className={field + ' text-right'}
        type="number"
        min={0}
        value={company[key]}
        onChange={(e) => set(key, Math.max(0, Number(e.target.value) || 0))}
        aria-label={label}
      />
    </Box>
  )
  const missing = missingForIssuing(company)
  const warnings = companyWarnings(company)
  const today = todayISO()

  return (
    <div>
      {(missing.length > 0 || warnings.length > 0) && (
        <div className="mb-10 space-y-2">
          {missing.length > 0 && (
            <Notice>
              <strong className="font-medium">Pour émettre une vraie facture, il manque : {missing.join(', ')}.</strong>
              <span className="block">En attendant, tu peux préparer des devis et des factures en brouillon.</span>
            </Notice>
          )}
          {warnings.map((w) => <Notice key={w} tone="info">{w}</Notice>)}
        </div>
      )}
      {missing.length === 0 && panel === 'identity' && <div className="mb-10"><Notice tone="ok">Les mentions obligatoires sont complètes.</Notice></div>}

      {panel === 'identity' && (
        <>
          <SettingsSection title="Nom et statut">
            <SettingRow label="Nom légal">{text('legalName', "Nom légal")}</SettingRow>
            <SettingRow label="Nom commercial" hint="En tête des devis et factures.">{text('tradeName', "Nom commercial")}</SettingRow>
            <SettingRow label="Mention de statut" hint="« Entrepreneur individuel » ou « EI » : obligatoire.">{text('statusMention', "Mention de statut")}</SettingRow>
            <SettingRow label="SIRET" hint="14 chiffres. Pas encore reçu ? Laisse vide : tu peux faire des devis, seule l'émission d'une vraie facture sera bloquée.">{text('siret', "SIRET")}</SettingRow>
          </SettingsSection>

          <SettingsSection title="Adresse" description="L'adresse de domiciliation, écrite sur tous tes documents.">
            <SettingRow label="Rue et numéro">{text('street', "Rue et numéro")}</SettingRow>
            <SettingRow label="Code postal">{text('postalCode', "Code postal")}</SettingRow>
            <SettingRow label="Ville">{text('city', "Ville")}</SettingRow>
            <SettingRow label="Pays">{text('country', "Pays")}</SettingRow>
          </SettingsSection>

          <SettingsSection title="Contact">
            <SettingRow label="Téléphone">{text('phone', "Téléphone")}</SettingRow>
            <SettingRow label="E-mail">{text('email', "E-mail")}</SettingRow>
          </SettingsSection>

          <SettingsSection title="Logo">
            <SettingRow label={company.logo ? 'Ton logo' : 'Aucun logo'} hint="En haut à gauche des devis et factures.">
              {company.logo && <img src={company.logo} alt="Logo" className="h-10 max-w-[120px] rounded-md object-contain" />}
              <button className={secondary} onClick={() => logoInput.current?.click()}>{company.logo ? 'Changer…' : 'Choisir une image…'}</button>
              {company.logo && <button className={secondary} onClick={() => set('logo', null)}>Retirer</button>}
              <input
                ref={logoInput}
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) set('logo', await readFileAsDataUrl(f))
                  e.target.value = ''
                }}
              />
            </SettingRow>
          </SettingsSection>
        </>
      )}

      {panel === 'billing' && (
        <>
          <SettingsSection title="Paiement">
            <SettingRow label="IBAN">{text('iban', "IBAN")}</SettingRow>
            <SettingRow label="BIC" hint="Facultatif.">{text('bic', "BIC")}</SettingRow>
          </SettingsSection>

          <SettingsSection title="Conditions par défaut" description="Reprises sur chaque nouveau devis ou facture ; tu peux les changer document par document.">
            <SettingRow label="Délai de paiement" hint="En jours après la date de la facture.">{num('paymentDays', "Délai de paiement")}</SettingRow>
            <SettingRow label="Validité d'un devis" hint="En jours.">{num('quoteValidityDays', "Validité d'un devis")}</SettingRow>
            <SettingRow label="Acompte" hint="En pourcentage du devis.">{num('depositPercent', "Acompte")}</SettingRow>
            <SettingRow label="Pénalités de retard" hint="Taux obligatoire sur les factures.">
              <Box><input className={field} value={company.latePenalty} onChange={(e) => set('latePenalty', e.target.value)} aria-label="Pénalités de retard" /></Box>
            </SettingRow>
            <SettingRow label="Indemnité forfaitaire de recouvrement" hint="En euros. 40 € pour les clients professionnels.">{num('recoveryFee', "Indemnité forfaitaire de recouvrement")}</SettingRow>
            <SettingRow label="Mention d'escompte">
              <Box><input className={field} value={company.discountMention} onChange={(e) => set('discountMention', e.target.value)} aria-label="Mention d'escompte" /></Box>
            </SettingRow>
          </SettingsSection>

          <SettingsSection title="TVA">
            <SettingRow label="Mention appliquée aujourd'hui" hint="Elle change toute seule le 1er janvier 2027 (art. 293 B du CGI → art. L. 233-1 du CIBS).">
              <span className="max-w-72 text-right text-sm">{vatMention(company, today)}</span>
            </SettingRow>
            <SettingRow label="Mention personnalisée" hint="Laisse vide pour garder la mention automatique.">
              <Box><input className={field} value={company.vatMentionOverride} onChange={(e) => set('vatMentionOverride', e.target.value)} aria-label="Mention de TVA personnalisée" /></Box>
            </SettingRow>
          </SettingsSection>

          <SettingsSection title="Clients hors de France (Belgique…)">
            {!company.foreignClientMentionConfirmed && <div className="mb-2"><Notice>La mention à écrire sur les factures de clients belges est à faire valider par un comptable.</Notice></div>}
            <SettingRow stack label="Mention spécifique" hint="Écrite sur les factures des clients hors de France.">
              <textarea className={field + ' h-20'} value={company.foreignClientMention} onChange={(e) => set('foreignClientMention', e.target.value)} aria-label="Mention spécifique" />
            </SettingRow>
            <SettingRow label="Confirmée par un comptable" hint="L'avertissement disparaît une fois la mention confirmée.">
              <Toggle label="Mention confirmée par un comptable" checked={company.foreignClientMentionConfirmed} onChange={(v) => set('foreignClientMentionConfirmed', v)} />
            </SettingRow>
          </SettingsSection>
        </>
      )}

      {panel === 'taxes' && (
        <>
          <SettingsSection title="Plafonds et seuils" description="Ils déclenchent les alertes de la Vue d'ensemble.">
            {!company.thresholdsConfirmed && (
              <div className="mb-2">
                <Notice>
                  Valeurs de départ pour une activité de <strong className="font-medium">prestations de services</strong>. Elles changent selon les lois de finances :
                  vérifie-les sur service-public.fr ou avec un comptable, corrige-les si besoin, puis confirme ci-dessous.
                </Notice>
              </div>
            )}
            <SettingRow label="Plafond de CA micro-entreprise" hint="En euros.">
              <Box w="w-36"><MoneyInput value={company.microCeilingCents} onChange={(v) => set('microCeilingCents', v)} /></Box>
            </SettingRow>
            <SettingRow label="Seuil de franchise de TVA" hint="En euros.">
              <Box w="w-36"><MoneyInput value={company.vatBaseCents} onChange={(v) => set('vatBaseCents', v)} /></Box>
            </SettingRow>
            <SettingRow label="Seuil de TVA majoré" hint="En euros.">
              <Box w="w-36"><MoneyInput value={company.vatMajoredCents} onChange={(v) => set('vatMajoredCents', v)} /></Box>
            </SettingRow>
            <SettingRow label="J'ai vérifié ces montants">
              <Toggle label="J'ai vérifié ces montants" checked={company.thresholdsConfirmed} onChange={(v) => set('thresholdsConfirmed', v)} />
            </SettingRow>
          </SettingsSection>

          <SettingsSection title="Cotisations" description="Une estimation pour savoir combien mettre de côté. La déclaration se fait sur le site de l'URSSAF.">
            {!company.ratesConfirmed && (
              <div className="mb-2">
                <Notice>
                  Le taux de départ est <strong className="font-medium">indicatif</strong> (activité libérale de prestations de services). Il change selon ton activité et chaque année :
                  vérifie-le sur autoentrepreneur.urssaf.fr, corrige-le, puis confirme ci-dessous.
                </Notice>
              </div>
            )}
            <SettingRow label="Taux total de cotisations" hint="En pourcentage du chiffre d'affaires.">
              <Box w="w-28"><input className={field + ' text-right'} type="number" step="0.1" min="0" max="100" value={company.contributionRatePercent} onChange={(e) => set('contributionRatePercent', Number(e.target.value))} aria-label="Taux total de cotisations" /></Box>
            </SettingRow>
            <SettingRow label="Je déclare">
              <SelectMenu items={PERIODS} value={company.contributionPeriod} label="Je déclare" onChange={(v) => set('contributionPeriod', v)} />
            </SettingRow>
            <SettingRow label="Versement libératoire de l'impôt" hint="Si tu l'as choisi, l'impôt sur le revenu est payé en même temps que les cotisations.">
              <Toggle label="Versement libératoire de l'impôt" checked={company.liberatoryTax} onChange={(v) => set('liberatoryTax', v)} />
            </SettingRow>
            {company.liberatoryTax && (
              <SettingRow label="Taux du versement libératoire" hint="En pourcentage.">
                <Box w="w-28"><input className={field + ' text-right'} type="number" step="0.1" min="0" max="100" value={company.liberatoryRatePercent} onChange={(e) => set('liberatoryRatePercent', Number(e.target.value))} aria-label="Taux du versement libératoire" /></Box>
              </SettingRow>
            )}
            <SettingRow label="J'ai vérifié ces taux">
              <Toggle label="J'ai vérifié ces taux" checked={company.ratesConfirmed} onChange={(v) => set('ratesConfirmed', v)} />
            </SettingRow>
          </SettingsSection>
        </>
      )}

      {panel === 'reminders' && (
        <SettingsSection title="Relances de paiement" description="Form te propose de relancer une facture impayée quelques jours après son échéance. Il prépare le message : c'est toi qui l'envoies.">
          <SettingRow label="Proposer une relance après" hint="En jours de retard.">{num('reminderAfterDays', "Proposer une relance après")}</SettingRow>
          <SettingRow stack label="Objet du message">
            <input className={field} value={company.reminderSubject} onChange={(e) => set('reminderSubject', e.target.value)} aria-label="Objet du message" />
          </SettingRow>
          <SettingRow stack label="Texte du message" hint={`Mots remplacés automatiquement : ${REMINDER_FIELDS.join(' ')}`}>
            <textarea className={field + ' h-48'} value={company.reminderBody} onChange={(e) => set('reminderBody', e.target.value)} aria-label="Texte du message" />
          </SettingRow>
        </SettingsSection>
      )}

      {panel === 'cgv' && (
        <SettingsSection title="Texte des conditions" description={`Joint en dernière page de chaque devis. Dernière mise à jour : ${company.cgvDate.split('-').reverse().join('/')}. Chaque article commence par « ARTICLE n - TITRE », les points par « * » et les sous-points par « - ».`}>
          <textarea className={field + ' h-[50vh] font-mono text-xs leading-relaxed'} value={company.cgv} onChange={(e) => set('cgv', e.target.value)} aria-label="Conditions générales de vente" />
          <SettingRow label="Texte d'origine" hint="La version du 20/11/2025. Tes modifications seront perdues.">
            <button
              className={secondary}
              onClick={async () => {
                if (await askConfirm("Remettre le texte d'origine (version du 20/11/2025) ? Tes modifications seront perdues.")) {
                  setCompany({ ...defaultCompany(), ...company, cgv: DEFAULT_CGV, cgvDate: DEFAULT_CGV_DATE })
                }
              }}
            >
              Rétablir
            </button>
          </SettingRow>
        </SettingsSection>
      )}

      {(dirty || message) && (
        <div className="sticky bottom-0 -mx-14 mt-8 flex items-center gap-3 border-t border-[var(--border)] bg-[var(--bg)] px-14 py-3">
          {dirty && <span className="mr-auto text-sm text-[var(--fg-muted)]">Modifications non enregistrées</span>}
          {message && !dirty && <span className="mr-auto text-sm text-green-600" role="status">{message}</span>}
          {dirty && <button className={secondary} onClick={reset}>Annuler</button>}
          {dirty && <button className={primary} onClick={() => void save(company)}>Enregistrer</button>}
        </div>
      )}
    </div>
  )
}
