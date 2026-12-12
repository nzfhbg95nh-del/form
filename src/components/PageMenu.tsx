import { Copy, ExternalLink, FileDown, ImageDown, X, FolderInput, PanelRight, PenLine, Pin, PinOff, Star, Trash2 } from 'lucide-react'
import { exportBoard, exportBoardImages } from '@/lib/boardTransfer'
import { useApp } from '@/store/app'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Menu « ⋯ » d'une page (clic sur ⋯ ou clic droit dans la barre latérale). */
export function PageMenu({ id, x, y, onClose, closeTab }: { id: string; x: number; y: number; onClose: () => void; closeTab?: () => void }) {
  const { objects, update, select, openPeek, setRenaming, setMoving, duplicate, trash, pinned, togglePin } = useApp()
  const page = objects.find((o) => o.id === id)
  if (!page) return null
  const board = page.type === 'moodboard'

  const item = (icon: React.ReactNode, label: string, action: () => void, hint?: string, danger = false) => (
    <button
      onClick={() => { onClose(); action() }}
      className={'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-[var(--bg-hover)] ' + (danger ? 'text-danger' : '')}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {hint && <span className="text-xs text-[var(--fg-muted)]">{hint}</span>}
    </button>
  )

  return (
    <>
      <div className="fixed inset-0 z-40" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose() }} />
      <div
        className="fixed z-50 w-64 rounded-md border border-[var(--border)] bg-[var(--bg)] p-1 shadow-xl"
        style={{ left: Math.min(x, window.innerWidth - 270), top: Math.min(y, window.innerHeight - 340) }}
      >
        {item(<Star size={14} />, page.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris', () => void update(id, { is_favorite: page.is_favorite ? 0 : 1 }))}
        {!board && item(pinned.includes(id) ? <PinOff size={14} /> : <Pin size={14} />, pinned.includes(id) ? 'Désépingler' : 'Épingler en haut', () => togglePin(id))}
        <div className="my-1 border-t border-[var(--border)]" />
        {item(<PenLine size={14} />, 'Renommer', () => setRenaming(id), 'Ctrl+Maj+R')}
        {item(<Copy size={14} />, 'Dupliquer', () => void duplicate(id), 'Ctrl+D')}
        {!board && item(<FolderInput size={14} />, 'Déplacer vers…', () => setMoving(id))}
        {board && item(<FileDown size={14} />, 'Exporter en fichier…', () => void exportBoard(id))}
        {board && item(<ImageDown size={14} />, 'Exporter les images en dossier…', () => void exportBoardImages(id))}
        {item(<Trash2 size={14} />, 'Déplacer dans la corbeille', () => void trash(id), undefined, true)}
        <div className="my-1 border-t border-[var(--border)]" />
        {item(<ExternalLink size={14} />, 'Nouvel onglet', () => select(id, { newTab: true }))}
        {item(<PanelRight size={14} />, 'Ouvrir en aperçu latéral', () => openPeek(id), 'Alt+clic')}
        {closeTab && item(<X size={14} />, "Fermer l'onglet", closeTab, 'Ctrl+W')}
        <div className="my-1 border-t border-[var(--border)]" />
        <div className="px-2 py-1 text-xs text-[var(--fg-muted)]">Dernière modification : {formatDate(page.updated_at)}</div>
      </div>
    </>
  )
}
