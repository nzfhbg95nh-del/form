import { useState } from 'react'
import { SelectMenu, SettingRow, SettingsSection, Toggle } from '@/components/SettingsUi'
import {
  ACCENTS, BOARD_BACKGROUNDS, loadAccent, loadBoardPrefs, loadMotion, loadTextScale, nearestTextSize, saveBoardPrefs, setAccent, setMotion, setTextScale, TEXT_SIZES,
  type BoardOpen, type BoardPattern, type SnapStrength,
} from '@/lib/uiPrefs'
import { useApp, type ThemeMode } from '@/store/app'

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Clair' },
  { id: 'dark', label: 'Sombre' },
  { id: 'auto', label: 'Auto' },
]

const SIZE_ITEMS = TEXT_SIZES.map((s) => ({ id: String(s.scale), label: s.label }))

const PATTERNS: { id: BoardPattern; label: string }[] = [
  { id: 'dots', label: 'Petits points' },
  { id: 'grid', label: 'Quadrillage' },
  { id: 'none', label: 'Uni' },
]
const STRENGTHS: { id: SnapStrength; label: string }[] = [
  { id: 'soft', label: 'Douce' },
  { id: 'normal', label: 'Normale' },
  { id: 'strong', label: 'Forte' },
]
const OPENINGS: { id: BoardOpen; label: string }[] = [
  { id: 'last', label: "Là où j'étais" },
  { id: 'fit', label: 'Tout afficher' },
]

/** Une rangée de petites pastilles rondes de couleur : celle qui est choisie est entourée. */
function Swatches({ items, value, onChange, label }: { items: { id: string; label: string; background: string }[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap justify-end gap-2">
      {items.map((it) => {
        const active = it.id === value
        return (
          <button
            key={it.id}
            role="radio"
            aria-checked={active}
            title={it.label}
            aria-label={it.label}
            onClick={() => onChange(it.id)}
            className="h-[22px] w-[22px] rounded-full border transition-transform hover:scale-110"
            style={{ background: it.background, borderColor: 'var(--border)', outline: active ? '2px solid var(--accent)' : 'none', outlineOffset: 2 }}
          />
        )
      })}
    </div>
  )
}

/** Préférences : l'apparence de Form et les réglages des moodboards. Tout s'applique tout de suite. */
export function InterfaceSettings() {
  const theme = useApp((s) => s.theme)
  const themeMode = useApp((s) => s.themeMode)
  const setThemeMode = useApp((s) => s.setThemeMode)
  const [accent, setAccentState] = useState(loadAccent)
  const [scale, setScale] = useState(() => nearestTextSize(loadTextScale()))
  const [motion, setMotionState] = useState(loadMotion)
  const [board, setBoard] = useState(loadBoardPrefs)
  const updateBoard = (patch: Partial<typeof board>) => setBoard(saveBoardPrefs(patch))

  return (
    <div>
      <SettingsSection title="Apparence">
        <SettingRow label="Thème" hint="« Auto » suit le mode de Windows et change tout seul, par exemple le soir.">
          <SelectMenu items={THEMES} value={themeMode} label="Thème" onChange={setThemeMode} />
        </SettingRow>
        <SettingRow label="Couleur d'accent" hint="Les boutons principaux, les choix actifs et les barres.">
          <Swatches
            label="Couleur d'accent"
            value={accent}
            onChange={(id) => { setAccentState(id); setAccent(id) }}
            items={ACCENTS.map((a) => ({ id: a.id, label: a.label, background: theme === 'dark' ? a.dark : a.light }))}
          />
        </SettingRow>
        <SettingRow label="Taille du texte" hint="Tout ce qui est écrit dans Form : menus, pages, réglages.">
          <SelectMenu items={SIZE_ITEMS} value={String(scale)} label="Taille du texte" onChange={(id) => { setScale(Number(id)); setTextScale(Number(id)) }} />
        </SettingRow>
        <SettingRow label="Réduire les animations" hint="Pour une interface plus posée, ou si les mouvements te fatiguent. Les indicateurs de chargement continuent de tourner.">
          <Toggle label="Réduire les animations" checked={motion === 'none'} onChange={(on) => { const id = on ? 'none' : 'normal'; setMotionState(id); setMotion(id) }} />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Moodboards" description="Pour les nouveaux moodboards et ceux dont tu n'as jamais changé le fond. Appliqué à la prochaine ouverture d'un moodboard.">
        <SettingRow label="Fond de la toile">
          <SelectMenu items={PATTERNS} value={board.pattern} label="Fond de la toile" onChange={(pattern) => updateBoard({ pattern })} />
        </SettingRow>
        <SettingRow label="Couleur du fond">
          <Swatches
            label="Couleur du fond"
            value={board.bg}
            onChange={(bg) => updateBoard({ bg })}
            items={BOARD_BACKGROUNDS.map((b) => ({ id: b.id, label: b.label, background: b.id === 'theme' ? 'linear-gradient(135deg, #ffffff 50%, #1f1f1f 50%)' : b.id }))}
          />
        </SettingRow>
        <SettingRow label="Aimantation" hint="Les éléments s'alignent sur les autres (bords et centres) quand tu les déplaces. Ctrl pendant le déplacement la coupe un instant.">
          <Toggle label="Aimantation" checked={board.snap} onChange={(snap) => updateBoard({ snap })} />
        </SettingRow>
        {board.snap && (
          <SettingRow label="Force de l'aimant">
            <SelectMenu items={STRENGTHS} value={board.snapStrength} label="Force de l'aimant" onChange={(snapStrength) => updateBoard({ snapStrength })} />
          </SettingRow>
        )}
        <SettingRow label="À l'ouverture d'un moodboard">
          <SelectMenu items={OPENINGS} value={board.open} label="À l'ouverture d'un moodboard" onChange={(open) => updateBoard({ open })} />
        </SettingRow>
      </SettingsSection>
    </div>
  )
}
