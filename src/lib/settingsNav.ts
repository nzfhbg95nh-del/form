import type { SettingsPageId } from '@/store/app'

/** Une entrée de la colonne de gauche des Réglages : son nom, et le titre + la phrase affichés en haut de la page. */
export interface SettingsNavItem {
  id: SettingsPageId
  label: string
  title: string
  subtitle: string
}

/** Les groupes de la colonne de gauche, dans l'ordre, chacun sous un petit titre. */
export const SETTINGS_GROUPS: { title: string; items: SettingsNavItem[] }[] = [
  {
    title: 'Form',
    items: [
      { id: 'preferences', label: 'Préférences', title: 'Préférences', subtitle: "Le thème, la couleur, la taille du texte et les moodboards. Les changements s'appliquent tout de suite." },
      { id: 'backup', label: 'Sauvegarde', title: 'Sauvegarde', subtitle: 'Tes recettes, pages, devis, factures et réglages, copiés pour ne jamais les perdre.' },
      { id: 'computer', label: 'Cet ordinateur', title: 'Cet ordinateur', subtitle: 'Ce qui marche et ce qui manque sur ce PC (dossiers, disque, vidéos, programmes), avec quoi faire.' },
    ],
  },
  {
    title: 'Mon entreprise',
    items: [
      { id: 'identity', label: 'Identité', title: 'Identité', subtitle: 'Ton nom, ton SIRET, ton adresse et ton logo, repris sur tous tes devis et factures.' },
      { id: 'services', label: 'Mes tarifs', title: 'Mes tarifs', subtitle: 'Tes prestations habituelles et leur prix. Dans un devis ou une facture, « + Depuis mes tarifs… » les ajoute en une ligne.' },
      { id: 'billing', label: 'Factures et TVA', title: 'Factures et TVA', subtitle: 'Le paiement, les conditions par défaut et les mentions de TVA de tes factures.' },
      { id: 'taxes', label: 'Plafonds', title: 'Plafonds et cotisations', subtitle: "Les seuils qui déclenchent les alertes de la Vue d'ensemble, et le taux pour savoir combien mettre de côté." },
      { id: 'reminders', label: 'Relances', title: 'Relances', subtitle: "Quand proposer une relance pour une facture en retard, et le message préparé. Rien ne part sans ton accord." },
      { id: 'cgv', label: 'Conditions de vente', title: 'Conditions de vente', subtitle: 'Le texte de tes conditions générales de vente, joint à tes devis.' },
    ],
  },
  {
    title: 'Bibliothèque',
    items: [
      { id: 'library-folder', label: 'Dossier', title: 'Dossier de la bibliothèque', subtitle: 'Tes images, tes vidéos et tes recettes, rangées dans un seul dossier que tu peux déplacer où tu veux.' },
      { id: 'library-download', label: 'Téléchargement', title: 'Téléchargement', subtitle: 'Récupérer tes enregistrements Instagram et Pinterest dans la bibliothèque.' },
      { id: 'library-ai', label: 'IA', title: 'IA locale', subtitle: "Le classement automatique de tes images, calculé sur ton PC : rien ne quitte l'ordinateur." },
      { id: 'library-clean', label: 'Nettoyage', title: 'Nettoyage', subtitle: 'Les doublons et la corbeille de la bibliothèque.' },
    ],
  },
  {
    title: 'Cuisine',
    items: [
      { id: 'recipes', label: 'Recettes', title: 'Recettes', subtitle: 'Tes recettes rangées dans le dossier « recette » de la bibliothèque.' },
    ],
  },
  {
    title: 'Importer',
    items: [
      { id: 'notion', label: 'Notion', title: 'Importer depuis Notion', subtitle: "Récupère tes pages et tes bases Notion. L'import ajoute des pages : il ne modifie ni ne supprime rien." },
    ],
  },
]

export const SETTINGS_ITEMS: SettingsNavItem[] = SETTINGS_GROUPS.flatMap((g) => g.items)

export const settingsItem = (id: SettingsPageId): SettingsNavItem => SETTINGS_ITEMS.find((it) => it.id === id) ?? SETTINGS_ITEMS[0]

/**
 * Un réglage que la recherche peut trouver. `anchor` : le début du titre (ou du libellé) à faire défiler et clignoter une fois la page ouverte ;
 * `words` : d'autres mots qui doivent le trouver.
 */
export interface SettingsEntry {
  page: SettingsPageId
  label: string
  anchor?: string
  words?: string
}

export const SETTINGS_INDEX: SettingsEntry[] = [
  { page: 'preferences', label: 'Thème', words: 'clair sombre auto mode nuit couleurs' },
  { page: 'preferences', label: "Couleur d'accent", words: 'bleu boutons' },
  { page: 'preferences', label: 'Taille du texte', words: 'police agrandir zoom lisible' },
  { page: 'preferences', label: 'Réduire les animations', words: 'mouvements' },
  { page: 'preferences', label: 'Fond de la toile', words: 'moodboards points quadrillage uni' },
  { page: 'preferences', label: 'Couleur du fond', words: 'moodboards toile' },
  { page: 'preferences', label: 'Aimantation', words: 'moodboards aimant aligner force' },
  { page: 'preferences', label: "À l'ouverture d'un moodboard", words: 'moodboards' },
  { page: 'backup', label: 'Sauvegarder maintenant', anchor: 'Dernière sauvegarde', words: 'copie' },
  { page: 'backup', label: 'Restaurer une sauvegarde', words: 'revenir récupérer' },
  { page: 'backup', label: 'Enregistrer une copie ailleurs', words: 'exporter tout usb onedrive google drive' },
  { page: 'backup', label: 'Dossier des sauvegardes', words: 'ouvrir' },
  { page: 'computer', label: 'Vérification', words: 'ordinateur pc disque programmes vidéos ffmpeg dossiers installer' },
  { page: 'services', label: 'Mes tarifs', anchor: 'Mes tarifs', words: 'tarif prix prestations catalogue services forfait journée' },
  { page: 'identity', label: 'Nom légal', words: 'raison sociale' },
  { page: 'identity', label: 'Nom commercial' },
  { page: 'identity', label: 'Mention de statut', words: 'ei entrepreneur individuel' },
  { page: 'identity', label: 'SIRET', words: 'siren' },
  { page: 'identity', label: 'Adresse', words: 'rue code postal ville pays domiciliation' },
  { page: 'identity', label: 'Téléphone' },
  { page: 'identity', label: 'E-mail', words: 'mail courriel' },
  { page: 'identity', label: 'Logo', words: 'image en-tête' },
  { page: 'billing', label: 'Conditions par défaut', words: 'devis facture' },
  { page: 'billing', label: 'IBAN', words: 'bic banque virement rib' },
  { page: 'billing', label: 'Délai de paiement', words: 'échéance jours' },
  { page: 'billing', label: "Validité d'un devis" },
  { page: 'billing', label: 'Acompte', words: 'pourcentage' },
  { page: 'billing', label: 'Pénalités de retard', words: 'taux' },
  { page: 'billing', label: 'Indemnité forfaitaire de recouvrement', words: '40 €' },
  { page: 'billing', label: "Mention d'escompte" },
  { page: 'billing', label: 'Mention de TVA', anchor: "Mention appliquée aujourd'hui", words: '293 b cgi cibs franchise' },
  { page: 'billing', label: 'Clients hors de France', words: 'belgique tva intracommunautaire étranger' },
  { page: 'taxes', label: 'Plafond de CA micro-entreprise', words: 'chiffre d affaires seuil' },
  { page: 'taxes', label: 'Seuil de franchise de TVA' },
  { page: 'taxes', label: 'Cotisations', words: 'urssaf taux versement libératoire impôt' },
  { page: 'reminders', label: 'Relances de paiement', words: 'retard email message modèle' },
  { page: 'cgv', label: 'Conditions générales de vente', anchor: 'Texte des conditions', words: 'cgv' },
  { page: 'library-folder', label: 'Dossier « Bibliotheque »', words: 'chemin choisir ouvrir emplacement' },
  { page: 'library-folder', label: "Ce qu'il contient", words: 'instagram pinterest cache sous-dossiers' },
  { page: 'library-folder', label: 'Mettre à jour la bibliothèque', words: 'miniatures nouveaux fichiers' },
  { page: 'library-folder', label: 'Mise à jour automatique', words: 'fréquence démarrage' },
  { page: 'library-folder', label: 'En chiffres', words: 'statistiques nombre' },
  { page: 'library-folder', label: 'Déplacer la bibliothèque', words: 'disque copier' },
  { page: 'library-download', label: 'Instagram', words: 'enregistrés pseudo connexion saver' },
  { page: 'library-download', label: 'Pinterest', words: 'épingles tableaux profil connexion' },
  { page: 'library-download', label: 'Télécharger les nouveautés', words: 'retélécharger' },
  { page: 'library-download', label: 'Téléchargement automatique de Pinterest', words: 'fréquence semaine' },
  { page: 'library-ai', label: 'Confiance minimale', words: 'ia intelligence artificielle seuil classement type' },
  { page: 'library-ai', label: 'Refaire le classement', words: 'ia type' },
  { page: 'library-ai', label: 'Trier les « Autres »', words: 'ia autres' },
  { page: 'library-clean', label: 'Doublons', words: 'double' },
  { page: 'library-clean', label: 'Corbeille', words: 'supprimer' },
  { page: 'recipes', label: 'Enregistrer mes recettes dans le dossier', words: 'cuisine photos' },
  { page: 'recipes', label: 'Reprendre les recettes du dossier', words: 'cuisine importer autre ordinateur' },
  { page: 'notion', label: 'Importer depuis Notion', anchor: '1.', words: 'export zip markdown csv' },
]

/** Sans accents ni majuscules, pour comparer. */
export const foldText = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Les réglages qui correspondent à la recherche (tous les mots doivent se trouver dans le nom, la page ou les mots en plus). */
export function searchSettings(query: string): SettingsEntry[] {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const pages: SettingsEntry[] = SETTINGS_ITEMS.map((it) => ({ page: it.id, label: it.title }))
  const all = [...pages, ...SETTINGS_INDEX]
  return all.filter((e) => {
    const hay = foldText(`${e.label} ${settingsItem(e.page).label} ${settingsItem(e.page).title} ${e.words ?? ''}`)
    return words.every((w) => hay.includes(w))
  }).filter((e, i, arr) => arr.findIndex((o) => o.page === e.page && o.label === e.label) === i)
}
