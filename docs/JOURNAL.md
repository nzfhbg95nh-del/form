# Journal de Form

## 2026-10-03 — Phase 0 (Fondations), première version

**Fait**
- Dépôt GitHub privé relié, projet nommé « Form ».
- Squelette Tauri 2 + React + TypeScript + Tailwind 4 (composants dans le style shadcn/ui, écrits à la main).
- Base SQLite locale (`form.db`) avec migrations versionnées (`src-tauri/migrations/`) : tables `objects` et `settings`.
- Barre latérale (pages, favoris, corbeille, réglages), thème clair / sombre, création de pages, enregistrement automatique.
- Sauvegarde quotidienne automatique vers un dossier choisi + « Sauvegarder maintenant » + « Exporter tout » (copie de la base).
- GitHub Actions : une étiquette `v*` fabrique le .msi et le publie dans Releases.
- Tests automatiques sur la logique de sauvegarde.

**À savoir**
- Le contenu d'une page est pour l'instant un simple champ texte (`content = {"text": ...}`). Il sera remplacé par BlockNote en phase 1 (migration prévue).
- La partie Windows (Rust) n'a pas pu être compilée sur le PC de Victor (Rust non installé, volontairement) : le premier vrai test est le .msi fabriqué par GitHub.

**Reste pour finir la phase 0**
- Victor installe le .msi, crée une page, redémarre l'app et vérifie qu'elle est toujours là.
- Victor choisit un dossier de sauvegarde et teste « Sauvegarder maintenant ».

## 2026-10-03 — Phase 0 validée
- Victor a installé le .msi v0.1.0 : pages, redémarrage, sauvegarde, thème, corbeille et favoris fonctionnent.
- Prochaine étape : phase 1 (le Notion), en attente du plan validé.

## 2026-10-03 — Phase 1, étape 1 : éditeur de blocs (v0.2.0)
- BlockNote en français : menu /, titres, listes, cases à cocher, citations, séparateurs, code, toggles, images (enregistrées dans la base), callouts, colonnes.
- Anciennes pages (champ texte de la phase 0) converties automatiquement.
- Colonnes : paquet @blocknote/xl-multi-column sous licence GPL-3 (usage perso, non distribué : OK).
- Reste : étapes 2 à 6 de la phase 1.

## 2026-10-03 — Phase 1, étape 2 : pages imbriquées (v0.3.0)
- Sous-pages (bouton + au survol d'une page), flèche pour déplier / replier (état mémorisé).
- Glisser-déposer dans la barre latérale : bord haut = avant, bord bas = après, milieu = dedans. Impossible de déplacer une page dans elle-même.
- Icône (emoji) et couverture (dégradés, couleurs ou image importée) ; chemin de la page (fil d'Ariane).
- Corbeille : une page emporte ses sous-pages et les ramène à la restauration.
- Fenêtre : dragDropEnabled=false pour que le glisser-déposer HTML fonctionne dans Windows.
- Incident : un BOM ajouté par un script avait cassé la fabrication de v0.2.0 (corrigé en v0.2.1).

## 2026-10-04 — Phase 1, étape 3a : bases de données, vue tableau (v0.4.0)
- « Nouvelle base de données » : propriétés typées (texte, nombre, date, choix unique, choix multiple, case à cocher, lien). Relation et fichier : étape 3b.
- Vue tableau éditable, nouvelle ligne, ouverture d'une ligne comme page (propriétés + blocs), corbeille des lignes.
- Filtres (cumulés) et tris par propriété, enregistrés dans la base. Logique testée (src/lib/database.test.ts).
- Choix technique : le schéma et les vues sont dans `objects.properties` de la base (pas de tables `databases`/`views` séparées) ; plus simple, pas de migration. Tableau maison, sans TanStack Table.
- Reste (3b) : vues liste / kanban / calendrier / galerie, groupements, relations, fichiers.

## 2026-10-04 — Phase 1, étape 3b : vues, groupements, relations, fichiers (v0.5.0)
- Plusieurs vues par base (onglets) : tableau, liste, kanban (glisser les cartes entre colonnes), calendrier (mois, + sur un jour), galerie. Chaque vue garde ses filtres, tris et réglages.
- Regroupement (tableau, liste) par choix unique / multiple / case à cocher.
- Propriété « Relation » (lien vers les lignes d'une autre base, y compris la même) et « Fichiers » (enregistrés dans la base, 10 Mo max chacun).
- Tests : groupements et grille du calendrier.
- Reste de la phase 1 : étape 4 (tâches + rappels + modèles de pages), 5 (Ctrl+K, capture rapide), 6 (import Notion).

## 2026-10-04 — Phase 1, étape 4 : tâches, rappels, modèles de pages (v0.6.0)
- Menu « Nouveau… » dans la barre latérale : page vide, note rapide, recette, projet, base de données vide, base de tâches.
- Base de tâches prête à l'emploi : Statut (À faire / En cours / Fait), Échéance, Priorité ; vues « À faire » (triée par échéance, sans les tâches faites), Kanban, Calendrier.
- Rappels : notification Windows (plugin Tauri notification) pour les tâches dont l'échéance est aujourd'hui ou dépassée. Vérification au démarrage, toutes les 30 min et au retour de la fenêtre ; une tâche n'est rappelée qu'une fois par jour ; interrupteur + bouton de test dans Réglages. Fonctionne seulement app ouverte.
- Tests : recherche des tâches à rappeler, anti-doublon, texte de la notification.
- Reste de la phase 1 : étape 5 (Ctrl+K, capture rapide par raccourci global), étape 6 (import Notion).

## 2026-10-04 — Phase 1, étape 5 : recherche Ctrl+K et capture rapide (v0.7.0)
- Recherche globale (Ctrl+K ou bouton « Rechercher ») : titres et contenu des pages, lignes de bases, sans tenir compte des accents ni des majuscules ; flèches + Entrée ; pages récentes quand la recherche est vide. La page ouverte est dépliée dans la barre latérale.
- Capture rapide : Ctrl+Alt+N, raccourci GLOBAL (plugin Tauri global-shortcut) qui ramène Form au premier plan et ouvre une fenêtre de saisie ; aussi bouton « Capture rapide ». Les captures vont dans la page « Boîte de réception » (créée automatiquement), 1re ligne = titre.
- Limite : le raccourci global ne marche que si Form est lancé. Si un autre programme utilise déjà Ctrl+Alt+N, Form démarre sans le raccourci.
- Tests : recherche (accents, contenu, chemin, récents) et découpage des captures.
- Reste de la phase 1 : étape 6 (import Notion).

## 2026-10-04 — Finitions « façon Notion » (v0.8.0)
- Menu « ⋯ » (et clic droit) sur chaque page de la barre latérale : favori, renommer (sur place), dupliquer (avec sous-pages et lignes), déplacer vers…, corbeille, nouvel onglet, aperçu latéral, date de dernière modification.
- Section « Récentes » (5 dernières pages modifiées).
- Onglets : Ctrl+clic ou clic molette sur une page, bouton + (ou Ctrl+T) ; × pour fermer.
- Aperçu latéral : Alt+clic sur une page, ou ↗ d'une ligne de tableau ; bouton « Ouvrir en pleine page ».
- Raccourcis : Ctrl+D dupliquer, Ctrl+Maj+R renommer, Ctrl+T nouvel onglet.
- Volontairement PAS fait : « Copier le lien » (il faut d'abord des liens internes entre pages), « Nouvelle fenêtre » (deux fenêtres qui modifient la même page risquent de s'écraser), « Disponible hors ligne » et « Convertir en wiki » (inutiles : tout est local, un seul utilisateur).
- Tests : onglets (tabs.test.ts), ordre de duplication.
- Reste : import Notion (reporté à la demande de Victor). Phase 1 « finie » quand Victor l'utilise une semaine.

## 2026-10-04 — Phase 2, étape 1 : réglages de l'entreprise et CGV (v0.9.0)
- Réglages > Entreprise : nom légal, nom commercial, mention EI, SIRET, adresse (provisoire : Tournai), contacts, IBAN, logo, conditions par défaut (30 j de paiement, devis 30 j, acompte 30 %, pénalités, 40 € de recouvrement, escompte), mention de TVA automatique selon la date (293 B du CGI jusqu'au 31/12/2026, L. 233-1 du CIBS ensuite) modifiable, mention clients hors France avec avertissement « à valider par un comptable ».
- Réglages > CGV : texte des CGV de Victor (version 20/11/2025), modifiable, qui sera joint aux devis.
- Garde-fou : `missingForIssuing` listera ce qui manque (SIRET, nom, mention EI, adresse) ; l'émission d'une vraie facture sera refusée tant que ce n'est pas rempli (brouillons et tests restent possibles). Victor n'a pas encore de SIRET.
- Décisions de Victor : numérotation continue sans trou (F-2026-001, D-2026-001, A-2026-001) ; adresse à modifier plus tard ; nom légal sur les documents ; police des PDF : IBM Plex Mono ; tribunal de Tournai (CGV art. 8) laissé tel quel pour le moment.
- Modèles de Victor (devis rose, facture bleue, acompte blanc) : à reproduire en PDF aux étapes 3 et 4, avec TVA remplacée par la mention de franchise, « date d'échéance » + « date de la prestation », pénalités / 40 € / escompte en bas des factures, sans bloc de signature sur les factures.
- Tests : mention de TVA, SIRET (clé de contrôle), champs obligatoires, CGV.
- Prochaine étape : 2 (clients et catalogue de prestations).

## 2026-10-04 — Phase 2, étape 2 : clients et prestations (v0.10.0)
- Nouvelle section « Mon entreprise » dans la barre latérale : Clients, Prestations.
- Clients : professionnel / particulier, raison sociale, nom, SIREN (déduit du SIRET), SIRET, n° de TVA intracommunautaire, adresse, pays, e-mail, téléphone, contact, notes. Contrôle des clés SIREN/SIRET, avertissement pour clients hors France et rappel du SIREN obligatoire en 2027. Archivage au lieu de suppression (un client archivé reste sur ses documents).
- Prestations : libellé, description, prix HT, unité (jour, heure, forfait, pièce, mois). Les prix sont stockés en CENTIMES (entiers) ; saisie « 1 234,50 » acceptée.
- Les clients et prestations apparaissent dans la recherche Ctrl+K.
- Base : migration 2 (tables `clients` et `services`). Un test exécute vraiment les migrations dans SQLite (module node:sqlite) pour ne jamais casser le démarrage ; la fabrication GitHub passe en Node 24 pour ça.
- Tests : 54 au total (montants, clients, recherche, migrations SQL).
- Prochaine étape : 3 (devis).

## 2026-10-04 — Phase 2, étape 3 : devis (v0.11.0)
- Section « Devis » : liste (filtre par statut) et éditeur. Brouillon -> Envoyé -> Accepté / Refusé.
- Lignes : libellé, détails, quantité (décimales ok), unité, prix unitaire ; depuis le catalogue ou à la main ; monter/descendre/supprimer. Total HT, mention de franchise de TVA, acompte (30 % par défaut). Enregistrement automatique des brouillons.
- Numérotation D-2026-001 : attribuée À L'ENVOI uniquement, en UNE requête SQL (plus grand numéro de l'année + 1) => continue, sans trou, sans doublon ; index UNIQUE. (Écart avec CLAUDE.md : pas de table `number_sequences`, la séquence est déduite des documents émis, ce qui est atomique.)
- Verrouillage au niveau de la base (déclencheurs SQL) : un devis numéroté ne peut plus être modifié (contenu, lignes) ni supprimé ; seul le statut change. Photo figée à l'envoi (entreprise, client, mention de TVA, CGV).
- Envoi bloqué tant que : pas de client, pas de ligne, libellé vide, dates incohérentes, Réglages > Entreprise incomplets (SIRET...). Brouillon et PDF restent toujours possibles.
- PDF (react-pdf, police IBM Plex Mono) fidèle au modèle rose de Victor + CGV en pages suivantes ; aperçu dans l'app et bouton « Télécharger le PDF » (boîte « Enregistrer sous »).
- Montants : tout en centimes ; quantités en millièmes ; calculs en entiers (arrondi demi vers le haut). Tests : calculs, numérotation, verrous SQL (migrations exécutées dans SQLite) — 69 tests.
- Plugin fs ajouté (écriture du PDF). CSP : frame-src blob: pour l'aperçu.
- Prochaine étape : 4 (factures d'acompte, de solde, avoirs ; modèles bleu et blanc).

## 2026-10-04 — Phase 2, étape 4 : factures, acomptes, soldes, avoirs (v0.12.0)
- Section « Factures » : liste (filtres type / statut), éditeur, PDF (acompte = modèle blanc, facture / solde = modèle bleu, avoir = jaune pâle), aperçu et téléchargement.
- Depuis un devis ACCEPTÉ : « Créer la facture d'acompte » (30 % du total) puis « Créer la facture de solde » : lignes du devis moins « acompte déjà facturé (F-…) ». Acompte + solde = total du devis, au centime (testé). Le solde exige que l'acompte soit déjà émis.
- Avoir : depuis une facture émise ; reprend les lignes en négatif (modifiable pour un avoir partiel) ; refuse de dépasser le montant de la facture (avoirs précédents inclus). Série A-2026-001 séparée de F-2026-001.
- Numérotation F-AAAA-NNN (acompte, solde, standard partagent la même série) : UNE requête SQL, continue, sans trou ni doublon ; REFUSE une date antérieure à celle d'une facture déjà émise de la série (ordre chronologique).
- Verrouillage par déclencheurs SQL : facture émise = plus aucune modification ni suppression (seul le statut peut changer, pour les paiements de l'étape 5).
- Journal d'audit (table `audit_log`, protégée contre la modification et l'effacement) : émission, changements de statut (automatiques par déclencheurs), export PDF (écrit par l'app). Affiché sous chaque facture émise.
- Mentions sur la facture : date d'échéance, date de la prestation (ou période), pénalités de retard, indemnité de 40 € (clients pro uniquement), escompte, mention de franchise de TVA, nature de l'opération « prestation de services », mention clients hors France (si renseignée) ; SIREN / TVA du client dans le cadre Client.
- Émission bloquée si : client / lignes / libellé manquants, dates incohérentes, total négatif, SIRET et réglages manquants, acompte pas encore émis (solde), date antérieure à une facture déjà émise. Avertissements non bloquants : client étranger non validé, SIREN client manquant, IBAN vide.
- Statut « en retard » déduit de l'échéance (non enregistré). « Payée » : étape 5 (paiements).
- Tests : 90 au total (arrondis symétriques des avoirs, acompte + solde, avoirs cumulés, chronologie, déclencheurs et journal exécutés dans SQLite).
- Prochaine étape : 5 (paiements, relances, livre des recettes).

## 2026-10-04 — Phase 2, étape 5 : paiements, relances, livre des recettes (v0.13.0)
- Section « Paiements » : onglet « À encaisser » (reste dû, retard en jours, totaux, boutons Encaisser / Relancer) et onglet « Livre des recettes ».
- Encaissement : date, montant (par défaut le reste dû, plafonné au reste dû), moyen (virement, carte, espèces, chèque, autre), note. Paiements partiels acceptés ; la facture passe en « Payée » quand tout est encaissé, et redevient « Émise » si on supprime le paiement qui la soldait. Un avoir réduit le montant dû ; une facture annulée en totalité par avoir est « Annulée (avoir) ».
- Paiements gérés dans la base (migration 5) : refusés sur brouillon et sur avoir, montant > 0, non modifiables (suppression puis nouvelle saisie), chaque ajout / suppression inscrit au journal d'audit par déclencheurs SQL.
- Relances : à l'échéance + 7 jours (réglable), Form prépare un e-mail (objet et texte modifiables dans Réglages > Entreprise > Relances, mots remplacés automatiquement) : « Ouvrir dans ma messagerie » (mailto via plugin opener) ou « Copier le message ». RIEN n'est envoyé par Form ; chaque préparation est inscrite au journal. Notification Windows quotidienne « N factures à relancer » (comme pour les tâches, app ouverte).
- Livre des recettes : encaissements d'une année en ordre chronologique (date, client, n° de facture, moyen, montant), total, histogramme par mois, export CSV (Excel français : ; et virgule décimale, BOM UTF-8) et export PDF.
- Tests : 102 au total (reste dû, avoirs, factures à relancer, message de relance, livre, CSV, déclencheurs de paiement dans SQLite).
- Prochaine étape : 6 (tableau de bord, plafonds de CA et seuil de franchise de TVA).

## 2026-10-04 — Phase 2, étape 6 : tableau de bord et plafonds (v0.14.0)
- « Tableau de bord » (premier élément de « Mon entreprise ») : encaissé du mois et de l'année, facturé de l'année, total à encaisser et part en retard, devis en attente / brouillons, tâches du jour (tâches arrivées à échéance de la base de tâches), liste des impayés (avec nombre à relancer), histogramme des encaissements par mois, bandeau si les mentions obligatoires manquent.
- Plafonds : barres de progression pour le plafond de CA de la micro-entreprise et la franchise de TVA (seuil de base + seuil majoré). Orange à 80 %, rouge au-delà. Le CA suivi est le CA ENCAISSÉ (livre des recettes).
- Les montants des plafonds sont des PARAMÈTRES (Réglages > Entreprise > Plafonds et seuils), valeurs de départ pour des prestations de services : 77 700 € / 37 500 € / 41 250 €. À VÉRIFIER par Victor (service-public.fr ou comptable) puis case « J'ai vérifié ces montants » ; tant que non confirmés, l'alerte est affichée comme indicative et aucune notification n'est envoyée.
- Notification Windows (une fois par niveau et par année) quand un plafond approche ou est dépassé, si les montants sont confirmés.
- Les messages restent prudents : « à vérifier avec un comptable », jamais de conseil fiscal définitif.
- Tests : 108 au total (CA par mois / année, facturé net d'avoirs, niveaux de plafond, devis en attente).

### Phase 2 : bilan
Réglages entreprise et CGV, clients et prestations, devis, factures (acompte / solde / avoir), paiements, relances, livre des recettes, tableau de bord. « Fini quand » : Victor émet une vraie facture avec l'app (il lui manque son SIRET et l'adresse de domiciliation).
Points ouverts : adresse de domiciliation, SIRET, mention pour clients belges (à valider par un comptable), clause de juridiction (Tournai) des CGV, vérification des plafonds.

## 2026-10-04 — Phase 3, étape 1 : moodboard (v0.15.0)
- Nouveau type de page « Moodboard » (Nouveau… > Moodboard) : toile infinie maison (pas Excalidraw : ergonomie « PureRef » voulue par Victor, plus légère).
- Navigation façon PureRef : molette = zoom sous le curseur ; clic molette, Espace + glisser ou Alt + glisser = déplacer la toile ; clic + glisser sur le vide = sélection par rectangle ; Maj/Ctrl + clic = ajouter à la sélection ; poignées aux coins pour redimensionner (proportions gardées pour les images) ; double-clic sur une image = recadrer dessus ; double-clic dans le vide = nouvelle note ; F / Ajuster = tout afficher ; Ctrl+0 = 100 %.
- Éléments : images (glisser-déposer, Ctrl+V depuis le presse-papiers, bouton), notes (5 couleurs + transparente), couleurs (copie du code au double-clic), liens (coller une URL ou bouton), groupes (Ctrl+G / Ctrl+Maj+G), retourner, premier plan / arrière-plan, dupliquer (Ctrl+D), copier / coller (Ctrl+C/X/V), flèches pour ajuster, Suppr.
- Organiser (menu clic droit ou bouton) : en mosaïque, ligne, colonne, grille ; mettre à la même hauteur / largeur / surface ; aligner. Annuler / rétablir (Ctrl+Z / Ctrl+Y, 100 niveaux). Fond : 5 couleurs. Bouton « toujours au premier plan » (Windows).
- Palette de couleurs extraite des images (coupe médiane, 64×64 px) : copie, ajout à la toile.
- Images : table `board_assets` (migration 6), réduites à 2400 px + miniature de 512 px utilisée en dézoomant ; GIF conservés ; supprimées avec le moodboard (corbeille > supprimer définitivement) ; copiées à la duplication.
- Le plan de la toile (positions, notes, vue) est enregistré automatiquement dans `objects.content`.
- Pas encore : rotation libre, glisser une image depuis une page web (le navigateur ne donne pas le fichier), import de PureRef.
- Tests : 133 au total (zoom, sélection, groupes, organisation, historique, palette, enregistrement).
- Prochaine étape : 2 (assistant Gemini).

## 2026-10-04 — Phase 3, étape 2 : assistant Gemini (v0.16.0)
- Réglages > Assistant IA : clé Gemini rangée dans le coffre Windows (crate `keyring`, jamais dans la base ni les sauvegardes ; l'interface ne peut pas la relire : seules commandes `secret_set` / `secret_exists` / `secret_delete`), choix du modèle (liste chargée depuis l'API, défaut gemini-2.5-flash, modifiable), bouton de test.
- Les appels à Gemini se font côté Rust (reqwest + native-tls), pas depuis l'interface : la clé reste dans le code Rust. Erreurs traduites (clé refusée, quota gratuit atteint, modèle introuvable).
- « ✨ Assistant IA » (barre latérale) : texte → recette (crée une page avec portions, ingrédients cochables, étapes numérotées), texte → lignes de facture (ajoutées à un brouillon de devis ou de facture ; bouton « ✨ Lignes depuis un texte » dans les éditeurs), texte → tâches (ajoutées à une base de tâches ou à une nouvelle base).
- Confidentialité : jamais automatique (clic « Envoyer à Gemini »), seul le texte collé part, aperçu exact du texte envoyé, e-mails / téléphones / IBAN / SIRET masqués par défaut, montants et informations restantes = case de confirmation obligatoire. Rappel que le palier gratuit permet à Google d'utiliser les textes.
- Réponses vérifiées côté app (JSON strict, unités normalisées, prix en centimes, dates valides, aucun prix inventé : prix absent = à compléter). Rien n'est enregistré sans validation de Victor dans l'aperçu.
- Tests : 144 au total (détection de données sensibles, masquage, lecture des réponses).
- ATTENTION : le code Rust (keyring, reqwest) n'a pas pu être compilé sur le PC de Victor ; le premier test réel passera par la fabrication GitHub puis par une vraie clé.
- Prochaine étape : 3 (courrier SeDomicilier par IMAP).

## 2026-10-04 — Phase 3, étape 3 : courrier SeDomicilier par IMAP (v0.17.0)
- Réglages > Courrier : fournisseur (Gmail / Outlook / autre), serveur IMAP (connexion chiffrée port 993 uniquement), adresse, dossier, mot de passe (d'application) rangé dans le coffre Windows, expéditeurs reconnus (défaut : « sedomicilier »), mots d'objet facultatifs, nombre de messages examinés (200), relève automatique (au démarrage + toutes les 30 min).
- Lecture SEULE (code Rust `mail.rs`, crates imap + mailparse + native-tls) : dossier ouvert avec EXAMINE, messages lus avec BODY.PEEK (jamais marqués lus), rien déplacé / supprimé / envoyé. Le contenu complet n'est lu que pour les messages reconnus (≤ 25 Mo) : aperçu de 600 caractères + noms des pièces jointes. Les pièces jointes elles-mêmes ne sont PAS téléchargées.
- Base « Courrier » (type de base `mail`, créée automatiquement, 📬) : Date, Expéditeur, Statut (À traiter / Traité), Pièces jointes, Aperçu ; vues « À traiter » et « Tout le courrier » ; bouton « Relever le courrier » ; entrée « Courrier » dans « Mon entreprise ». Un message déjà classé (même mis à la corbeille) n'est jamais recréé (identifiant de message conservé).
- Bouton « Tester et voir les derniers e-mails » : liste les 30 derniers messages avec ✓ sur ceux qui seraient classés, pour régler les filtres sans avoir besoin d'un exemple.
- Notification Windows « Nouveau courrier » à la relève automatique.
- Tests : 151 (réglages, filtres, absence de doublons, schéma). Le code Rust n'a PAS pu être compilé / essayé sur le PC de Victor : à valider avec la fabrication GitHub puis une vraie boîte Gmail.
- À régler avec Victor : l'expéditeur réel des e-mails SeDomicilier (par défaut « sedomicilier »).

### Phase 3 : bilan
Moodboard (toile maison), assistant Gemini (recette / lignes de facture / tâches, confidentialité), courrier IMAP. « Fini quand » : Victor n'ouvre plus Pinterest pour ses références.

## 2026-10-04 — Import Notion (v0.18.0)
- Réglages > Import Notion : on choisit le .zip d'un export Notion « Markdown & CSV » (ZIP emboîtés acceptés). Form analyse (pages, bases, lignes, images, avertissements), affiche l'arborescence, puis importe avec une barre de progression.
- Tout arrive dans une page « Import Notion du <date> » (déplaçable). L'import ne fait qu'AJOUTER : rien d'existant n'est modifié ni supprimé. Réimporter le même export ne crée pas de doublons (identifiant Notion de 32 caractères conservé dans `properties.notion_id`).
- Pages : hiérarchie reconstruite d'après les dossiers ; Markdown converti par l'analyseur de BlockNote (titres, listes, cases à cocher, citations, tableaux, code, images) ; encarts <aside> -> citations, toggles -> titre en gras, colonnes aplaties ; images intégrées (réduites à 2400 px) ou ignorées (case à décocher).
- Bases de données : CSV « _all » (toutes les colonnes) -> base Form ; types devinés (texte, nombre, date FR/EN, case à cocher, lien, choix unique / multiple) ; lignes reliées à leur page Markdown par le titre ; propriétés de tête de page retirées (déjà dans le CSV).
- Non repris (l'export Notion ne les contient pas ou Form ne les gère pas) : icônes et couvertures, vues (kanban, calendrier, filtres), relations et formules (importées en texte), liens internes entre pages (texte), blocs « synchronisés ».
- Aucun code Windows ajouté (tout en TypeScript) : pas de risque de compilation nouveau.
- Tests : 168 (CSV, noms et chemins, dates, types, préparation du Markdown, plan d'import sur un export fabriqué).
- À valider avec l'export RÉEL de Victor : la structure exacte des exports Notion varie un peu (noms de dossiers, CSV).

## 2026-10-04 — Retours de Victor sur la v0.18.0 (v0.19.0)
- Acompte : la facture d'acompte se crée aussi depuis un devis ENVOYÉ (il passe alors en « accepté » après confirmation), bouton « Facture d'acompte… » dans la liste des factures (liste des devis éligibles) et section « Facturation » visible dès l'envoi du devis. Le solde exige toujours un devis accepté.
- Prestations de départ : Graphisme 300 €/jour et CGI 350 €/jour (TJM de Victor), créées une seule fois au premier lancement (identifiants fixes, jamais en double), modifiables dans « Prestations ».
- Le « + » de la barre d'onglets ressemble à celui de Notion : recherche « Ouvrir dans un nouvel onglet… », « Nouvelle page », pages récentes groupées (Aujourd'hui, Hier, La semaine dernière, Les 30 derniers jours, Plus anciennes) avec leur chemin, aperçu à droite, raccourcis en bas (Ctrl+↵ = nouvel onglet). Même fenêtre pour Ctrl+K.
- Pages : sélection de blocs par rectangle comme dans Notion (partir d'une marge ou d'un espace vide et glisser ; blocs surlignés puis sélectionnés dans l'éditeur).
- Moodboard : même style que le reste (fond = couleur de l'application, claire ou sombre, boutons et panneaux aux couleurs du thème) ; fond à points espacés façon cahier à points, ou grille, ou uni (bouton « Points »).
- Listes de tâches : nouveau bloc « Tâche avec statut » (menu /) à trois états À faire / En cours / Fait (clic sur la case pour changer) ; la liste à cases à cocher normale reste disponible.
- Barre latérale : « + » avant « ⋯ » sur chaque page.
- Tests : 170.

## 2026-10-04 — Courrier, nouvelle page, menu d'application (v0.20.0)
- Courrier : vue à part (comme Clients / Prestations), plus une page. La base « Courrier » est masquée des Pages, Récentes et Favoris ; la vue liste les courriers (date, expéditeur, objet, pièces jointes, aperçu dépliable), filtre « À traiter / Tout », recherche, bouton « Relever le courrier », statut cliquable À traiter / Traité.
- Barre latérale : « + Nouvelle page » crée directement une page vide ; la flèche à côté ouvre moodboard, base de données, base de tâches et les modèles (note rapide, recette, projet), devenus facultatifs.
- Menu d'application façon Notion (clic sur « Form » en haut de la barre latérale) : Fichier (nouvel onglet, rouvrir le dernier onglet fermé Ctrl+Maj+T, fermer l'onglet Ctrl+W, imprimer, quitter), Modifier (annuler, rétablir, couper, copier, copier le lien Ctrl+L / le nom de la page Alt+Ctrl+L, coller, tout sélectionner), Afficher (recharger, barre latérale Ctrl+\, zoom Ctrl++ / Ctrl+- / Ctrl+0, plein écran F11), Historique (précédent / suivant, Alt+← / Alt+→), Fenêtre (réduire, onglet précédent / suivant, agrandir), Aide (à propos, ID d'installation).
- Barre d'onglets : boutons barre latérale, précédent, suivant. Lien « form://page/… » collable dans Ctrl+K pour rouvrir une page.
- Volontairement absent : « Nouvelle fenêtre » (deux fenêtres modifiant les mêmes données risquent de s'écraser), outils de développement, « Réinitialiser et effacer toutes les données locales » (trop dangereux).

## 2026-10-04 — Sélecteur d'icônes façon Notion, emojis Apple, Gemini (v0.21.0)
- Sélecteur d'icône refait : onglets Émoji / Charger / Avec l'IA, bouton Supprimer, filtre en français (sans accents : « coeur » trouve « cœur »), emoji au hasard, teinte de peau mémorisée, Récents, 9 catégories avec raccourcis en bas. Tous les emojis Unicode (≈ 1 900 + variantes de peau), nom et mots-clés en français (paquet emojibase-data).
- Rendu « style Apple » partout (barre latérale, onglets, recherche, titres de page, bases) via le composant `Icon` : images PNG 64 px d'`emoji-datasource-apple`, copiées dans `public/emoji/apple` (ignoré par git, recopié par `predev` / `prebuild` via `scripts/copy-emoji.mjs`). Si une image manque, on retombe sur le texte de l'emoji.
- Charger : une image perso est recadrée en carré, réduite à 128 px et stockée dans la page (data URL).
- Avec l'IA (jamais automatique, seulement au clic ; seule la description part chez Google) : « Proposer des emojis » (Gemini texte, réponse filtrée pour ne garder que de vrais emojis) et « Dessiner une icône » (nouvelle commande Windows `gemini_image`, modèle `gemini-2.5-flash-image`). Le dessin d'images n'est pas toujours dans le palier gratuit : l'erreur est expliquée en français.
- Les images Apple sont protégées par un droit d'auteur : usage privé et personnel uniquement ; à remplacer par un jeu libre (Twemoji, Noto) si Form est un jour distribué ou vendu.
- Tests : 180 (liste, recherche, teintes, noms de fichiers, récents, réponses Gemini).
- Non vérifié sur Windows réel : l'appel `gemini_image` (compilation Rust uniquement par la CI, nom du modèle d'image susceptible de changer).

## 2026-10-05 — Devis possibles sans SIRET (v0.21.1)
- Un devis peut être envoyé sans SIRET (les autres mentions restent exigées : nom légal, mention EI, adresse). Le PDF affiche « SIRET : en cours d'obtention ».
- Une facture reste bloquée sans SIRET : mention légale obligatoire, et une facture émise est verrouillée et numérotée sans trou (impossible de la corriger ensuite). Brouillons de facture toujours possibles.
- Tests : 181.

## 2026-10-05 — Bloc /moodboard dans les pages (v0.22.0)
- Menu « / » > « Moodboard » : insère dans la page un cadre contenant un moodboard complet (mêmes outils que la page moodboard). Le moodboard est une vraie page enfant de la page courante (visible dans la barre latérale), donc rien n'est dupliqué.
- Dans le cadre : « Agrandir / Réduire » (440 ou 760 px de haut) et « Ouvrir en pleine page ↗ » qui ouvre le même moodboard dans l'espace entier. Si le moodboard est supprimé, le cadre l'indique.
- Non testé : copie d'une page contenant un cadre (le cadre pointe alors vers le même moodboard).

## 2026-10-05 — Menu « / » façon Notion (v0.23.0)
- Nouveau menu `/` compact : sections (Blocs de base, Médias, Base de données), icône, nom, raccourci à droite, pied « Fermer le menu · esc ».
- Contenu : Texte, Titres 1 à 4, listes (puces, numérotée, tâches, tâche avec statut), menu déroulant, Page, Encadré, Citation, Tableau, Séparateur, Code, titres déroulants 1 à 3, 2 à 5 colonnes, Image, Vidéo, Audio, Fichier, Moodboard, Base de données – Pleine page.
- « Page » et « Base de données – Pleine page » créent une page enfant et insèrent un lien (bloc `subpage`) qui l'ouvre, comme Notion.
- Correctif : le clic de souris sur un élément du menu ne faisait rien (le menu se fermait à l'appui). Le bloc est maintenant inséré dès l'appui. Le menu passait aussi derrière le cadre moodboard : corrigé.
- Pas repris de Notion (pas d'équivalent dans Form pour l'instant) : bases intégrées dans la page, vues liées, graphiques, formulaire, table des matières, équation, bouton, aperçu de lien web, blocs synchronisés, onglets, aperçu à droite au survol.

## 2026-10-05 — Emojis manquants et catégorie Encadré (v0.23.1)
- Bug : les noms de fichiers Apple sont écrits sur 4 chiffres minimum (« 00a9 », « 0023-fe0f-20e3 ») ; ©, ®, #, *, 0 à 9 (touches) s'affichaient donc sans image. Corrigé.
- Sélecteur : section « Encadré » (💡 👉 ⚠️ 🔥 📌 ✅ ...) et raccourci « Récents » dans la barre du bas.
- Limites connues : 8 emojis Unicode 16 n'ont pas encore de dessin Apple dans le jeu utilisé (🫪 🫯 🫈 🫍 🛘 🪊 🪎 🧑‍🩰) : retirés de la liste. ♀️ ♂️ ⚕️ et quelques teintes de peau mélangées n'ont pas d'image : affichés avec la police de Windows.
- Pas fait : onglet « Icônes » (jeu d'icônes monochromes de Notion).

## 2026-10-05 — Moodboard allégé dans les pages (v0.24.0)
- Le cadre `/moodboard` utilise une version allégée : seulement « Images » et « Ajuster » (on peut toujours déposer ou coller des images, double-cliquer pour une note, zoomer à la molette, déplacer la toile) ; plus de barre du bas, de palette, d'organisation, de fonds.
- Poignée en bas du cadre : glisser pour agrandir ou réduire (160 à 1600 px), hauteur mémorisée dans la page. Remplace les boutons Agrandir / Réduire.
- « Ouvrir en pleine page ↗ » ouvre la version complète.

## 2026-10-05 — Finitions façon Notion (v0.25.0)
- Menu « ⋯ » de la page (en haut à droite) : police (par défaut, serif, mono), texte réduit, pleine largeur, verrouiller la page (lecture seule, titre compris), copier le lien, dupliquer, exporter en Markdown (boîte « Enregistrer sous »). Réglages gardés dans `properties.ui` de la page (autres propriétés intactes) ; non proposés pour les lignes de base de données.
- Mentions : taper `@` puis le nom d'une page ouvre une liste (sans accents, 10 résultats) ; la mention est un lien cliquable au milieu du texte (bloc en ligne `mention`), qui suit le titre et l'icône de la page.
- Bloc « Table des matières » (menu /, mot « sommaire ») : titres de la page (niveaux 1 à 4, indentés), cliquables, mis à jour pendant la frappe.
- Tests : 185 (réglages de page, noms de fichiers d'export).
- Non fait, à prioriser : bases de données intégrées dans une page, rétroliens (« mentionné dans »), aperçu de lien web, équation, bouton, export PDF, onglet « Icônes », partage/publication (hors sujet : app locale).

## 2026-10-05 — Prestation Couture (v0.26.0)
- Nouvelle prestation « Couture » : 12 € / heure (confection, retouches, réparations), ajoutée une seule fois au catalogue, y compris pour une installation existante (réglage `default_couture_seeded`, identifiant fixe `default-couture`). Modifiable ou supprimable dans « Prestations » : une suppression n'est pas recréée.
- Tests : 186.

## 2026-10-05 — Bases de données intégrées dans les pages (v0.27.0)
- Menu / > « Base de données – Intégrée » : crée une base (page enfant) et l'affiche dans un cadre au milieu de la page, avec toutes ses vues (tableau, liste, kanban, calendrier, galerie), filtres, tris, colonnes et lignes. Titre discret éditable, « Ouvrir en pleine page ↗ ».
- C'est la même base que la version pleine page : tout ce qu'on change d'un côté apparaît de l'autre. Si la base est supprimée, le cadre l'indique.
- Non fait : lier une base EXISTANTE (vue liée), pour l'instant chaque cadre crée une nouvelle base.

## 2026-10-05 — Encadré complet et menu de bloc façon Notion (v0.28.0)
- Poignée ⋮⋮ d'un bloc (clic) : menu avec le type du bloc, Transformer en (texte, titres 1-3, listes, tâche avec statut, menu déroulant, citation, encadré), Couleur (texte et fond), Modifier l'icône (encadré), Copier le lien du bloc, Dupliquer, Supprimer, et le nombre de mots et de caractères de la page.
- Encadré : icône cliquable (sélecteur d'emojis complet, ou retirée), 9 couleurs de fond (claires ou foncées selon le thème) et couleurs de texte.
- Lien de bloc : `form://page/<page>#<bloc>` ; collé dans Ctrl+K, ouvre la page et fait défiler jusqu'au bloc.
- Tests : 189.
- Non fait : texte sur plusieurs blocs dans un encadré (listes, images dedans), Déplacer vers…, Commenter, Suggérer des modifications, Demander à l'IA depuis le menu (l'assistant IA existe déjà dans la barre latérale).

## 2026-10-05 — Mes tarifs sur le tableau de bord (v0.28.1)
- Carte « Mes tarifs » sur le tableau de bord : chaque prestation active avec son prix et son unité (300 € / jour, 12 € / heure...), lien « Modifier mes prestations ».
- Rappel : le catalogue sert à remplir les lignes des devis et factures (copie des libellé, description, unité, prix au moment de l'ajout ; modifier un prix plus tard ne change jamais un document existant).

## 2026-10-05 — « Prestations » devient « Tarifs » (v0.28.2)
- La page, le bouton de la barre latérale, « Nouveau tarif » et le menu « + Depuis mes tarifs… » des devis et factures utilisent le mot « Tarifs ». Les données ne changent pas.
- La carte « Mes tarifs » du tableau de bord est retirée (les tarifs ne vivent que dans la page Tarifs).

## 2026-10-05 — Guide « premier client » (v0.29.0)
- Carte en haut du tableau de bord : 9 étapes cochées automatiquement d'après les données (entreprise remplie, client, devis créé, envoyé, accepté, SIRET, facture d'acompte, facture de solde, paiement). L'étape en cours est en surbrillance avec une aide courte et un bouton qui ouvre la bonne page.
- « Masquer le guide » (mémorisé dans le réglage `guide_hidden`) ; le lien « Afficher le guide » le ramène.
- L'étape SIRET est placée avant les factures : les devis n'en ont pas besoin (v0.21.1).
- Logique dans `src/lib/guide.ts`. Tests : 193.

## 2026-10-05 — Nouvelle page façon Notion, guide retiré (v0.30.0)
- Barre du haut de chaque page : chemin (parents / page), « Dernière modification : à l'instant / il y a 5 min / hier à 00:53 », menu ⋯, favori, corbeille. Collée en haut quand on fait défiler.
- Une page sans titre s'appelle « Nouvelle page » (titre, barre latérale, onglets, recherche, déplacer, liens…).
- « Ajouter une icône » et « Ajouter une image de couverture » (avec leur pictogramme) apparaissent au survol du titre. Pas de « Ajouter un commentaire » : les commentaires n'existent pas dans Form.
- Le guide « premier client » (v0.29.0) est retiré à la demande de Victor : composant, logique et tests supprimés.
- Tests : 191.

## 2026-10-05 — Tarifs sans archivage (v0.30.1)
- Page Tarifs : plus de case « Afficher les archivés » ni de bouton « Archiver ». À la place, « Supprimer » (avec confirmation) dans la fiche d'un tarif.
- Supprimer un tarif ne touche pas aux devis et factures déjà faits : leurs lignes gardent leur propre copie du libellé, de l'unité et du prix. L'archivage reste disponible pour les clients (leurs documents doivent rester rattachés à eux).

## 2026-10-05 — Encadré : pictogramme, icône retirable, texte d'aide (v0.30.2)
- Menu / : l'Encadré a le pictogramme « T dans un carré arrondi » comme Notion.
- Icône supprimée (Supprimer dans le sélecteur) : le cadre reste vide, sans icône ni espace ; « Modifier l'icône » (menu ⋮⋮) la remet.
- Encadré vide : texte d'aide « Tapez « / » pour afficher les commandes » (pas de « Espace pour l'IA » : pas d'IA dans l'éditeur).

## 2026-10-05 — Page d'accueil avec widgets (v0.31.0)
- Nouvelle vue « Accueil » (première entrée de la barre latérale, affichée au démarrage) : « Bonjour / Bonsoir » et la date, puis des widgets.
- Widgets : Pages récentes (cartes), Favoris, Résumé de l'activité (encaissé du mois et de l'année, à encaisser, devis en attente — cliquables), Tâches du jour, Bloc-notes (texte libre enregistré tout seul), Base de données épinglée (les 8 dernières lignes d'une base au choix).
- « Personnaliser » : monter, descendre, retirer, et « Ajouter un widget » (plusieurs blocs-notes ou bases possibles). Disposition mémorisée dans le réglage `home_widgets` ; notes dans `home_note_<id>`.
- Logique dans `src/lib/home.ts`. Tests : 197.
- Non fait : widgets en colonnes côte à côte / glisser-déposer, nom de l'utilisateur dans le bonjour, agenda (pas de calendrier dans Form), widget graphique du chiffre d'affaires.

## 2026-10-05 — Accueil : glisser-déposer et calendrier (v0.32.0)
- Glisser-déposer des widgets : dans « Personnaliser », on attrape un widget (poignée ⋮⋮ ou n'importe où sur le bloc) et on le dépose avant ou après un autre ; un trait bleu montre l'endroit. Les flèches ↑ ↓ restent disponibles.
- Nouveau widget « Calendrier » : grille du mois (lundi en premier), navigation par mois, « Aujourd'hui », un point par type d'événement ; un clic sur un jour liste ses événements, un clic sur un événement l'ouvre.
- Événements : lignes de toutes les bases ayant une propriété « Date » (courrier exclu), tâches non terminées, échéances des factures émises non payées, fin de validité des devis envoyés.
- Logique dans `src/lib/homeCalendar.ts` et `reorderWidget`. Tests : 200.
- Non fait : créer un événement depuis le calendrier de l'accueil (on le fait dans une base avec une vue Calendrier), vue semaine, synchronisation avec un agenda externe.

## 2026-10-05 — Accueil : calendrier complet, placement des widgets (v0.33.0)
- Calendrier : trois affichages (Mois, Semaine, Agenda), choix mémorisé. Semaine : 7 colonnes lundi-dimanche avec les événements de chaque jour. Agenda : liste compacte des prochaines dates qui ont quelque chose de prévu (sans grille). Navigation par mois ou par semaine, « Aujourd'hui ».
- Un clic sur un jour le sélectionne, affiche ses événements et propose « Ajouter une tâche le … » : la tâche est créée dans la base Tâches (créée au besoin) avec cette échéance, sans quitter l'accueil. Elle apparaît aussi dans « Tâches du jour » et les rappels.
- Glisser-déposer refait avec la souris (poignée ⋮⋮), plus fiable que celui du navigateur : un trait bleu indique la place.
- Demi-largeur : un widget peut occuper la moitié de la ligne ; deux widgets « demi » se placent côte à côte (bouton à côté des flèches).
- Tests : 203.
- Non fait : tâches avec heure, déplacer un événement d'un jour à l'autre par glisser-déposer dans le calendrier, synchronisation avec un agenda externe.

## 2026-10-05 — Événements dans le calendrier de l'accueil (v0.33.1)
- Sous le calendrier, on choisit « Événement » (par défaut) ou « Tâche » avant d'ajouter. Un événement n'est plus une tâche : pas de statut, pas de rappel.
- Les événements vont dans une base « Agenda » 📅 (créée au premier ajout : Nom, Date, Notes ; vues Calendrier et Tableau), visible dans les pages et modifiable comme n'importe quelle base. Point vert dans le calendrier, étiquette « Événement ».
- Schéma `kind: 'agenda'`. Tests : 203.

## 2026-10-05 — Heure des événements, agenda hors des pages, plus de tâches dans le calendrier (v0.34.0)
- Événements : champ « Heure » facultatif à l'ajout ; l'heure s'affiche devant le titre, les événements sans heure passent avant ceux avec heure. Colonne « Heure » ajoutée à l'Agenda (y compris celui déjà créé en v0.33.1).
- La base « Agenda » est une base système, comme le courrier : plus dans l'onglet Pages, les récentes ni les favoris. On y accède par « Ouvrir l'agenda ↗ » dans le calendrier, ou en cliquant un événement.
- Le calendrier ne propose plus que des événements (choix « Tâche » retiré à la demande de Victor). Les tâches qui existent déjà dans une base Tâches (avec une échéance) restent affichées en orange.
- Tests : 205.

## 2026-10-05 — Calendrier sans tâches, courrier général, plus de « domiciliation » imposée (v0.34.1)
- Calendrier de l'accueil : les tâches (bases de type Tâches) n'y apparaissent plus ; elles gardent leur widget « Tâches du jour ». Restent : événements de l'agenda, lignes d'autres bases avec une date, échéances de factures, validité des devis.
- Courrier : plus lié à SeDomicilier. Titre « Courrier », texte d'aide général (administration, banque, clients, service de domiciliation éventuel). Plus d'expéditeur par défaut : il faut choisir qui reconnaître (exemples : urssaf, impots, banque). Les réglages déjà enregistrés ne changent pas.
- Entreprise : l'adresse provisoire n'est plus décrite comme une domiciliation ; l'avertissement « adresse hors de France » parle de domicile ou domiciliation et renvoie à un comptable ou au guichet des formalités. Victor envisage de créer directement une entreprise individuelle française : à valider avec un professionnel (adresse, régime, mentions).
- Tests : 206.

## 2026-10-05 — Agenda dans un nouvel onglet (v0.34.2)
- « Ouvrir l'agenda ↗ » et le clic sur un événement du calendrier ouvrent maintenant un NOUVEL onglet : l'onglet où l'on se trouve n'est plus remplacé.

## 2026-10-05 — Supprimer un client, titres non coupés (v0.35.0)
- Clients : plus d'archivage (ni case « Afficher les archivés ») ; bouton « Supprimer » (avec confirmation) dans la fiche. Un client qui a des devis ou des factures ne peut pas être supprimé : un message explique combien et de quoi (les brouillons se suppriment d'abord ; les documents envoyés ou émis doivent rester lisibles). Les clients autrefois archivés réapparaissent partout.
- Titres de page et de base de données : la hauteur de ligne était trop courte pour la police (haut des lettres coupé de 4 px) ; corrigé (aussi pour le petit titre d'une base intégrée).
- Tests : 207.

## 2026-10-08 — Moodboard en fenêtre flottante façon PureRef (v0.36.0)
- Bouton « Flottant » dans la barre du moodboard (et sur le cadre d'un moodboard dans une page) : ouvre le moodboard dans une petite fenêtre SANS bordure, TOUJOURS DEVANT les autres applications (Blender, Photoshop...), 520 x 680, redimensionnable. Si elle est déjà ouverte, on la ramène devant.
- Barre de la fenêtre : on l'attrape pour la déplacer ; curseur de transparence (30 à 100 %, mémorisé par moodboard, fond de fenêtre transparent) ; épingle pour ne plus rester devant ; fermer. Outils allégés (Images, Ajuster) ; molette = zoom, Espace + glisser = déplacer, comme dans le moodboard.
- Une seule fenêtre modifie un moodboard à la fois : tant que la fenêtre flottante est ouverte, la fenêtre principale affiche un voile « ouvert dans une fenêtre flottante » avec un bouton pour la fermer et reprendre (évite que deux copies s'écrasent). La fenêtre principale suit les ouvertures et fermetures par des événements, plus un contrôle toutes les 2 s.
- La fenêtre flottante démarre léger (pas de sauvegarde automatique ni de rappels : la fenêtre principale s'en charge).
- Droits ajoutés (capabilities) : créer une fenêtre, la déplacer à la souris, la mettre au premier plan. Le bouton « Toujours au premier plan » de la fenêtre principale reste disponible.
- NON VÉRIFIÉ sur Windows : création réelle de la fenêtre, transparence, déplacement par la barre (essayé seulement dans le navigateur sur l'adresse ?board=…). Si la construction de l'installateur échoue sur un nom de droit, c'est ici.
- Tests : 209.

## 2026-10-08 — Sections repliables, fond noir ou blanc (v0.37.0)
- Barre latérale : « Favoris », « Récentes » et « Pages » se replient d'un clic sur leur titre (chevron) ; l'état est gardé d'une fois sur l'autre.
- Moodboard : le fond se choisit entre deux boutons, noir et blanc (plus de nuances de gris) ; par défaut il suit le thème de l'application, le bouton correspondant est alors coché. Les anciens fonds gris continuent de s'afficher jusqu'au prochain choix.

## 2026-10-08 — « Mon entreprise » repliable (v0.37.1)
- La section « Mon entreprise » de la barre latérale (Tableau de bord, Clients, Tarifs, Devis, Factures, Paiements, Courrier) se replie d'un clic sur son titre, comme Favoris, Récentes et Pages ; état gardé.

## 2026-10-08 — Pages épinglées (v0.38.0)
- Nouvelle section « Épinglées » tout en haut de la barre latérale (au-dessus de « Mon entreprise »), distincte des Favoris (étoile) ; repliable comme les autres ; n'apparaît que s'il y a des pages épinglées.
- Épingler : menu « ⋯ » / clic droit d'une page de la barre latérale (« Épingler en haut » / « Désépingler »), ou la punaise dans la barre du haut d'une page.
- Ordre = ordre d'épinglage. Liste des identifiants gardée dans le réglage `pinned_pages` (aucune migration) ; les pages supprimées disparaissent de la section.
- Tests : 212.

## 2026-10-08 — Pages épinglées = onglets fixes (v0.38.1)
- Correction de v0.38.0 : une page épinglée devient un ONGLET FIXE tout à gauche de la barre d'onglets (après les boutons de navigation), avec son icône et un petit signe de punaise bleu, séparé des onglets ordinaires par un trait. Pas de bouton de fermeture : on ne la ferme pas par erreur (ni clic molette). Survol = titre.
- La section « Épinglées » de la barre latérale est retirée (doublon).
- Ouvrir une page épinglée (barre latérale, recherche, lien) affiche son onglet fixe sans créer d'onglet ordinaire en double ; au démarrage, la première page ouverte n'est jamais une page épinglée ; épingler retire l'onglet ordinaire de la page, désépingler la remet en onglet ordinaire si on la regarde.
- Épingler / désépingler : menu « ⋯ » ou clic droit dans la barre latérale, ou la punaise dans la barre du haut d'une page.

## 2026-10-08 — Épinglées : en haut de la liste « Pages » (v0.38.2)
- Retour sur les onglets fixes de v0.38.1 (ce n'était pas ce que voulait Victor). Une page épinglée reste maintenant TOUT EN HAUT de la liste « Pages » de la barre latérale, avec une petite punaise bleue à droite, séparée des autres pages par un trait. Elle ne reste pas en double dans l'arbre quand elle est à la racine. Plus de section « Épinglées » séparée ni d'onglet fixe.
- Épingler / désépingler : menu « ⋯ » ou clic droit, ou punaise de la barre du haut d'une page. Réglage `pinned_pages` inchangé.

## 2026-10-08 — Épinglées : mêmes lignes que les autres pages, sans séparation (v0.38.3)
- Les pages épinglées en haut de « Pages » utilisent la même ligne que toutes les pages (clic droit complet, bouton ⋯, ajout de sous-page, déplier, glisser-déposer, renommer), plus de trait de séparation. La petite punaise bleue s'affiche après le titre de toute page épinglée, où qu'elle apparaisse.

## 2026-10-08 — Punaise à droite, boutons au survol (v0.38.4)
- La punaise d'une page épinglée est de nouveau tout à droite de la ligne ; au survol elle s'efface et laisse place aux boutons habituels (nouvelle sous-page, ⋯ avec tous les paramètres). Clic droit inchangé.

## 2026-10-08 — Punaise de la couleur des icônes (v0.38.5)
- La punaise des pages épinglées n'est plus bleue : même gris que les autres icônes de la barre latérale (contour, sans remplissage). Dans la barre du haut d'une page, la punaise active est pleine, de la couleur du texte.

## 2026-10-08 — Flèche des titres de section après le texte, au survol (v0.38.6)
- Mon entreprise, Favoris, Récentes, Pages : la petite flèche de repli est maintenant juste après le texte et n'apparaît que quand la souris est sur le titre.

## 2026-10-08 — Restauration de sauvegarde et mises à jour automatiques (v0.39.0)
- Sauvegarde : « Restaurer une sauvegarde… » (Réglages > Général) choisit un fichier `.db`, le vérifie (doit être une base SQLite), le prépare à côté de la base, puis Form redémarre ; au démarrage, AVANT l'ouverture de la base, la base actuelle est mise de côté sous `form.avant-restauration-<secondes>.db` (jamais supprimée) et la sauvegarde prend sa place. Ménage : seules les N dernières sauvegardes automatiques `form-sauvegarde-*.db` du dossier sont gardées (30 par défaut, réglable de 5 à 365) ; rien d'autre n'est jamais supprimé.
- Code Windows nouveau (`src-tauri/src/backup.rs`) : `stage_restore`, `restart_app`, `prune_backups`, `apply_pending_restore` au démarrage. NON COMPILÉ en local (la CI compile) et NON ESSAYÉ sur Windows.
- Mises à jour automatiques : plugin officiel Tauri updater. Au démarrage (après 8 s) puis toutes les 6 h, Form cherche une version plus récente ; un bandeau propose « Installer et redémarrer » (téléchargement avec pourcentage, installation en mode passif). Réglages > Mises à jour : version installée et « Rechercher une mise à jour ». Rien ne s'installe sans clic.
- Où sont les mises à jour : dépôt PUBLIC `nzfhbg95nh-del/form-releases` (installateur .msi et `latest.json`, aucun code, aucune donnée). Le dépôt de code reste privé. L'installateur est signé : Form refuse toute mise à jour dont la signature ne correspond pas à la clé publique intégrée (`tauri.conf.json`). Clé privée : secret `TAURI_SIGNING_PRIVATE_KEY` du dépôt privé + copie locale dans `.cle-mise-a-jour/` (ignorée par git ; À CONSERVER : sans elle, plus aucune mise à jour possible).
- Étape à faire par Victor : créer un jeton GitHub limité au dépôt `form-releases` (droit « Contents : lecture et écriture ») et l'ajouter dans les secrets du dépôt `form` sous le nom `RELEASES_TOKEN` ; tant qu'il manque, la publication publique est ignorée (la fabrication de l'installateur continue de marcher).
- Une version sans le plugin (≤ 0.38.x) ne peut pas se mettre à jour toute seule : un dernier téléchargement manuel de cette version (ou d'une plus récente) est nécessaire, ensuite tout est automatique.
- Tests : 215 (ménage, numéros de version).

## 2026-10-09 — Recettes (v0.40.0)
- Entrée « Recettes » dans la barre latérale : ouvre la base « Recettes » (créée au premier usage, 🍳). Ses pages sont de simples pages avec quelques propriétés : Catégorie (Boissons & cocktails, Plats, Petit plat du midi, Compléments, Desserts, Entrées, Biscuits ; on peut en ajouter), Préparation (min), Cuisson (min), Portions, Note (★), Étiquettes, Source. Trois vues : Galerie (cartes avec la photo en couverture), Par catégorie (tableau groupé), Tableau. La base est « système » comme le courrier et l'agenda : pas dans la liste des pages. Boutons « + Nouvelle recette » et « ✨ Depuis une vidéo ou un texte ».
- Nombre de personnes : bloc « Pour − N + personnes » dans la page. Il recalcule SUR PLACE les quantités de la liste sous le titre « Ingrédients » (200 g → 240 g, 3 œufs → 3,6 œufs ; les lignes sans quantité en début de ligne, comme « sel », ne changent pas ; fractions 1/2, 1 1/2, ½, fourchettes « 2 à 3 » comprises). Ctrl+Z pour revenir. Le choix est retenu (réglage `recipe_people`) : toute nouvelle recette démarre avec ce nombre ; la propriété « Portions » de la recette suit.
- Photo IA : bloc « Générer une photo de la recette avec l'IA » (Gemini, au clic seulement ; seul un texte décrivant le plat est envoyé : nom et 6 ingrédients sans quantités). La photo (réduite à 960 px en JPEG) devient aussi la couverture de la page si elle n'en a pas. « Autre photo », « Retirer », « Utiliser comme couverture ».
- Menu / : section « Cuisine » : « Recette » (nom si la page n'a pas de titre, durées, photo, personnes, ingrédients, étapes, notes), « Photo de recette (IA) », « Nombre de personnes ».
- Depuis une vidéo YouTube : Assistant IA > Texte → recette, champ « lien YouTube ». Gemini regarde et écoute la vidéo (nouvelle commande `gemini_generate_video`, lien YouTube uniquement) et Form ajoute la description publiée sous la vidéo ; la recette est relue et corrigée avant d'être rangée dans « Recettes ». INSTAGRAM / TIKTOK / FACEBOOK / X : impossible (ces sites interdisent la lecture par programme) ; message d'explication et conseil : copier la légende et la coller dans la zone de texte.
- Code Windows nouveau (Rust, non compilé en local, non essayé sur Windows) : `gemini_generate_video`. Non vérifié en vrai : analyse d'une vraie vidéo, génération de photo (peut ne pas être incluse dans le palier gratuit).
- Tests : 232.

## 2026-10-09 — Correctif de la fabrication (v0.40.1)
- La fabrication de la v0.40.0 a échoué à cause d'un seul test (`payments.test.ts`, « remplit le message de relance ») qui a dépassé 5 s sur la machine de GitHub, plus lente que la nôtre ; il passe sur notre poste. Délais de test portés à 30 s. Aucun changement pour l'utilisateur : la v0.40.1 contient exactement les recettes de la v0.40.0. Le tag v0.40.0 n'a donc pas d'installateur.

## 2026-10-09 — Recettes sans photo par l'IA (v0.40.2)
- Plus de génération de photo par l'IA dans les recettes (demande de Victor) : le bloc « Générer une photo… » et l'entrée « Photo de recette (IA) » du menu / sont retirés, ainsi que le code qui envoyait une description du plat à Google. Une nouvelle recette (et la commande / Recette) commence par un emplacement image normal : on y ajoute sa propre photo. La couverture de la page (pour la galerie) se choisit comme pour toute page.
- Le bloc technique `recipephoto` reste enregistré, sans bouton, pour afficher sans erreur une photo déjà enregistrée par la v0.40.0 ou v0.40.1.
- L'IA reste utilisée seulement dans les icônes de page (emojis proposés, dessin d'icône) et dans l'assistant (texte ou lien YouTube vers recette, tâches, lignes de devis), toujours au clic.
- Tests : 231.

## 2026-10-09 — Galerie : la photo de la recette sur sa carte (v0.40.3)
- Dans une galerie (Recettes ou toute autre base), la carte affiche la couverture de la page ; à défaut, la PREMIÈRE IMAGE de la page (la photo que tu as mise dans le bloc image), sinon l'icône. On retrouve ainsi d'un coup d'œil toutes les photos de ses recettes. Le contenu n'est relu que lorsque la page change (mémoire par identifiant et date de modification).
- Les cartes sont alignées en haut (une carte sans étiquette n'était plus centrée en hauteur).
- Tests : 234.

## 2026-10-09 — Recettes : catégories puis galerie, comme l'ancien Notion (v0.41.0)
- Fini le tableau et la vue « Par catégorie » : la page « Recettes » est maintenant la liste des catégories, chacune avec son emoji et le nombre de recettes (🥃 Boissons & Cocktails, 🥘 Plats, 🫕 Petit plat du midi, 🥖 Compléments, 🍩 Desserts, 🥣 Entrée, 🍪 Biscuits, etc…). Un clic ouvre la catégorie : galerie de cartes (photo = couverture, sinon première image de la page, sinon icône) ; un clic sur une carte ouvre la recette ; « Nouvelle recette » dans une catégorie la range directement dedans. « Sans catégorie » apparaît s'il y a des recettes sans catégorie ou dont la catégorie a été supprimée.
- Catégories : « Nouvelle catégorie… » en bas de la liste ; dans une catégorie : cliquer l'emoji pour le changer, cliquer le nom pour le renommer, corbeille pour la supprimer (les recettes passent dans « Sans catégorie », rien n'est supprimé). Stockées comme les choix de la propriété « Catégorie » (emoji ajouté au choix) ; les recettes déjà créées gardent leur catégorie.
- Assistant (texte ou lien YouTube vers recette) : choix de la catégorie avant de créer la page.
- Le reste ne change pas : page de recette avec nombre de personnes qui recalcule les quantités, commande / Recette, « Depuis une vidéo ou un texte ».
- Tests : 237.

## 2026-10-09 — Catégories de recettes plus petites (v0.41.1)
- La liste des catégories est plus compacte : emoji 20 px (au lieu de 28), texte de taille normale (au lieu de grand), lignes moins hautes, nombre de recettes en petit.

## 2026-10-09 — Notes rapides sous les catégories de recettes (v0.41.2)
- Sous la liste des catégories de la page « Recettes » : un espace « Notes rapides » qui est un vrai éditeur de page (texte, listes, cases à cocher, titres, commande /). Enregistré tout seul 0,5 s après la dernière frappe, et aussi si on quitte la page avant. Le texte est gardé dans le contenu de la base « Recettes ».

## 2026-10-09 — Paramètres d'une catégorie de recettes (v0.41.3)
- Clic droit sur une catégorie (ou bouton « ⋯ » au survol) : Renommer (sur place, Entrée pour valider, Échap pour annuler), Changer l'emoji, Monter, Descendre, Supprimer (avec confirmation ; les recettes passent dans « Sans catégorie »). Monter est grisé pour la première, Descendre pour la dernière.
- Le sélecteur d'emoji se ferme maintenant en cliquant à côté (pour tous ses usages).
- Tests : 238.

## 2026-10-09 — Menu de « Sans catégorie » (v0.41.4)
- La ligne « Sans catégorie » a, comme les autres, le clic droit et le bouton « ⋯ » au survol. Son menu : « Ouvrir » et « Ranger les N recettes dans… » (liste des catégories, un clic range toutes ces recettes). Pas de « Supprimer » : ce n'est pas une vraie catégorie, et supprimer les recettes d'un clic serait dangereux (elles se suppriment une par une, avec la corbeille).

## 2026-10-09 — Choix de catégorie, fenêtres qui se ferment, Valider, portions de base (v0.42.0)
- « + Nouvelle recette » (page Recettes) ouvre d'abord « Dans quelle catégorie ? » : liste des catégories, champ « Nouvelle catégorie… » qui la crée automatiquement puis y range la recette (s'il n'y a aucune catégorie, seul ce champ est proposé), ou « Sans catégorie pour l'instant ». Cliquer à côté ferme.
- Cliquer dans le vide ferme enfin les fenêtres ouvertes sur une page (liste des catégories d'une propriété, sélecteur d'emojis...) : la sélection par rectangle de la page capturait le clic ; les voiles de fenêtres (`.fixed`) sont maintenant ignorés.
- Filtres, tris et réglages de vue (toutes les bases, y compris intégrées) : bouton « Valider » qui ferme le panneau ; cliquer à côté le ferme aussi (les changements s'appliquent déjà en direct).
- Recettes : propriétés réduites à « Catégorie » et « Portions de base » (durées, note, étiquettes, source supprimées ; les bases déjà créées sont nettoyées à l'ouverture, les anciennes valeurs restent invisibles dans la page). « Portions de base » = pour combien de personnes la recette est écrite. Le choix « Pour N personnes » adapte les quantités à partir de là SANS modifier cette valeur ; il affiche « Recette écrite pour N personnes » et un bouton « Revenir à N ». Modifier « Portions de base » recale le nombre de personnes du bloc (les quantités écrites correspondent à ce nombre).
- Tests : 239.

## 2026-10-09 — « Source » revient (v0.42.1)
- Les propriétés d'une recette sont : Catégorie, Portions de base et Source (le lien de la recette, juste sous les portions). Durées, note et étiquettes restent retirées.
- Les bases déjà nettoyées par la v0.42.0 retrouvent la colonne « Source » à l'ouverture, avec les liens déjà saisis (ils étaient restés dans les recettes).
- Tests : 240.

## 2026-10-09 — « Sans catégorie » comme les autres lignes, chiffre caché sous le menu (v0.42.2)
- Bug : le nombre de recettes restait affiché derrière les trois points quand le menu d'une ligne était ouvert (la souris quittait la ligne pour aller sur le menu). Le nombre est maintenant caché, et les trois points restent visibles, tant que le menu de cette ligne est ouvert.
- « Sans catégorie » a exactement les mêmes réglages que les autres lignes : Renommer, Changer l'emoji, Monter, Descendre, Supprimer (clic droit ou « ⋯ »). Son nom, son emoji et sa place sont enregistrés dans la base (`recipeList`). Dans sa galerie : emoji et nom modifiables, corbeille. « Supprimer » y met ses recettes à la CORBEILLE (récupérables), après confirmation ; pour une vraie catégorie, « Supprimer » garde les recettes (elles passent dans « Sans catégorie »). « Ranger les N recettes dans… » reste dans son menu.
- Une ligne se déplace parmi toutes les autres, « Sans catégorie » comprise (l'ordre est enregistré pour l'ensemble).
- Tests : 244.

## 2026-10-09 — Lignes de catégories comme les pages, tri des recettes (v0.43.0)
- Les lignes de la liste des catégories se comportent comme celles des pages de la barre latérale : la ligne se surligne, le bouton « ⋯ » (petit, même survol) apparaît à droite, le menu a la même taille et le même style.
- Dans chaque catégorie : menu « Trier par » — nom, note, temps de préparation, difficulté (les recettes sans valeur passent à la fin).
- Trois propriétés reviennent dans les recettes, à remplir sur la page : Note (★ à ★★★★★), Préparation (min), Difficulté (Facile / Moyen / Difficile). Les cartes de la galerie les affichent. Cuisson et étiquettes restent retirées.
- Les bases existantes reçoivent ces propriétés à l'ouverture.
- Tests : 248.

## 2026-10-09 — Bouton « Trier » à la Notion (v0.43.1)
- Dans une catégorie, la liste déroulante est remplacée par un bouton « Trier » (icône flèches) qui ouvre un petit panneau : critère (Nom, Note, Temps de préparation, Difficulté), sens Ascendant / Descendant, bouton Valider. Le bouton prend la couleur d'accent quand un tri est actif, avec une croix pour le retirer.
- La note se trie par défaut du meilleur au moins bon ; les recettes sans valeur restent à la fin dans les deux sens.
- Tests : 249.

## 2026-10-09 — Barre latérale dans le style de Notion (v0.44.0)
- En haut : un logo « F » provisoire (tuile claire, lettre en gras, trait noir, comme celui de Notion) à côté du nom « Form » ; il se change dans `FormLogo` (`AppMenu.tsx`) quand le vrai logo sera prêt.
- Dessous, une rangée de « bulles » rondes : Accueil, Rechercher, Note rapide, Recettes. Seule la bulle de la page ouverte s'élargit et montre son nom ; les autres montrent leur nom en infobulle.
- « Assistant IA » disparaît de la barre latérale (l'assistant reste dans Recettes : « Depuis une vidéo ou un texte »). « Capture rapide » devient « Note rapide ».
- En bas : « Nouvelle page » est un bouton arrondi en forme de pilule, avec un bouton rond à côté pour les autres types (base de données, moodboard, modèles).

## 2026-10-09 — Style Notion plus fidèle : barre latérale aérée, onglets, chemin de la page (v0.44.1)
- Barre latérale plus large et plus aérée comme celle de Notion : lignes plus hautes, texte 15 px, icônes fines de 20 px en gris, emojis des pages plus grands, titres de section discrets (« Récentes », « Pages »), ligne « + Ajouter » sous les pages, bulles et bas arrondi plus grands.
- Onglets plus grands (barre de la couleur de la barre latérale, onglet actif « soulevé » aux coins arrondis, icônes plus grandes).
- Nouveau : le chemin de la page sous les onglets (Page parente / Sous-page / Page), chaque étape est cliquable.
- Tests : 251.

## 2026-10-09 — Style Notion : bonnes proportions et même placement (v0.44.2)
- Correction de la v0.44.1 : tout était trop gros (les captures de Notion sont zoomées). Barre latérale, onglets et chemin de page reprennent des tailles normales (texte 14 px, icônes 16 px, lignes plus compactes).
- Même placement que Notion : la recherche passe à l'extrémité droite de la rangée de bulles ; Corbeille, Réglages et Thème sont dans la liste, sous les pages, sans trait de séparation ; en bas, la pilule « Nouvelle page » avec le bouton rond « nouvelle page » (types : base de données, moodboard, modèles).

## 2026-10-09 — Retour à l'ancien style de la barre latérale (v0.44.3)
- À la demande de Victor, la barre latérale, les onglets et le haut de page retrouvent leur apparence d'avant le style Notion (v0.43.1) : plus de bulles, de pilule, de logo ni de chemin de page.
- Gardé : « Assistant IA » n'est plus dans la barre latérale, et « Capture rapide » s'appelle « Note rapide ».

## 2026-10-09 — Plus d'onglet « Courrier » ou « Agenda » au démarrage (v0.44.4)
- Bug : à l'ouverture, Form ouvrait comme premier onglet la première « page » de la liste, qui pouvait être une base système (Courrier, Agenda, Recettes). Ces bases ne s'ouvrent plus toutes seules : l'onglet du départ est la première vraie page.

## 2026-10-09 — Démarrage sans onglet (v0.44.5)
- Au démarrage, Form s'ouvre sur l'accueil, sans onglet ouvert. Seule exception, comme demandé : la dernière page consultée avant la fermeture est rouverte dans un onglet (l'affichage reste sur l'accueil). Les bases système (Courrier, Agenda, Recettes) ne sont jamais rouvertes toutes seules.

## 2026-10-13 — Cotisations et prévisions (v0.45.0)
- Nouvelle carte « Cotisations (estimation) » dans le tableau de bord : combien mettre de côté sur la période en cours (mois ou trimestre), chiffre d'affaires à déclarer avec la date limite et les jours restants, cumul de l'année après cotisations.
- Réglages > Entreprise : taux total de cotisations (valeur de départ indicative, à vérifier sur autoentrepreneur.urssaf.fr), déclaration mensuelle ou trimestrielle, versement libératoire facultatif. Tant que la case « J'ai vérifié ces taux » n'est pas cochée, la carte prévient que les montants sont indicatifs.
- Les calculs sont dans `src/lib/contributions.ts` (centimes entiers, périodes, dates limites : fin du mois qui suit). Form ne déclare rien : il prépare les chiffres.
- Décidé avec Victor : ne pas faire les dépenses, l'import de relevé bancaire ni l'export comptable (inutiles en micro-entreprise sans comptable). Échéances : à faire ensuite si besoin.
- Tests : 260.

## 2026-10-13 — Échéances de déclaration (v0.46.0)
- Le calendrier d'accueil affiche les prochaines dates limites de déclaration URSSAF (« Déclaration URSSAF : septembre 2026 », pastille orange) : celle de la période qui vient de se terminer, puis les suivantes. Un clic ouvre le tableau de bord (carte « Cotisations »). Elles suivent le réglage mensuel ou trimestriel.
- Notification Windows 3 jours avant la date limite (une seule fois par période), avec le chiffre d'affaires à déclarer. Elle respecte l'interrupteur général des rappels.
- Ces échéances sont calculées, jamais enregistrées : elles n'encombrent ni l'agenda ni les pages.
- Tests : 263.

## 2026-10-25 — Recettes de Klippr dans Form (branche recettes-klippr, pas encore publié)
- Page Recettes : nouveau bouton « 📥 Depuis Klippr » (à côté de « Depuis une vidéo ou un texte »). Il lit un fichier `recettes-klippr.json` exporté par Klippr et crée une vraie page de recette pour chacune dans la base « Recettes » : photo, nombre de portions, ingrédients à cocher (par groupe : « Marinade », « Sauce »…), étapes numérotées, notes avec l'auteur et le temps.
- Rangement : la catégorie de Klippr (mêmes noms que dans Form) devient la propriété « Catégorie » ; la préparation (premier temps lu : « 20 min », « 1 h 30 ») va dans « Préparation (min) » ; l'adresse du post va dans « Source ».
- Sûr : une recette déjà dans Form (même adresse de post, ou même titre sans adresse) n'est jamais réimportée ni écrasée, donc on peut relancer l'import après avoir complété des fiches dans Klippr.
- Code : `src/lib/klippr.ts` (lecture, rubriques, minutes, pages) + `importKlipprRecipes` dans le store. Tests : 272 (9 nouveaux). Pas de migration.
- Fichier prêt : `Bureau\recettes-klippr.json` (81 recettes avec photo, 4,3 Mo). Sauvegarde de la base de Form avant l'essai : `Bureau\form-sauvegarde-avant-recettes-klippr.db`.

## 2026-10-26 — Bibliothèque dans Form, étape 1 : le socle (branche bibliotheque, pas encore publié)
- Le code de Klippr qui travaille en arrière-plan est copié dans `src-tauri/src/biblio/` : scan du dossier de Social Saver, miniatures (dont HEIC), IA locale (CLIP), couleurs, texte des vidéos, corbeille Windows. Les sauvegardes de Klippr ne sont pas reprises : Form a les siennes.
- Les 15 migrations de Klippr deviennent les migrations 7 à 21 de Form (mêmes tables, toutes préfixées `lib_`). Seul changement : la table `settings`, qui existait déjà dans Form (même forme clé/valeur), n'est pas recréée.
- Réglages Tauri : accès aux fichiers de la bibliothèque (miniatures et vidéos) autorisé, moteur d'IA et DirectML.dll ajoutés à l'installateur. Les commandes de la bibliothèque sont enregistrées dans Form.
- Vérifié : compilation, 29 tests Rust, 272 tests TypeScript ; Form démarre, applique les 21 migrations sur la vraie base (18 tables `lib_`), ses 81 recettes sont intactes. Rien de visible dans l'appli à ce stade.
- À savoir : Form va chercher les miniatures et les modèles d'IA dans son propre dossier de données ; ils seront copiés à l'étape 2.

## 2026-10-26 — Bibliothèque dans Form, étape 2 : les données de Klippr (branche bibliotheque, pas encore publié)
- Réglages > nouvel onglet « Bibliothèque » : le bouton « Importer ma bibliothèque Klippr » lit la base de Klippr (jamais modifiée) et copie, table par table, dans celle de Form : blocs, fichiers, collections et sous-collections, types, empreintes de l'IA (images et textes), couleurs, positions de la Carte, texte lu dans les vidéos, liste « à ne plus réimporter », liens. Pas les moodboards ni les recettes de Klippr (Form a les siens). Réglages repris sans écraser ceux de Form : dossier de Social Saver, types déjà créés, version du classement.
- Relançable sans doublon (`INSERT OR IGNORE`). À la fin, un tableau compare le nombre de lignes de chaque table des deux côtés.
- Les miniatures (17 071, 594 Mo) et les modèles d'IA (580 Mo) ont été copiés avec robocopy dans le dossier de données de Form.
- Vérifié sur la vraie base : 10 021 blocs, 17 071 fichiers, 1 761 collections, 21 578 rangements, 17 071 empreintes et couleurs, 10 021 positions, 1 625 textes : tout identique des deux côtés, en 10 secondes. Exemples contrôlés (couleurs, position, empreinte, plus grosses collections). Les 81 recettes de Form sont intactes.
- Sauvegarde avant : `Bureau\form-sauvegarde-avant-etape2.db`. Tests : 279 (7 nouveaux).

## 2026-10-26 — Bibliothèque dans Form, étape 3 : la section et la page « Tout » (branche bibliotheque, pas encore publié)
- Barre latérale : nouvelle section « Bibliothèque », juste sous « Mon entreprise », avec l'entrée « Tout » (elle se replie comme les autres sections).
- Page « Tout » : la grille de Klippr dans Form, sur les vraies données (10 021 blocs) : taille réglable, mode « Organiser », filtres (type d'image, couleur, source, format, date), tirage « Aléatoire », recherche par auteur ou par ce qu'on voit (« 25 sur 10 021 blocs · dont 24 trouvés par ressemblance »), vue détail avec images similaires, rangement dans les collections, corbeille de la bibliothèque. La page se charge à la première ouverture, puis reste en place (position de défilement gardée).
- Code : 53 fichiers copiés dans `src/biblio/` (composants, calculs, stores, avec leurs tests), pour ne pas se mélanger aux fichiers de Form qui portent les mêmes noms. Branché sur la base `form.db`. Les styles `.btn` et `.spin` sont ajoutés à `index.css`.
- Caché pour l'instant (`src/biblio/flags.ts`) : « Voir sur la carte » (étape 4) et « Ajouter à un moodboard » (étape 5).
- Pas encore automatique (étape 6) : le scan du dossier de Social Saver, les miniatures et les calculs de l'IA ne se lancent pas tout seuls ; la bibliothèque affiche ce qui a été copié à l'étape 2.
- Vérifié : compilation, 435 tests, ouverture de la page, ouverture d'une image, recherche. Sauvegarde avant : `Bureau\form-sauvegarde-avant-etape3.db`.

## 2026-10-26 — Bibliothèque dans Form, étape 4 : Collections et Carte (branche bibliotheque, pas encore publié)
- La section « Bibliothèque » a maintenant trois entrées : Tout, Collections, Carte. Collections : tes tableaux (22), sous-tableaux, couvertures, glisser pour réordonner, nom et description. Ouvrir un tableau amène à sa grille ; le bouton retour remonte au tableau parent puis aux Collections ; l'entrée « Collections » reste surlignée tant qu'un tableau est ouvert.
- Carte : tes 10 021 images placées par ressemblance, îlots nommés, zoom, clic pour voir les voisines, mode voyage (4 sauts). Les positions viennent de l'étape 2 (rien n'est recalculé). « Voir sur la carte » (vue détail, tableau) est de retour et ouvre la Carte sur la bonne image.
- Chaque page se monte à sa première ouverture puis reste en place (défilement et position sur la Carte gardés). Code : `LibraryPage.tsx`, `store/nav.ts`, 8 fichiers copiés (dont les tests de la Carte et du voyage).
- Sécurité de l'installateur : la lecture des miniatures par la Carte (`fetch` sur le protocole des fichiers) est ajoutée au réglage CSP (`connect-src`) de Form, et de Klippr. À vérifier avec un vrai installateur (étape 7).
- Vérifié : compilation, 455 tests, Collections, ouverture d'un tableau, Carte, saut du voyage, « Voir sur la carte ». Sauvegarde avant : `Bureau\form-sauvegarde-avant-etape4.db`.

## 2026-10-26 — Bibliothèque dans Form, étape 5 : ajouter aux moodboards de Form (branche bibliotheque, pas encore publié)
- Clic droit sur une ou plusieurs images de la bibliothèque > « Ajouter à un moodboard… » : liste des moodboards de Form + « Nouveau moodboard… ». Dans la vue détail : « Dans : … » (les moodboards qui contiennent déjà une image du bloc, un clic les ouvre), liste « Ajouter à un moodboard… » et « + Nouveau moodboard avec cette image ».
- Chaque image est copiée dans le moodboard comme un glisser-déposer (réduite à 2 400 px, miniature de 512 px, enregistrées dans `board_assets`) : l'original d'abord, sinon la miniature (HEIC, fichier absent). Un carrousel apporte ses images (10 au plus) ; une vidéo apporte son image d'aperçu. Les copies portent une étiquette `biblio:<bloc>|<fichier>` dans leur nom, qui permet de retrouver les moodboards d'une image.
- Placement : à droite de ce qui est déjà sur la toile, en lignes sans chevauchement (au centre d'une toile vide). Un moodboard ouvert est rechargé après l'ajout (`store/boardReload.ts`, clé de la toile dans `App.tsx`).
- Code : `biblio/lib/formBoards.ts` (accès à la base) et `formBoardsPure.ts` (calculs testés), `viewMath.ts` (zoom et cadrage de la Carte). Le code des moodboards de Klippr (toile, tests, store) est supprimé de `src/biblio/`.
- Vérifié : compilation, 428 tests ; dans la vraie fenêtre, une image Pinterest puis un carrousel ajoutés à un moodboard neuf, 3 images bien placées, « Dans : TEST bibliothèque » affiché. Sauvegarde avant : `Bureau\form-sauvegarde-avant-etape5.db`. Le moodboard « TEST bibliothèque » est resté dans Form (à mettre à la corbeille).

## 2026-10-26 — Bibliothèque dans Form, étape 6 : réglages et mise à jour automatique (branche bibliotheque, pas encore publié)
- Réglages > Bibliothèque est maintenant la page de réglages de la bibliothèque : dossier de Social Saver (Choisir…, « Mettre à jour la bibliothèque »), chiffres (blocs, fichiers, miniatures prêtes, à faire, impossibles), interrupteur « Mettre à jour la bibliothèque au démarrage de Form », IA locale (empreintes, modèle de texte, classement par type et son seuil), texte lu dans les vidéos (« Lire le texte des vidéos », « Relire les recettes en détail »), corbeille de la bibliothèque (restaurer, ou « Supprimer définitivement » = Corbeille Windows, même règle que dans Klippr), et en bas « Reprendre ma bibliothèque Klippr » (l'import de l'étape 2).
- Mise à jour automatique : 8 secondes après le lancement de Form (fenêtre principale seulement, si l'interrupteur est activé) : scan du dossier de Social Saver, miniatures, empreintes d'IA, couleurs, texte des nouvelles vidéos, classement. Rien ne se lance s'il n'y a rien de nouveau. Une ligne discrète sous « Bibliothèque » dans la barre latérale (« Lecture du dossier… », « IA : classement… ») pendant le travail.
- Code : `src/biblio/startup.ts`, `components/LibrarySettings.tsx`, `components/LibraryStatus.tsx`, 9 fichiers copiés (corbeille, classement, calculs d'IA) avec leurs tests. `useAi.init(run)` : sans calcul de départ quand on ouvre les réglages avec la mise à jour coupée.
- Vérifié sur la vraie base : au rechargement, la mise à jour automatique s'est lancée (« Lecture du dossier… » puis « IA : classement… ») et annonce « 17 071 fichiers lus, 0 nouveaux, 0 disparus » ; la page de réglages, le texte des vidéos (1 625 lues, 851 avec du texte) et la corbeille (vide) s'affichent. Suppression définitive non testée sur de vrais fichiers (règle de sécurité) ; les tests de `trash.rs` la couvrent. Compilation et 473 tests. Sauvegarde avant : `Bureau\form-sauvegarde-avant-etape6.db`.

## 2026-10-26 — Bibliothèque de Klippr dans Form : prêt à publier (v0.47.0)
- Version 0.47.0 : Recettes de Klippr importables (« 📥 Depuis Klippr »), section « Bibliothèque » (Tout, Collections, Carte), ajout des images aux moodboards de Form, réglages de la bibliothèque (dossier de Social Saver, IA locale, texte des vidéos, corbeille) et mise à jour automatique au démarrage. 15 nouvelles migrations (7 à 21, tables `lib_*`).
- Contrôles avant publication : compilation, 473 tests TypeScript, 29 tests Rust, construction de production réussie.
- Attention : une base qui a reçu les migrations 7 à 21 ne s'ouvre plus avec une version antérieure à 0.47.0 (la liste des migrations connues doit contenir toutes celles déjà appliquées). Installer la 0.47.0 avant de rouvrir un ancien Form.
- À vérifier avec le vrai installateur : lecture des miniatures par la Carte (réglage CSP `connect-src`), mise à jour automatique, DirectML.dll dans l'installateur.

## 2026-10-26 — v0.47.1 : correctifs de fabrication (la v0.47.0 n'a pas d'installateur)
- La fabrication de la v0.47.0 a échoué : les modules Tauri côté interface (npm) et côté Rust n'étaient plus aux mêmes versions (`tauri build` refuse). Les modules npm `plugin-fs`, `plugin-sql`, `plugin-notification` et `plugin-updater` sont alignés sur les versions Rust (2.7.1, 2.6.0, 2.7.0, 2.14.0).
- Trouvé avant la nouvelle fabrication, en lançant un vrai programme de production en local : « migration 7 was previously applied but has been modified ». Les migrations 7 à 21 avaient été enregistrées dans la base avec des fins de ligne LF, alors que Git sous Windows réécrit les fichiers en CRLF (l'empreinte change). Ajout de `.gitattributes` : `src-tauri/migrations/*_biblio_*.sql text eol=lf` (poste de Victor et GitHub). Les migrations 1 à 6 restent comme avant (CRLF).
- La v0.47.1 contient exactement les nouveautés de la v0.47.0.

## 2026-10-26 — Note rapide retirée (branche correctif/sans-note-rapide, pas encore publié)
- À la demande de Victor, la fonction « Note rapide » disparaît : plus de ligne « Note rapide » dans la barre latérale, plus de fenêtre de saisie, plus de raccourci Ctrl+Alt+N (ni dans l'appli, ni global sous Windows), plus de page « Boîte de réception » créée automatiquement. Le plugin de raccourci global est retiré de la partie Windows.
- Gardé : le modèle de page « Note rapide » (menu « Nouvelle page > modèles »), qui est un simple modèle. Les pages déjà créées (par exemple « Boîte de réception ») restent dans la base ; elles se retirent par la corbeille de Form.
- Compilation, 471 tests (2 tests de l'ancienne capture retirés), vérification Rust.

## 2026-10-26 — Courrier retiré (pas encore publié)
- À la demande de Victor, la fonction « Courrier » disparaît : plus de ligne « Courrier » dans la barre latérale, plus d'onglet « Courrier » dans les Réglages, plus de bouton « Relever le courrier », plus de relève automatique ni de notification de nouveau courrier. Côté Windows, la lecture de la messagerie (IMAP) et ses trois modules sont retirés.
- Gardé : les bases « Courrier » déjà créées restent dans les données (cachées de l'accueil comme avant) ; les anciens réglages de messagerie restent inertes dans la base. Le bouton « Ouvrir dans ma messagerie » des relances de paiement n'a rien à voir et reste.
- Compilation, 463 tests, vérification Rust : OK.

## 2026-10-26 — Atelier : Recettes en galerie, page Moodboards, ordre au hasard (pas encore publié)
- Recettes : plus de boutons « Depuis Klippr » ni « Depuis une vidéo ou un texte ». La page montre d'abord toutes les recettes en cartes (photo haute, titre, durée), avec un bouton « Catégorie » à cases à cocher (nombre de recettes), le tri (nom, note, temps, difficulté, date d'ajout) et une recherche sans accents. La liste des catégories passe dans la fenêtre « Gérer les catégories… » (renommer, emoji, ordre, suppression, ajout). Tests : `filterRecipes`, tri par date d'ajout.
- Bibliothèque : nouvelle page « Moodboards » (barre latérale, entre Collections et Carte). Elle liste les moodboards de Form, y compris ceux posés dans une page avec `/moodboard` (mêmes objets, aucune copie) : aperçu de trois images, nombre d'images, date, page d'origine, renommer, mise à la corbeille de Form, « Nouveau moodboard ». Un clic ouvre le moodboard dans l'éditeur de Form. Tests : `listBoards`.
- Bibliothèque > Tout : les images sont dans un nouvel ordre au hasard à chaque ouverture de la page (clic sur « Tout » dans la barre latérale, ou lancement de l'appli). Une recherche garde son ordre de pertinence, un tableau ouvert son ordre ; le bouton « Aléatoire » à la main reste prioritaire. Tests : `withOpeningShuffle`.
- Données : la base « Courrier » et les pages « Boîte de réception » ont été mises à la corbeille de Form (sauvegardes sur le Bureau : avant-boite-reception, avant-courrier, avant-atelier).
- Compilation, 473 tests : OK.

## 2026-10-26 — Menu « ⋯ » sur les listes (pas encore publié)
- Nouveau composant `RowMenu` (colonne « ⋯ » à droite d'une ligne de tableau, visible au survol, sans ouvrir la ligne). Branché sur : Devis (Ouvrir, Dupliquer, statuts pour un devis envoyé, Supprimer), Factures (Ouvrir, Créer un avoir, Supprimer), Clients (Ouvrir, Supprimer), Tarifs (Ouvrir, Supprimer) et le Livre des recettes (Ouvrir la facture, Supprimer le paiement).
- Règles gardées : « Supprimer » est grisé pour un devis numéroté et pour une facture émise (la facture se corrige par un avoir) ; un brouillon supprimé est effacé pour de bon (confirmation) ; un client avec des documents ne se supprime pas (message d'explication). Les erreurs s'affichent dans un message en bas de l'écran.
- Compilation, 473 tests : OK.

## 2026-10-26 — Barre latérale réglable, Carte plus rapide à ouvrir (pas encore publié)
- Barre latérale : on tire son bord droit pour l'agrandir ou la rétrécir (de 200 à 520 px) ; la largeur est retenue ; double-clic sur le bord = taille de départ (256 px).
- Carte : le temps d'ouverture venait de la lecture des 17 071 empreintes d'images (46,6 Mo de texte à passer de la base à l'écran, d'un seul bloc). Elles sont maintenant lues par paquets de 2 000 (l'écran garde la main entre deux paquets) et surtout lues en arrière-plan 3 secondes après le lancement de Form : à l'ouverture de la Carte, elles sont déjà prêtes. Une lecture ratée n'est plus gardée en mémoire (la suivante réessaie). Même gain pour la recherche par contenu.
- Non mesuré à l'écran : à confirmer sur le vrai usage (première ouverture de la Carte après un lancement).
- Compilation, 473 tests : OK.

## 2026-10-26 — « Ranger dans… » : les collections qui contiennent déjà l'image (pas encore publié)
- Dans le choix de collection (vue détail, clic droit, sélection), les collections qui contiennent déjà l'image (ou une partie de la sélection) passent tout en haut, sous le titre « Déjà enregistrée dans », avec une coche et « Déjà enregistrée » (ou « 2 sur 5 déjà dedans » pour une sélection). Elles ne sont pas répétées plus bas ; dans une recherche, elles passent aussi en premier. Les sous-tableaux s'affichent avec leur chemin.
- Nouvelle lecture `loadCollectionCounts` (un seul appel, par paquets de 500 images). Tests : `savedCollections`, `savedNote`.
- Compilation, 477 tests : OK.

## 2026-10-26 — Réglages : retraits et bouton Social Saver provisoire (pas encore publié)
- Retiré des réglages de la bibliothèque : « Texte lu dans les vidéos » (les deux boutons) et « Reprendre ma bibliothèque Klippr » (composant `LibraryImport` supprimé ; le code d'import reste en réserve). Retiré : le texte « IA : classement… » sous « Bibliothèque ».
- Provisoire : un bloc « Social Saver » avec un bouton « Ouvrir Social Saver » (commande Windows `social_saver_open`, qui lance `Bureau\Social Saver\Social Saver.exe` sans rien modifier). Victor veut en réalité que Social Saver (et NoMoreDuplicates) soient intégrés dans Form : sources introuvables sur le Bureau (seulement les .exe), plan à valider avec lui.
- Compilation, 477 tests, vérification Rust : OK.

## 2026-10-26 — Doublons dans les réglages de la bibliothèque (pas encore publié)
- Refonte de NoMoreDuplicates dans Form (Paramètres de la bibliothèque > Doublons > « Chercher les doublons »). Partie Windows (`biblio/dupes.rs`, commande `dupes_scan`, lecture seule) : les fichiers de même taille sont lus en entier et comparés par empreinte SHA-256 (identiques) ; pour les quasi identiques, une empreinte visuelle de 64 bits (dHash : miniature réduite à 9 × 8 gris) est calculée sur les miniatures et deux images sont réunies si elles diffèrent d'au plus N bits (Stricte 2, Normale 5, Large 8). Images plates ignorées. Calcul en parallèle, avec la progression.
- Page « Doublons » : modes « Identiques seulement » / « Identiques + quasi identiques (recommandé) » (retenus), groupes classés par place gagnée, images côte à côte (dimensions, poids, date, origine). La meilleure (la plus grande, puis la plus lourde, puis la plus ancienne) est gardée d'office ; un clic bascule « Garder » / « À supprimer » (un groupe garde toujours au moins une image) ; « Ce ne sont pas des doublons » masque un groupe. Un carrousel (bloc de plusieurs fichiers) est toujours gardé : on ne le supprime pas d'ici.
- Suppression : seulement après confirmation, par la suppression définitive existante (fichiers dans la Corbeille Windows, jamais d'effacement direct, image oubliée de la bibliothèque et mise sur la liste « à ne plus réimporter »).
- Sur la vraie bibliothèque : 17 071 fichiers, dont 557 de même taille qu'un autre (donc peu de lecture à faire pour les identiques). Pas encore lancée dans l'appli.
- Tests : 5 tests Rust (empreinte, regroupement, fichiers identiques), 14 tests de logique (choix de la meilleure, suppression sûre, classement). Compilation, 487 tests : OK.

## 2026-10-26 — Télécharger mes enregistrements : Social Saver intégré à Form (pas encore publié)
- Social Saver était une petite fenêtre autour de gallery-dl (lu dans son .exe, en lecture seule). Form fait maintenant la même chose (Paramètres de la bibliothèque > « Télécharger mes enregistrements »), sans y toucher : Social Saver reste intact sur le Bureau.
- Partie Windows (`biblio/saver.rs`, commandes `saver_start`, `saver_stop`, `saver_defaults`, `saver_file_age_days`) : lance gallery-dl sans fenêtre, avec exactement les réglages de Social Saver (relus dans son code) : `base-directory` = dossier de la bibliothèque, `archive` = `_archive.sqlite3`, pauses 2–5 s entre requêtes et 0,5–1,5 s entre fichiers, 4 essais ; Instagram `instagram\{username}\{date:%Y%m%d}_{shortcode}_{num:>02}.{extension}` (vidéos comprises), URL `instagram.com/<pseudo>/saved/` ; Pinterest `pinterest\{propriétaire}\{board}\{id}.{extension}`. Un site après l'autre, avec son fichier cookies.txt. Bouton « Arrêter » (les fichiers reçus restent ; on reprend au prochain lancement). Messages en direct, comptage « N nouveaux, M déjà présents ».
- Écran (`SaverSection`) : cases Instagram / Pinterest, pseudo, lien du profil, fichiers cookies (avec avertissement s'ils ont plus de 3 jours ou sont introuvables), journal en direct. Au premier affichage, préremplissage depuis `Social Saver\settings.json` et les fichiers de cookies rangés dans son dossier. À la fin, si de nouveaux fichiers sont arrivés, la bibliothèque se met à jour toute seule. Le bouton provisoire « Ouvrir Social Saver » est retiré.
- gallery-dl : version officielle 2026.10.26 (gdl-org/builds, `gallery-dl_windows.exe`, 23 360 594 octets, SHA-256 73ab3f3d…19d0, `--version` : 1.32.18). Copie locale dans `src-tauri/resources/` (ignorée par Git) ; la fabrication de l'installateur (`release.yml`) la télécharge et vérifie l'empreinte avant de construire ; elle est ajoutée aux ressources de l'installateur (`tauri.conf.json`).
- Règle `Save images` : Form écrit désormais les nouveaux fichiers téléchargés dans ce dossier (comme Social Saver), voulu par Victor ; rien n'est déplacé, renommé ni modifié ; `_archive.sqlite3` est utilisé comme par Social Saver (liste des fichiers déjà reçus).
- Tests : 2 tests Rust (réglages identiques à Social Saver, lecture des lignes), 6 tests de logique (adresses, ce qui manque, avertissement cookies). Compilation, 493 tests : OK. Aucun téléchargement réel lancé (comptes de Victor) : à essayer d'abord sur un petit tableau Pinterest.

## 2026-10-26 — Aide aux cookies, panneaux de filtres qui ne se coupent plus (pas encore publié)
- « Télécharger mes enregistrements » : encadré d'aide en haut (extension « Get cookies.txt LOCALLY », étapes d'export des cookies Instagram et Pinterest, noms des fichiers).
- Bibliothèque : les panneaux de filtres (Date, Couleur, Type d'image, Source, Format) sont posés en position fixe sous leur bouton et restent dans la fenêtre (décalés vers la gauche près du bord, rétrécis dans une petite fenêtre, hauteur limitée avec défilement).

## 2026-10-26 — Moodboard : menu « Ajouter » (clic droit, Maj+A), texte, formes, images d'un lien (pas encore publié)
- Clic droit sur la toile (ou **Maj+A**, comme dans Blender, à l'endroit de la souris) : « Ajouter » déplie : Image… (fichiers de l'ordinateur), Depuis un lien Pinterest / Instagram…, Texte, Note, Forme (Rectangle, Rond, Ligne, Flèche), Couleur…, Lien (adresse)…. L'élément est posé à l'endroit du clic.
- Nouveaux éléments de toile : `text` (texte libre sans fond, double-clic pour modifier, taille des lettres) et `shape` (rectangle, rond, ligne, flèche ; contour ou remplie, épaisseur du trait, couleur ; « retourner » change la diagonale d'une ligne ou flèche). Ils se déplacent, se redimensionnent, se groupent et se copient comme le reste ; les anciens moodboards ne changent pas. Le menu d'un élément sélectionné propose couleur, remplie/contour, trait plus épais/fin, lettres plus grandes/petites.
- Images d'un lien : tableau Pinterest, épingle Pinterest ou post Instagram (profil entier et vidéos refusés avec une explication). Partie Windows (`link_fetch`, `link_cleanup` dans `saver.rs`) : gallery-dl télécharge dans un dossier TEMPORAIRE de Form (pas dans la bibliothèque, pas de liste d'archive, sans vidéos, mêmes pauses que Social Saver, au plus 100 images), Form lit les images, les réduit et les pose en mosaïque sur la toile, puis efface le dossier temporaire (suppression limitée au dossier `link-import`). Cookies repris des réglages de « Télécharger mes enregistrements » (obligatoires pour Instagram). Bouton « Arrêter » pendant le téléchargement.
- Tests : logique des liens (`classifyLink`, `imageTypeOf`, `importMessage`), nouveaux éléments (`makeText`, `makeShape`, `arrowHead`), réglages d'import de gallery-dl. Compilation, 503 tests, vérification Rust : OK. Pas d'essai réel sur Instagram (compte de Victor).

## 2026-10-26 — Moodboard façon Illustrator : texte, sélection et poignées (pas encore publié)
- Texte : outil Texte (touche T ou palette d'outils à gauche) — un clic crée un « texte de point » qui s'agrandit en tapant ; un glisser crée une « zone de texte » (largeur fixe, retour à la ligne automatique, hauteur ajustée). Frappe sur place avec la boîte qui suit le texte ; Échap ou un clic à côté valide ; un texte resté vide disparaît ; double-clic pour modifier. Panneau « Caractère » au-dessus du texte sélectionné : police (9 polices), taille, gras, italique, alignement, couleur, interlignage, espacement des lettres. Tirer un coin d'un texte de point agrandit ses lettres ; tirer le côté d'une zone de texte change seulement sa largeur. Logique pure dans `lib/boardText.ts` (mesure, retour à la ligne, ajustement, redimensionnement) avec tests.
- Sélection comme Illustrator : 8 poignées (coins et côtés) ; Maj garde les proportions, Alt agrandit depuis le centre ; Alt + glisser déplace une copie ; Maj + glisser bloque le déplacement horizontalement ou verticalement ; Ctrl+] / Ctrl+[ avancent ou reculent d'un cran (Ctrl+Maj pour tout devant / tout derrière) ; palette d'outils : Sélection (V), Texte (T), Main (H ou Espace). Alt ne déplace plus la toile (il sert à dupliquer). Un agrandissement par un coin est maintenant libre (une image se déforme sans Maj), comme dans Illustrator ; un texte de point garde toujours ses proportions. Logique pure (`resizeScale`, `handlePoint`, `bringForward`, `sendBackward`) testée.
- Reste du plan : rotation (tirer à l'extérieur d'un coin) et guides intelligents (étape C), en attente de l'accord de Victor.
- Compilation, 526 tests : OK.

## 2026-10-26 — Moodboard : rotation et guides intelligents (pas encore publié)
- Rotation : un angle `rot` (en degrés) par élément. On tire juste à l'extérieur d'un coin du cadre de sélection (curseur en arc) : l'élément seul tourne sur lui-même, une sélection de plusieurs éléments tourne autour de son centre commun ; Maj arrondit de 15° en 15° ; l'angle s'affiche pendant la rotation. Le cadre de sélection et les 8 poignées tournent avec un élément seul, et le redimensionnement se fait dans son propre repère (`resizeRotated`). La sélection au rectangle et le clic tiennent compte de la rotation (`itemBounds`, `hitTest`). Les anciens moodboards ne changent pas.
- Guides intelligents : en déplaçant, un bord ou le centre qui s'approche (à 6 pixels d'écran) d'un bord ou du centre d'un autre élément s'y colle, et un trait rose relie les deux (`snapMove`). Ctrl désactive l'aimantation ; avec Maj (déplacement bloqué sur un axe), l'axe bloqué n'est pas touché.
- Tests : rotation d'un point, limites d'un élément tourné, clic sur un élément tourné, rotation de groupe, angle entre 0 et 360, pas de 15°, redimensionnement d'un élément tourné, aimantation (bords, centres, seuil, trait). Compilation, 537 tests : OK.
- Limites connues : un groupe de plusieurs éléments tournés se redimensionne en agrandissant leur position et leur taille (sans déformation exacte comme Illustrator) ; l'aimantation ne joue que pendant le déplacement, pas pendant le redimensionnement.

## 2026-10-26 — Image d'une nouvelle recette, panneau du texte en bas à droite, vraie vérification des types (pas encore publié)
- Recettes : la fenêtre « Nouvelle recette » propose une zone « Image de la recette (facultatif) » : « Depuis mon ordinateur… » ou « Depuis ma bibliothèque… » (grille de mes images avec recherche : auteur, tableau, texte lu). L'image choisie (avec aperçu et croix pour la retirer) devient la couverture de la fiche et la photo de la carte dans la galerie. Elle est copiée, réduite à 1 600 px et enregistrée en JPEG (`coverFromBlob`) ; le fichier de la bibliothèque n'est ni déplacé ni modifié. Sans image choisie : comme avant.
- Toutes les pages : « Changer la couverture » propose aussi « Depuis ma bibliothèque… » (`LibraryImagePicker`, `libraryCover`, `pickableBlocks` testé).
- Moodboard : le panneau des réglages du texte est une colonne en bas à droite (la palette de couleurs reste en haut à droite).
- Vérification des types : `npx tsc --noEmit` à la racine ne contrôle rien ici (le projet utilise des références) ; la vraie commande est `npx tsc -b` (celle de `npm run build`). Passée sur tout le code actuel : aucune erreur. Les anciennes vérifications de cette journée à la racine ne comptaient donc pas ; elles sont refaites avec `tsc -b`.
- Compilation (`tsc -b`), 540 tests : OK.

## 2026-10-26 — v0.47.2 préparée (pas encore envoyée)
- Version 0.47.2 (package.json, tauri.conf.json, Cargo.toml, Cargo.lock). Aucune nouvelle migration de base de données.
- Contenu : retrait de la Note rapide, du Courrier et des boutons « Depuis Klippr » / « Depuis une vidéo ou un texte » ; Recettes en galerie (filtre par catégorie, tri, recherche, « Gérer les catégories ») et image choisie à la création d'une recette ; page Moodboards dans la Bibliothèque ; « Tout » dans un ordre au hasard ; Carte plus rapide à ouvrir (empreintes lues par paquets et préchargées) ; « Ranger dans… » avec les collections déjà enregistrées en haut ; menu « ⋯ » sur les devis, factures, clients, tarifs et le livre des recettes ; barre latérale réglable ; Doublons (identiques et quasi identiques, Corbeille Windows) ; Télécharger mes enregistrements (Instagram et Pinterest, gallery-dl inclus) ; moodboard : menu « Ajouter » (clic droit, Maj+A), texte façon Illustrator, formes, images d'un lien Pinterest ou Instagram, 8 poignées, rotation, guides intelligents ; panneaux de filtres qui ne se coupent plus ; retraits dans les réglages (texte lu dans les vidéos, import Klippr).
- À la fabrication : `release.yml` télécharge gallery-dl 2026.10.26 et vérifie son empreinte SHA-256 avant de construire l'installateur. Mise à jour automatique : le secret `RELEASES_TOKEN` est en place (première version publiée aussi dans le dépôt public `form-releases`).
- Vérifié avant l'envoi : `npm run build` (types + interface) sans erreur, 540 tests, tests de la partie Windows.

## 2026-10-26 — Moodboard : fond « Cases » (après la v0.47.2, pas encore publié)
- Nouveau fond par défaut : des cases de 160 unités dont chaque côté est tracé au milieu, avec un vide à chaque coin, en gris très discret (clair ou sombre selon le fond). Les traits restent fins (1 pixel) quel que soit le zoom ; le motif disparaît quand les cases deviennent trop petites. Le bouton du fond fait défiler Cases, Grille et Uni. Les anciens points n'existent plus : un moodboard qui les avait passe en « Cases ». Tests : dessin de la case, fond d'un nouveau moodboard, conversion des anciens points. `tsc -b` et 542 tests : OK.
- Correction demandée par Victor : les petits points redeviennent le fond par défaut, en plus clair (11 % d'opacité au lieu de 20 à 22 %). « Cases » reste un choix de plus (le bouton du fond fait défiler Points, Cases, Grille, Uni) ; plus de conversion des anciens points en cases. `tsc -b` et 542 tests : OK.
- Fonds du moodboard réduits, à la demande de Victor, à « Points » (plus clairs) et « Uni » : la grille et les cases sont retirées (le dessin des cases aussi). Un ancien moodboard enregistré avec la grille ou les cases repasse en petits points ; « Uni » est gardé. `tsc -b` et 542 tests : OK.

## 2026-10-26 — Moodboards : choisir l'image de couverture (après la v0.47.2, pas encore publié)
- Page Moodboards de la bibliothèque : « ⋯ » > « Choisir l'image de couverture… » ouvre les images du moodboard ; l'image choisie passe en grand à gauche de l'aperçu de la carte, les deux plus récentes complètent ; « Revenir aux images les plus récentes » retire le choix. Dans l'éditeur : clic droit sur une image > « Image de couverture du moodboard ».
- Retenu dans les propriétés du moodboard (`coverAsset`, identifiant de l'image), sans toucher au contenu de la toile ; `coverAssetOf`, `withCoverAsset`, `listBoards` testés. `tsc -b` et 545 tests : OK.
- Les moodboards ne s'affichent plus dans la liste « Pages » de la barre latérale (premier niveau ni sous-pages) : ils vivent dans Bibliothèque > Moodboards, à la demande de Victor. Ils restent des pages en base (un `/moodboard` dans une page, la recherche, les favoris et les récentes continuent de les trouver). `tsc -b` et 545 tests : OK.
- Les moodboards ne figurent plus non plus parmi les « Pages récentes » de l'accueil ni dans « Récentes » de la barre latérale (`recentPages`, test ajouté). `tsc -b` et 546 tests : OK.

## 2026-10-26 — Cohérence et fluidité : audit puis premières corrections (après la v0.47.2, pas encore publié)
- Audit fait en regardant la fenêtre de l'atelier (accueil, recettes, bibliothèque, moodboards, carte, entreprise, réglages ; clair et sombre). Trouvé : onglet « Recettes » qui restait affiché sur tous les écrans ; titres de pages de tailles différentes ; bouton « Nouvelle collection » en bouton secondaire alors que les autres « Nouveau… » sont en bouton principal ; « Paramètres » et « Réglages » mélangés ; barre d'outils du moodboard trop chargée (Images, Note, Couleur, Lien en double de « Ajouter ») et zoom « 100 % » affiché deux fois ; confirmations en petites boîtes grises de Windows. Aussi constaté : deux fenêtres Form ouvertes en même temps (l'appli installée v0.47.1 et l'atelier), source de confusion sur ce qui est « nouveau ».
- Corrigé : l'onglet actif porte le nom de l'écran (Accueil, Devis, Tout, Moodboards, Carte…) ; page Moodboards avec le même en-tête que Collections et Tout ; boutons « Nouveau… » tous en bouton principal ; titres de grande taille et en gras pour Recettes, Corbeille, Doublons et Réglages de la bibliothèque ; vocabulaire « Réglages » partout ; moodboard : bouton « Ajouter » (menu de la toile) à la place de Images/Note/Couleur/Lien, zoom en un seul endroit ; 24 confirmations remplacées par une fenêtre de confirmation de Form (`askConfirm`, `ConfirmHost`) : bouton rouge nommé d'après l'action pour une suppression, focus sur « Annuler » pour ne rien supprimer par un Entrée distrait, Échap pour annuler.
- Tests : `viewTitle`, `askConfirm` / `confirmStyle`. `tsc -b` et 555 tests : OK.
- Non vérifié à l'écran : l'aspect de la fenêtre de confirmation (le test cliquait sur une vraie suppression, refusé) ; à essayer par Victor, par exemple Tarifs > ⋯ > Supprimer puis Annuler.

## 2026-10-26 — Fluidité : états vides, chargements, retours d'action, clavier (après la v0.47.2, pas encore publié)
- Nouveaux composants `EmptyState` (icône, phrase, aide et bouton qui règle le problème) et `LoadingState` (petit rond qui tourne et un mot). Appliqués : Clients, Tarifs, Devis, Factures, Moodboards, Collections, Tout (bibliothèque vide, aucun résultat avec « Tout effacer »). Les chargements « Collections » et « Tout » affichent « Chargement… » au lieu d'une zone vide.
- Retours d'action : les actions du menu « ⋯ » confirment par un message en bas (brouillon supprimé, client supprimé, tarif supprimé, paiement supprimé, avoir créé, devis marqué accepté / refusé / remis en « envoyé ») ; les erreurs s'affichaient déjà.
- Clavier : un cadre de couleur sur ce qui a le focus (Tab, flèches) pour les boutons, liens, menus et listes ; la souris ne le déclenche pas.
- Constaté : l'appli installée v0.47.1 propose déjà « Une nouvelle version de Form est disponible : 0.47.2 — Installer et redémarrer » (le flux de mise à jour automatique fonctionne). `tsc -b` et 555 tests : OK.
- Pas encore mesuré : les temps d'ouverture de la Carte et de « Tout » (la fenêtre de l'atelier n'était pas au premier plan).

## 2026-10-26 — Deuxième passe : cohérence et fenêtre étroite (après la v0.47.2, pas encore publié)
- Vérifié à l'écran dans la fenêtre de l'atelier (taille moyenne et la plus étroite possible, clair et sombre) : Accueil, Recettes, Tableau de bord, Clients, Devis, Factures, Paiements, Réglages, Tout, Collections, Moodboards, Carte.
- Corrigé : les boutons ne se coupent plus sur deux lignes (« + Nouveau client », « + Nouvelle collection » ; `.btn`, boutons principaux et secondaires) ; menus déroulants des filtres Devis et Factures assez larges pour lire « Tous les types » (la ligne passe à la suivante au lieu de les écraser) ; onglets de Réglages et de Paiements sur une seule ligne, qui défilent sur le côté s'il manque de la place ; cartes du tableau de bord sur 2 colonnes puis 1 quand la fenêtre est étroite ; même marge haute sur Paiements que sur les autres pages ; un seul champ de recherche (`SearchInput`, loupe à gauche) pour Clients, Tarifs, Recettes et Collections ; la flèche d'une section repliée de la barre latérale (« Mon entreprise », « Bibliothèque ») reste visible ; repli automatique de la barre latérale dans une fenêtre de moins de 760 pixels (reprise de sa place quand la fenêtre s'élargit, sans être retenu pour le prochain lancement).
- Mesuré : la Carte s'ouvre en moins d'une seconde (la disposition) et ses images se remplissent en 1 à 2 secondes ; « Tout » s'affiche en moins de 3 secondes. Le mode sombre est correct sur Clients, Factures, Réglages, Recettes, Moodboards, Carte.
- Constaté, non modifié : la fenêtre ne peut pas être réduite sous environ 800 pixels de large ; une page vide (liste sans élément) garde à la fois le bouton « Nouveau… » en haut et celui de l'état vide (voulu : le bouton du haut reste au même endroit).
- `tsc -b` et 555 tests : OK.

## 2026-10-26 — Recettes pleine largeur, icônes pour le voyage de la Carte (après la v0.47.2, pas encore publié)
- La page Recettes prend la même largeur que « Tout » de la Bibliothèque (marges `px-6`), sans barre de défilement horizontale.
- Les 4 boutons du voyage de la Carte (même, différent, couleurs, surprends-moi) sont de simples icônes ; le nom reste en infobulle.

## 2026-10-26 — Onglets pour les écrans, clic droit sur les onglets (après la v0.47.2, pas encore publié)
- Clic droit sur Accueil, Tableau de bord, Clients, Tarifs, Devis, Factures, Paiements, Tout, Collections, Moodboards ou Carte : « Ouvrir dans un nouvel onglet » (vrai onglet en haut, pas une page).
- Clic droit sur un onglet : menu de la page (favori, épingler, renommer, dupliquer, déplacer, corbeille, fermer l'onglet) ; pour un écran : « Fermer l'onglet ».
- Notes rapides des Recettes remontées en haut de la page.

## 2026-10-26 — Sauvegarde automatique par défaut ; nettoyage de Klippr (après la v0.47.2, pas encore publié)
- Constat : aucun dossier de sauvegarde n'était choisi, donc aucune sauvegarde automatique ne tournait. Désormais, sans dossier choisi, Form sauvegarde chaque jour dans « Documents\Form sauvegardes » (30 gardées, modifiable dans les Réglages). Nouvelle commande Rust `default_backup_dir`.
- Vérifié avant nettoyage : la bibliothèque de Form est identique à celle de Klippr (10 020 blocs, 17 070 fichiers — 1 de moins = l'image supprimée définitivement —, 1 761 collections, 81 recettes dans les pages de Form, miniatures et modèles copiés).
- Données de Klippr (base, 5 sauvegardes, miniatures, modèles, cache) et installateur .msi envoyés à la Corbeille Windows (récupérables). Dossiers regénérables du dépôt (node_modules, dist, target) effacés.

## 2026-10-26 — Moodboard : panneaux Caractère et Paragraphe façon Illustrator (après la v0.47.2, pas encore publié)
- Panneau Caractère (en bas à droite, quand un texte est sélectionné) : police, style (Fin, Normal, Demi-gras, Gras, Noir) + italique, taille, interlignage, approche (‰), échelles horizontale et verticale, décalage de la ligne de base, rotation du texte, majuscules (TT), petites capitales (Tt), exposant, indice, souligné, barré, couleur. Unités en points (pt).
- Panneau Paragraphe : alignement (gauche, centre, droite, justifié), listes à puces et numérotées, retraits gauche/droit/première ligne, espace avant/après, coupure des mots avec trait d'union (règle simple du français).
- Chaque ligne est maintenant posée par Form lui-même (même découpage que le calcul de la boîte) : retraits, puces et justification sont exacts. Pendant la frappe, retraits et espaces entre paragraphes sont mis de côté.
- Pas fait : rotation de chaque lettre (seul le texte entier tourne) ; les réglages s'appliquent à tout le texte, pas à une partie sélectionnée.
- Tests : 563 (8 nouveaux sur la mise en page).

## 2026-10-26 — Moodboard : panneau Aligner façon Illustrator (après la v0.47.2, pas encore publié)
- Bouton « Aligner » dans la barre du moodboard : panneau à gauche. « Aligner sur » : la sélection, l'écran (partie visible de la toile) ou un objet clé (le dernier sélectionné, qui ne bouge pas). 6 alignements, 6 répartitions d'objets (3 éléments ou plus), répartition des espaces à l'horizontale ou à la verticale, avec un espace imposé en pt (vide = égal).
- Les éléments tournés s'alignent par leur encombrement réel (le menu clic droit « Aligner » en profite aussi).
- Tests : 571.

## 2026-10-26 — Moodboard : outil Forme, panneau Forme et contour, Disposition dans le clic droit (après la v0.47.2, pas encore publié)
- Outil Forme (touche M, ou le bouton carré sous le texte) : on dessine en glissant (Maj : carré ou cercle) ; un clic pose une forme de taille normale. Formes : rectangle, rectangle arrondi, rond, polygone, étoile, flèche. L'outil repasse sur la sélection après chaque dessin.
- Panneau « Forme et contour » (en bas à droite) : forme, couleur de remplissage (ou « Aucun »), couleur du contour, épaisseur (pt, 0 = sans contour), trait (plein, tirets, pointillés), opacité, coins arrondis, côtés du polygone, branches et creux de l'étoile. Les réglages valent aussi pour les prochaines formes. Les anciennes formes (« remplie ») sont reprises telles quelles.
- Clic droit sur une forme : palettes « Contour » et « Remplissage » séparées.
- Clic droit : « Disposition » (se déplie) regroupe premier plan, avancer, reculer, arrière-plan.
- Tests : 578. Pas fait : la Plume (Bézier), prévue en dernier.
- (suite) Retiré du clic droit : palettes Contour/Remplissage, « Remplie / contour seulement », « Trait plus épais/fin » (tout est dans le panneau Forme et contour). Le cadre de sélection d'une étoile ou d'un polygone colle maintenant à la forme (points étirés au cadre). Outil Forme : l'icône montre la forme choisie ; appui long (ou clic droit) sur le bouton = liste des autres formes. Tests : 579.

## 2026-10-26 — Moodboard : la Plume (courbes de Bézier) (après la v0.47.2, pas encore publié)
- Outil Plume (touche P, 4e bouton de la barre d'outils) : un clic pose un point d'angle, un clic-glisser pose un point lisse (poignées opposées ; Alt : poignées indépendantes). Cliquer le premier point ferme le tracé ; Entrée ou double-clic le termine ouvert ; Retour arrière retire le dernier point ; Échap abandonne.
- Le tracé terminé est une forme comme les autres : déplacer, agrandir (le tracé se déforme avec le cadre), tourner, remplissage, contour, tirets, opacité (panneau Forme et contour).
- Pas fait : modifier les points d'un tracé déjà posé (déplacer un point, tirer une poignée, ajouter ou retirer un point).
- Tests : 585.

## 2026-10-26 — La Plume comme Illustrator : modifier les points (après la v0.47.2, pas encore publié)
- D'après la vidéo de Victor (Illustrator) : avec la plume, Ctrl = flèche blanche (déplacer un point ou une poignée du tracé en cours ou du tracé sélectionné), Alt = convertir un point (clic : lisse → angle ; glisser depuis un point d'angle : poignées ; glisser une poignée : elle bouge seule).
- Nouvel outil Sélection directe (flèche blanche, touche A) : clic sur un point (Maj : ajouter), glisser un point (Maj : angle de 45°), glisser une poignée (le point lisse garde ses poignées alignées ; Alt les sépare), glisser la courbe pour la déformer, Suppr pour retirer les points choisis.
- Plume sur un tracé sélectionné : clic sur la courbe = ajouter un point (la forme ne change pas), clic sur un point = le retirer, clic sur le bout d'un tracé ouvert = on continue à dessiner à partir de là.
- Pendant le tracé : Maj garde un angle de 45°, Espace déplace le point qu'on est en train de poser, Ctrl+clic ailleurs termine le tracé.
- Le cadre de sélection disparaît pendant l'édition des points. Un tracé modifié perd sa rotation « cuite » dans ses points (même forme à l'écran).
- Tests : logique de modification dans `boardPathEdit.test.ts`. Pas vérifié à l'écran (la fenêtre d'Illustrator reprenait le premier plan pendant mes essais).

## 2026-10-26 — Outils de tracé : ajouter/supprimer/convertir un point, Crayon, Lisseur, Gomme de tracé, Jonction (après la v0.47.2, pas encore publié)
- La Plume reste active après un tracé (Ctrl/Alt servent tout de suite) ; trait fin sans remplissage par défaut (noir sur fond clair, blanc sur fond sombre) : plus de « saut » à la fermeture. Échap termine le tracé en le laissant ouvert.
- Groupe Plume (appui long sur le bouton) : Plume, Ajout de point d'ancrage (clic sur la courbe, forme conservée par subdivision de De Casteljau), Suppression de point d'ancrage, Conversion de point (Maj+C : clic = lisse/angle, glisser = poignées).
- Groupe Crayon (N, appui long) : Crayon (geste simplifié par Douglas-Peucker puis lissé en Bézier ; un geste qui revient à son départ ferme le tracé), Lisseur (passer sur un tracé), Gomme de tracé (coupe en un ou deux morceaux, un tracé fermé s'ouvre), Jonction (glisser d'un bout de tracé à un autre, ou clic sur un bout proche d'un autre ; un même tracé dont on relie les deux bouts se ferme).
- Logique dans `boardPathTools.ts` (+ tests). Tests : 605.
- Pas fait : Shaper, texte sur un tracé, mise en forme d'une partie seulement d'un texte, points « symétriques » comme type à part.
- (suite) Plume calée sur la vidéo : plus de cadre bleu autour d'un tracé sélectionné (il restait après la fermeture : c'était le « saut »), le tracé sélectionné se surligne en bleu fin le long de sa courbe, et le segment « élastique » jusqu'à la souris est retiré (Illustrator ne l'affiche pas par défaut). Vérifié à l'écran : fermeture propre à 100 %.

## 2026-10-26 — Plume : alignée sur le dépôt de référence VectorCraft (MIT/Apache-2.0) (après la v0.47.2, pas encore publié)
- Lu : `crates/tools/src/pen.rs`, `draw2/anchor.rs`, `pathops/src/edit.rs` (comportements ; rien n'est copié, tout est réécrit en TypeScript).
- Le tracé en cours est un vrai élément dès le 2e point, dessiné comme le tracé fini : plus aucune différence à la fermeture.
- Fermeture : un appui sur le premier point ferme tout de suite ; glisser façonne la courbe de fermeture (point lisse ; Alt : seulement la poignée d'entrée).
- Clic sur le dernier point : retire sa poignée de sortie ; glisser : en sort une nouvelle. Clic sur le bout d'un autre tracé ouvert : les deux se relient. Clic sur le bout d'un tracé ouvert (sans tracé en cours) : on le prolonge. Maj : pas d'ajout/retrait automatique de point.
- Changer d'outil termine le tracé en cours (il n'est plus perdu).
- Supprimer un point : les voisins gardent leur direction et leurs poignées sont recalculées (moindres carrés) pour qu'une seule courbe suive les deux segments ; deux segments droits n'en font qu'un.
- Crayon : les bouts d'un tracé ouvert n'ont plus de poignée.
- Tests : 609. Pas repris : aimantation aux repères intelligents, étoile du curseur « nouveau tracé », éléments de fusion.

## 2026-10-26 — Outils de dessin = le moteur de VectorCraft, réutilisé tel quel (après la v0.47.2, pas encore publié)
- Demande de Victor : « réutilise les outils du GitHub, ne les réécris pas ». Mes versions TypeScript de la plume, de la flèche blanche, de l'ajout/suppression/conversion de point, du crayon, du lisseur, de la gomme et de la jonction sont **supprimées**.
- À la place : `vectorcraft-engine` (dépôt storytold/vectorcraft, MIT ou Apache-2.0, version figée par son commit dans `src-tauri/Cargo.toml`) tourne côté Rust (`src-tauri/src/vector.rs` : commandes `vc_load`, `vc_tool`, `vc_pointer`, `vc_key`, `vc_close`). Le moteur reçoit les tracés du moodboard et les gestes de la souris, renvoie les tracés modifiés, les dessins à poser par-dessus (points, poignées, repères « anchor » / « handle », rectangle de sélection) et la forme du curseur.
- Côté écran : `src/lib/vectorEngine.ts` (pont, un seul déplacement en attente à la fois), `src/components/VectorOverlay.tsx` (dessins et curseurs), `MoodboardView.tsx` n'a plus que l'aiguillage des gestes.
- Outils du moteur branchés : plume (P), flèche blanche (A, ou Ctrl avec la plume), ajout/suppression de point, conversion de point (Maj+C), crayon (N), lisseur, gomme de tracé, jonction. Tout le reste de la liste de VectorCraft (formes, texte sur tracé, Shaper, ciseaux, transformations…) est disponible côté moteur mais pas encore branché.
- Attribution : `docs/THIRD-PARTY-VECTORCRAFT.md` et `docs/LICENSE-VECTORCRAFT-MIT.txt`.
- Conséquence : la première compilation de Form est plus longue et l'appli plus lourde (le moteur embarque aussi les lecteurs PDF/SVG de VectorCraft).

## 2026-10-26 — Nouvelle base : la barre d'outils de VectorCraft dans le moodboard (après la v0.47.2, pas encore publié)
- Demande de Victor (captures de VectorCraft) : mettre dans Form les outils de VectorCraft, et supprimer le code de mes outils. Fait : mon outil Forme, son panneau « Forme et contour », mes menus d'outils (plume/crayon) et leur code sont supprimés ; la barre d'outils est celle de VectorCraft (groupes, noms français, raccourcis et icônes du dépôt, générés par `src/lib/vectorTools.ts` d'après `catalog.rs` et `fr.tsv`).
- Groupes branchés : Sélection (la nôtre), Sélection directe / progressive, Lasso, Plume (+ ajout, suppression, conversion de point), Courbure, Texte (le nôtre : un clic = texte, glisser = zone), Trait/Arc/Spirale/Grilles, Rectangle/Arrondi/Ellipse/Polygone/Étoile/Halo, Pinceau/Forme de tache, Shaper/Crayon/Arrondi/Gomme de tracé/Jonction, Gomme/Ciseaux/Cutter/Symétrie/Coupe de ligne/Découpe rectangulaire, Rotation/Miroir, Échelle/Déformation/Modelage, Pipette/Mesure, Main. Appui long ou clic droit sur un bouton : la liste du groupe.
- Remplissage / contour en bas de la barre (comme Illustrator) : couleurs, permuter, par défaut, aucun, épaisseur. Le style fait l'aller-retour avec le moteur : une forme dessinée prend le style choisi, un tracé garde le sien.
- Pas branchés (le moteur les a mais ils demandent des polices ou des rendus que Form n'a pas encore) : texte sur un tracé, Texte vertical, Touch Type, distorsions, dégradés, maillage, symboles, graphes, plans de travail.
- Tests : 592 (TypeScript) + 7 (moteur, Rust).
- (suite) Forme de tache : elle repeint une zone remplie comme avant, mais une boucle ne se remplit plus. Cause : un tracé du moteur peut avoir plusieurs morceaux (le contour de la tache + le trou de la boucle) ; Form les faisait deux éléments séparés, donc le trou était repeint. Un élément a maintenant des morceaux en plus (`sub`), dessinés en un seul tracé (règle pair-impair). Test Rust : une boucle de tache garde son trou.

## 2026-10-26 — Analyse de tous les outils de dessin (après la v0.47.2, pas encore publié)
- Balayage automatique (test Rust `sonde_tous_les_outils`) : 42 outils du moteur reçoivent huit gestes différents (glisser, bord, point, courbe, vide, double-clic, traversée) + Entrée / Échap sur trois tracés d'essai. Résultat : **aucune erreur, aucun plantage**, et tous les types de dessins renvoyés par le moteur sont bien affichés par l'écran.
- Gestes adaptés, vérifiés par tests : baguette magique (choisit les tracés de même remplissage), lasso, pipette (copie le style), rotation, échelle, couteau, ciseaux. Tous se comportent comme prévu.
- Limites connues (pas des bugs, fonctions non branchées) : texte sur tracé, texte vertical, Touch Type, distorsions, dégradés, maillage, symboles, graphes, plans de travail ; pas de fenêtre d'options d'outil (taille de la gomme, fidélité du crayon).
- (suite) Plume + Alt / Ctrl : le moteur gérait bien les deux (test Rust), mais l'écran ne le savait qu'au prochain mouvement de souris, et Windows donnait le focus à la barre de menus quand on relâchait Alt. Maintenant, appuyer ou relâcher Alt, Ctrl ou Maj envoie tout de suite un « déplacement sur place » au moteur (le curseur et les repères changent aussitôt) et Alt ne réveille plus la barre de menus. Le rond de la gomme / de la tache ne reste plus après un changement d'outil ou en quittant la toile.
- (suite) Flèche blanche + Suppr : la touche ne faisait rien, car dans VectorCraft c'est le document (commande « Effacer ») qui la gère, pas l'outil. Maintenant Suppr / Retour arrière retire les points choisis (le tracé se coupe là, comme dans Illustrator), ou les objets choisis si aucun point ne l'est ; les images et textes choisis en même temps partent aussi. Pendant un tracé en cours (plume), la touche reste celle de l'outil.

## 2026-10-26 — Style « Actuel amélioré » (après la v0.47.2, pas encore publié)
- Choix de Victor après les pistes de design (`docs/design-tests/directions.html`) : garder le style actuel (Notion, accent bleu), en un peu plus soigné, et s'inspirer des animations du dossier UI.
- Fait : coins un peu plus arrondis partout (jetons Tailwind), relief doux sur les cartes de l'accueil, chiffres du résumé plus grands, élément actif de la barre latérale en pastille avec ombre légère, titres plus serrés, boutons qui s'enfoncent à l'appui, cartes qui se soulèvent au survol, menus et fenêtres qui s'ouvrent en douceur, fondu léger au changement de page, sections de la barre latérale qui se replient en glissant. Les mouvements sont coupés si Windows demande « réduire les animations ».
- Pas encore repris : la carte qui s'ouvre sur place (œil) pour les lignes de devis / facture, le curseur à deux zones (acompte / solde).
- (suite) Factures : les filtres « Tous les types / statuts » prenaient toute la largeur (la largeur fixe perdait contre `w-full` ; elle est maintenant prioritaire dans tous les champs concernés : Factures, Devis, Assistant, Moodboard). Un brouillon n'affiche plus « Brouillon » dans la colonne Numéro (il le répétait avec le statut) mais « Sans numéro ». Les tableaux ont un peu d'air à gauche de la première colonne et à droite des trois points, pour ne plus toucher le bord de la ligne survolée.
- (suite) Style « Actuel amélioré » étendu au Moodboard et à la Bibliothèque, comme dans la maquette : barre d'outils du Moodboard en capsule arrondie, fond légèrement teinté, ombre douce, outil actif en pastille blanche avec ombre et icône bleue ; images et notes du Moodboard aux coins arrondis (8 px) avec ombre douce ; Bibliothèque : tuiles plus arrondies avec ombre, qui grossissent légèrement au survol ; cartes Collections / Moodboards qui se soulèvent ; champ de recherche en pilule.
- (suite) Barre d'outils du Moodboard : « Transformation manuelle » (E) et « Concepteur de forme » (Maj+M) retirés de la barre (et leurs raccourcis). La liste d'un groupe d'outils s'ouvre maintenant juste à côté de la barre, à la hauteur du bouton ; elle était décalée à cause de mon animation de changement de page (une animation qui garde son état final fait suivre le bloc à un menu « fixed » : l'animation ne garde plus rien une fois finie, ce qui protège aussi les autres menus). La poignée du haut (petits points) est remplacée par une petite barre arrondie qui s'assombrit au survol.
- (suite) Outil Main : nouvelle icône dessinée pour Form (main ouverte aux longs doigts, trait fin comme les autres icônes de la barre) à la place de celle de Lucide, plus épaisse et lourde. Le curseur de l'outil Main (et de la barre d'espace) est la même main, et une main fermée pendant qu'on déplace la toile, au lieu des curseurs gris de Windows.
- (suite) Barre d'outils en une colonne : la barre entière défilait (grosse barre grise, défilement horizontal parasite, remplissage / contour caché en bas). Maintenant seule la liste des outils défile, sans barre de défilement visible, et le remplissage / contour reste toujours visible en bas.
- (suite) Barres de la bibliothèque (Tout, Collections, Moodboards, Carte) inspirées de la maquette Coffee / Milk : boutons en blocs teintés sans contour (plus sombres au survol, couleur de l'accent quand ils sont actifs, ex. « Organiser »), décomptes en petites capitales à chasse fixe (« 10 020 BLOCS »), champs de recherche en pilule teintée (aussi dans les listes et les recettes), curseur « Taille » avec piste remplie et poignée blanche cernée (tous les curseurs de l'appli), bulle d'aide de la Carte teintée.
- (suite) Curseur « Taille » de la bibliothèque refait comme la barre Coffee / Milk : deux zones (à gauche teintée « TAILLE 56% », à droite grise avec la taille en pixels), une poignée blanche entre les deux, on glisse n'importe où sur la barre (flèches du clavier aussi). Composant `SplitSlider`, réutilisable ailleurs.
- (suite) Fenêtre de détail d'une image : plein écran sans marges ni coins arrondis (l'image à gauche et la barre de droite collent aux bords de la fenêtre). Barre de droite : plus large et plus aérée, titres de section en petites capitales à chasse fixe, nom du compte plus grand, champs (moodboard, type, note) en blocs teintés arrondis, bande de couleurs arrondie sans contour, vignettes du carrousel arrondies.
- (suite) Détail d'une image : il ne couvre plus toute la fenêtre. Il remplit seulement la zone de contenu : la barre latérale et les onglets (flèches précédent / suivant, +) restent visibles et utilisables, donc on peut revenir en arrière ou changer de page sans fermer. Fermeture : croix en haut à gauche ou Échap.
- (suite) Bibliothèque, « Tout » : le bouton « Aléatoire » est retiré. À la place, quand on est déjà sur « Tout » dans la barre latérale, une petite flèche de rechargement apparaît au survol ; un clic mélange à nouveau les images (c'était déjà ce que faisait le clic sur « Tout »).
- (suite) Filtre « Couleur » de la bibliothèque : la roue est remplacée par deux barres arrondies à poignée ronde (comme le curseur « COLOR » de la maquette) : « Teinte » (des gris au début, puis tout le spectre) et « Clarté ». La poignée prend la couleur choisie. Barre du haut de « Tout » : sa marge à droite tient compte de la barre de défilement de la grille, pour que le dernier bouton tombe sur le bord des images.
- (suite) Filtre « Couleur » plus discret : barres plus fines, couleurs un peu adoucies, poignée ronde en gris translucide (comme la maquette COLOR) ; la poignée ne dépasse plus de la fenêtre aux extrémités (c'était la cause de la barre de défilement parasite dans la fenêtre du filtre).
- (suite) Bleus moins agressifs : la poignée de largeur de la barre latérale n'est plus une bande bleue de 8 px au survol mais un trait d'1 px pâle (la zone de saisie reste de 8 px) ; le cadre de focus clavier passe de 2 px bleu plein à 1,5 px bleu à moitié transparent.
- (suite) Alignement des barres du haut de la bibliothèque : Collections, Moodboards et Carte ont la même marge de 24 px que leur contenu, et (Collections, Moodboards, Tout) tiennent compte de la largeur de la barre de défilement, pour que les boutons (« Nouvelle collection », « Nouveau moodboard »…) tombent sur le bord droit des cartes et des images. Crochet `useScrollbarWidth`.
- (suite) Barres du haut de la bibliothèque (Tout, Collections, Moodboards, Carte) : même marge fixe de 24 px à droite et à gauche sur les quatre pages, pour que les boutons soient exactement à la même distance du bord de la fenêtre (la compensation de la barre de défilement est retirée : elle décalait les pages les unes par rapport aux autres).
- (suite) Coordination du style dans toute l'appli : tous les boutons principaux et secondaires (Factures, Devis, Paiements, Clients, Tarifs, Réglages, Assistant, Recettes, import Notion…) utilisent maintenant les mêmes classes `btn` / `btn-primary` que la bibliothèque (blocs teintés arrondis, bleu doux) ; tous les champs de saisie sont des blocs teintés arrondis (`lib-input`) ; les cadres à coins de 4 px passent à 12 px ; les boutons de barre d'outils des bases de données et des recettes ont les mêmes coins. Les champs en alerte (jaune / rouge) gardent leur contour.
- (suite) Tous les curseurs de l'appli utilisent la jauge à deux zones (`SplitSlider`) : transparence de la fenêtre flottante d'un moodboard (« OPACITÉ 80% », version compacte) et confiance minimale du classement automatique (Réglages > Bibliothèque), en plus de la taille des vignettes.
- (suite) Moodboard (et base de données) au milieu d'une page : un clic dedans ne le couvre plus d'un voile bleu avec un cadre bleu épais (c'était la « sélection de bloc » de l'éditeur BlockNote). Le texte n'y est plus sélectionnable et le surlignage de sélection est masqué pour ces deux types de blocs ; on peut supprimer ou déplacer le bloc par sa poignée comme avant.

## 2026-10-26 — Ajouter des images à la main dans la bibliothèque (après la v0.47.2, pas encore publié)
- Choix de Victor : les images ajoutées sont rangées proprement dans un dossier à elles, bouton en haut à droite de « Tout », l'IA les analyse (type d'image, recherche), pas de doublons.
- Où : `Documents\Form\Mes ajouts`. Les fichiers sont COPIÉS (Save images n'est jamais touché) et nommés par l'empreinte de leur contenu (SHA-256) : la même image ajoutée deux fois, même sous un autre nom ou dans le même lot, ne crée jamais de doublon. Dans la base, leur chemin commence par `ajouts/`.
- Comment : bouton « + Ajouter » (menu : Choisir des images… / Choisir un dossier…) tout en haut à droite de « Tout » ; glisser-déposer de fichiers sur la grille ; Ctrl+V pour coller une image (web, capture d'écran). Un message dit ce qui a été fait (« 2 images ajoutées · 1 était déjà là »).
- Ensuite tout se fait seul : mise à jour de la bibliothèque, miniatures, puis couleurs, empreintes de l'IA, classement par types et texte lu (recherche). Elles forment un bloc chacune (source « Ajoutée à la main ») et la collection « Mes ajouts ».
- Technique : `src-tauri/src/biblio/ajouts.rs` (copie sans doublon, 3 tests Rust), chemin résolu aussi pour miniatures, lecture du texte et corbeille (`safe_path`), le scan lit aussi Mes ajouts ; `src/biblio/lib/ajouts.ts` + `ajoutsPure.ts` (2 tests TypeScript), `AllGrid.tsx` (bouton, dépôt, collage).
- Limites : les doublons sont détectés sur le contenu exact du fichier (pas sur une version recadrée ou recompressée ; pour ça il y a déjà la page Doublons) ; une image déjà dans Social Saver n'est pas reconnue comme doublon de l'image ajoutée.
- (suite) Animations réduites à la demande de Victor : plus d'animation d'ouverture des menus et fenêtres, plus de soulèvement des cartes dans Moodboard et Collections (seules les cartes de l'accueil se soulèvent), bouton qui s'écrase beaucoup moins, ressort plus doux, message du bas simplement glissé, fondu de page sans mouvement. Gardés : le « + » qui tourne, les icônes de la barre latérale qui se trémoussent. Jauges (`SplitSlider`) : comme dans la maquette Coffee / Milk, quand la valeur est presque vide ou presque pleine la barre s'amincit en trait fin et les libellés remontent au-dessus (avec un petit ressort) ; les versions compactes ne s'amincissent pas.
- (suite) Moodboard : Suppr / Retour arrière avec seulement une image ou un texte choisi ne passe plus par le moteur de dessin (il pouvait, avec un état ancien, effacer des tracés en même temps) ; seul l'élément choisi est retiré. Et avant d'envoyer une touche au moteur, on le remet d'accord avec les tracés actuels du moodboard.
- (suite) Moodboard en pleine page : le bouton « Flottant » devient « Réduire en flottant » et fait vraiment « réduire » : la petite fenêtre toujours devant s'ouvre, et la page pleine revient en arrière derrière (page précédente).
- (suite) Filtres de la bibliothèque (Type d'image, Couleur, Source, Format, Date) : le panneau s'ouvre en « liquide » comme la pastille Sean Leon de la maquette. Il naît du bouton sous forme de petite pastille ronde, descend et s'étire avec un petit ressort (animation du contour découpé, `clip-path`), et son contenu apparaît en fondu un peu après. Coupé si Windows demande de réduire les animations.
- (suite) Ouverture des filtres refaite en vraie goutte liquide : une goutte se détache du bord du bouton, s'étire vers le bas reliée par un « fil » (filtre goo SVG qui fond les formes proches), le fil s'amincit et casse, puis le panneau libre prend sa taille avec un ressort ; le vrai panneau apparaît à la fin. Vérifié image par image dans le navigateur de l'atelier (fil visible à 18 %, goutte libre à 62 %).
- (suite) Goutte des filtres plus rapide et plus fluide : 0,44 s au lieu de 0,7 s ; la goutte est étirée par transformation (accélérée par la carte graphique) au lieu de changer de taille image par image ; le filtre liquide ne travaille plus que sur la petite zone bouton + panneau (et non tout l'écran) ; le vrai panneau et le dessin liquide se recouvrent en fondu, sans saut.
- (suite) Animation « goutte liquide » des filtres retirée à la demande de Victor : les panneaux de filtres s'ouvrent de nouveau directement, sans animation.
- (suite) Carte : depuis la vue détail d'une image, « Voir sur la carte » ouvre la carte avec un bouton « ← Retour à l'image » (en haut à gauche) qui rouvre l'image regardée.
- (suite) Moodboard : style cohérent avec le reste (boutons de la barre du haut en blocs teintés arrondis, champs teintés, panneaux Caractère / Paragraphe / Aligner aux coins plus doux, ombres du même relief).
- (suite) Réglages des outils de dessin : un petit panneau « Réglages » (en bas au centre du moodboard) apparaît pour la gomme (taille, angle, arrondi), la forme de tache (taille), le crayon, le pinceau et le lisseur (fidélité, de 0,5 à 20 px). Ce sont des jauges à deux zones ; le rond de la gomme / de la tache suit la taille en direct ; les réglages sont gardés d'une séance à l'autre. Côté moteur : commande `vc_option` (test Rust), le reste des réglages du moteur (aperçu en direct, etc.) n'est pas repris.
- (suite) Réglages des outils de dessin, corrections : la taille de la gomme / de la tache revenait à la valeur de départ dès qu'un trait avait été fait (le moteur est rechargé avec les tracés avant le geste suivant) ; les réglages gardés sont maintenant remis à chaque rechargement, avant le geste. L'angle de la gomme ne sert à rien tant que son bout est un rond parfait : il n'apparaît que si « Arrondi » est sous 100 %. Curseurs : la pipette, la rotation, le zoom, les coins arrondis et la déformation ont maintenant leur icône (ils retombaient sur la flèche).
- (suite) Barre d'outils : quand la liste d'un groupe est ouverte (appui long ou clic droit), passer la souris sur un outil suffit pour le choisir, sans re-cliquer ; lâcher le bouton après un appui long referme la liste.
- (suite) Panneau de réglages, correctifs : la valeur affichée suit la main tout de suite (avant, la poignée sautait car elle attendait la réponse du moteur) ; les mouvements de souris et les flèches du clavier faits sur le panneau ne partent plus vers la toile (ils déplaçaient les objets choisis) ; le panneau s'affiche dès le choix de l'outil avec les valeurs de départ du moteur (forme de tache : taille 10). Test Rust : la taille de la gomme change bien la bande effacée (10 → 10 de large, 120 → 120).
- (suite) Barre du haut du moodboard regroupée : « + Ajouter » seul à gauche ; groupe « mise en page » (Organiser, Aligner) ; groupe « couleurs » (Palette, fond blanc / noir) ; groupe « vue » (Ajuster, fond Points / Uni) ; à droite, groupe « fenêtre » en simples icônes (Réduire en flottant, Toujours au premier plan). Chaque groupe est une pastille arrondie à fond commun, le bouton actif s'éclaire avec un léger relief. La barre laisse passer les clics entre les groupes (la toile reste utilisable).
- (suite) Barre du haut du moodboard : le groupe « fenêtre » a maintenant des mots : Épingler (reste devant les autres fenêtres), Fenêtre flottante (ouvre le moodboard dans une petite fenêtre à part, la page reste ouverte) et Réduire (pareil, et la page se ferme derrière). Aide des outils (en bas) : plus une longue ligne coupée au centre, mais une petite carte en bas à droite avec un conseil par ligne ;.
- (suite) Barre du haut du moodboard : « Fenêtre flottante » et « Réduire » faisaient la même chose pour Victor ; il ne reste qu'un bouton « Fenêtre flottante » (le moodboard s'ouvre dans la petite fenêtre toujours devant et la page se ferme derrière), à côté d'« Épingler ».
- (suite) Aide des outils du moodboard déplacée en bas à gauche (à droite de la barre d'outils, pour ne pas la recouvrir).
- (suite) Aide des outils du moodboard : tout à gauche (en bas), avec un petit bouton pour la réduire en « ? » (choix gardé) ; la barre d'outils est un peu moins haute pour ne pas passer dessous (sa liste défile).
- (suite) Panneaux flottants du moodboard (Texte = Caractère + Paragraphe, Aligner, Palette, Réglages des outils) : composant `FloatPanel`. On les déplace en tirant leur barre de titre (comme la barre d'outils), on les réduit en une petite icône d'un clic sur le bouton de la barre (un clic sur l'icône les rouvre, on peut aussi la déplacer), leur place et leur état sont gardés d'une séance à l'autre, et ils restent toujours dans la toile (même si la fenêtre rétrécit).
- (suite) Texte dans le moodboard : un petit bloc « T » (déplaçable, réductible) avec en dessous « Caractère » et « Paragraphe » ; chacun ouvre son propre panneau (déplaçable à part, avec sa croix) indépendamment de l'autre ; l'état ouvert / fermé est gardé.
- (suite) Texte façon Illustrator : une fine colonne d'icônes (Caractère, Paragraphe) déplaçable ; un clic sur une icône ouvre à côté un seul panneau à onglets « Caractère | Paragraphe » (on bascule d'un onglet à l'autre), « × » le range ; l'onglet ouvert est gardé d'une séance à l'autre. Remplace le bloc « T » avec deux panneaux séparés. `FloatPanel` accepte maintenant des onglets dans sa barre de titre (`headerContent`) et une version fine (`slim`).
- (suite) Texte : la colonne d'icônes est par défaut en haut à droite (sous la barre du haut) ; le panneau Caractère / Paragraphe s'ouvre à chaque fois juste à côté (à gauche de la colonne, à sa hauteur, ou à droite s'il n'y a pas la place), où qu'elle soit. La palette s'ouvre à gauche de la colonne.
- (suite) Panneaux du moodboard (Texte, Aligner, Palette, Réglages) dans la même direction artistique que la barre d'outils : fond de la barre latérale, coins arrondis, même relief ; en haut « « » (réduire en icône) et « ✕ » (fermer), puis la petite poignée arrondie, puis le titre ou les onglets ; onglet et bouton actifs = pastille claire avec relief et couleur d'accent.
- (suite) Panneaux du moodboard moins gris : fond blanc (celui de la page) au lieu du gris de la barre d'outils, poignée teintée d'accent, icône / onglet actif en bleu clair (accent à 14 %) au lieu d'une pastille blanche invisible sur blanc. Ils se détachent de la barre d'outils tout en gardant la même forme, les mêmes coins, le même relief et la même barre du haut.
- (suite) Retour à l'aspect précédent des panneaux du moodboard (fond gris comme la barre d'outils, pastille claire avec relief pour l'icône / l'onglet actif, poignée grise) : le fond blanc et le bleu clair étaient moins bien aux yeux de Victor.
- (suite) Barre d'outils et panneaux du moodboard plus clairs : fond presque blanc (un peu de gris chaud seulement), champs et boutons à bascule des panneaux en blanc avec un fin contour (au lieu de blocs gris), bandeau du haut de la barre d'outils sans gris.
- (suite) Images ajoutées à la main : elles sont maintenant datées du jour de leur ajout (la copie gardait la date du fichier d'origine, donc elles n'apparaissaient pas avec le filtre « Date » des 30 derniers jours). Rust remet la date de modification de la copie à maintenant ; et à chaque mise à jour de la bibliothèque, les images « Ajoutée à la main » déjà enregistrées prennent la date de leur ajout.
- (suite) Images ajoutées à la main : l'IA locale les range dans une collection. Une fois l'empreinte calculée, on regarde les 15 images les plus ressemblantes parmi celles que Victor a déjà rangées (ses collections et ses tableaux Pinterest DYSARTADD, pas « Mes ajouts » ni les comptes des autres) ; l'image rejoint la collection qui revient le plus, seulement si la meilleure voisine lui ressemble assez (≥ 0,55) et si au moins 40 % des voisines (pondérées) sont dans la même collection ; sinon elle reste simplement dans « Mes ajouts ». Un message dit où elle a été rangée. Une image n'est regardée qu'une fois (si Victor l'enlève de la collection, elle n'y revient pas). Se lance après le classement des types et au démarrage. `autoPlace.ts` (règle, 4 tests) et `autoPlaceRun.ts` (base de données).

## 2026-10-27 — Version 0.47.3
- Contenu : outils de dessin du moteur VectorCraft dans le Moodboard (barre d'outils, plume, formes, gomme, tache, crayon…, panneaux déplaçables Texte / Aligner / Palette / Réglages), style « Actuel amélioré » dans toute l'appli (boutons, champs, jauges, animations discrètes), bibliothèque retravaillée (filtres, détail d'image, Collections, Moodboards, Carte), ajout d'images à la main avec rangement par l'IA locale (« Mes ajouts »), nombreux correctifs.

## 2026-10-27 — Nouveaux widgets de l'accueil
- Idées validées par Victor (la 4 « palette du moment » et la 9 « objectif du mois » sont écartées) : **Image du jour** (au hasard, « Une autre »), **Moodboards récents** (4 aperçus), **À trier** (images dans aucune de mes collections + ajouts de la semaine, bouton « Trier »), **Il y a un an** (images de cette période les années passées), **Dépôt rapide** (glisser des images : elles vont dans « Mes ajouts », jamais dans un moodboard), **Recette du jour** (au hasard), **Factures en retard** (les 5 plus en retard, clic = ouvrir la facture).
- Ils s'ajoutent par « Personnaliser » > « Ajouter un widget » ; la disposition actuelle de l'accueil n'est pas touchée. Code : `src/components/HomeWidgets.tsx`, données de la bibliothèque dans `src/biblio/lib/homeData.ts` (tests), types dans `src/lib/home.ts` (test).
- Tab / comportement « comme Notion » dans l'éditeur : Victor fera une vidéo pour montrer ce qu'il attend.
- (suite) Éditeur de pages « comme dans Notion » (d'après les vidéos de Victor) : la ligne vide où se trouve le curseur affiche « Appuyez sur la touche « Espace » pour l'IA, ou sur « / » pour afficher les commandes » ; Espace sur une ligne vide ouvre l'assistant ; Tab sur une ligne de texte (paragraphe, titre, citation, encadré…) ne décale plus : le curseur passe à la prochaine ligne de texte (Maj+Tab : la précédente), en sautant les blocs sans texte, et s'arrête à la dernière ; dans une liste, une tâche, un tableau ou du code, Tab garde son rôle (sous-élément, cellule, indentation). Logique dans `src/lib/editorKeys.ts` (test).
- Étude de la vidéo « Notion — le tutoriel facile » : manquent encore le menu après avoir collé un lien (Ignorer / Aperçu visuel / Intégrer), l'aperçu de lien web, et les descriptions + aperçus dans le menu « / ».

## 2026-10-27 — Pages : aperçu de lien et intégrations (inspirés de Notion et d'AFFiNE)
- Victor a validé : coller un lien (menu), aperçu de lien web, intégrations, raccourcis de date, page liée enrichie / retours liens, plan de la page, descriptions dans le menu « / », équation. Écarté : « Demander à l'IA ».
- Étape 1 faite : **bloc « Aperçu de lien web »** (carte avec titre, description, site et petite image) et **bloc « Intégrer »** (YouTube, Vimeo, Spotify, Loom, Figma, Google Maps) ; entrées « / » correspondantes (coller une adresse dans la ligne) ; **menu après avoir collé un lien seul sur une ligne vide** : « Garder le lien / Aperçu du lien / Intégrer (site) », comme dans Notion.
- Technique : commande Rust `link_preview` (`src-tauri/src/linkpreview.rs`, 3 tests : lit les balises Open Graph, refuse les adresses locales, réduit l'image en JPEG « data: » : l'appli n'affiche jamais d'image distante) ; `src/lib/embeds.ts` reconnaît le site (5 tests) ; `src/components/LinkBlocks.tsx` ; politique de sécurité de Tauri : `frame-src` limité à ces six sites. Les fenêtres intégrées demandent internet (seule dépendance en ligne) ; à vérifier dans l'appli : certaines vidéos YouTube peuvent refuser de s'afficher sans « referer ».
- Étape 2 faite : menu « / » avec une **description sous chaque nom** (comme Notion) et un groupe **Dates** (/aujourd'hui, /demain, /hier, /maintenant : insèrent la date en français) ; `src/lib/dateShortcuts.ts` (test).
- Étape 3 faite : **plan de la page** (de petits traits au bord droit de la fenêtre ; au survol, la liste des titres, un clic y va ; visible dès 2 titres et sur écran large), **« Mentionné dans »** en bas d'une page (les pages qui la citent par un @ ou un bloc de page) et **bloc « Carte de page »** (icône, titre et début du texte d'une autre page, clic = ouvrir ; entrée « / »). `src/lib/pageLinks.ts` (test), `src/components/PageOutline.tsx`.
- Étape 4 faite : **bloc « Équation »** (formule LaTeX affichée par KaTeX, MIT, en local ; clic pour modifier, aperçu en direct, Ctrl+Entrée pour valider ; message clair si la formule est incorrecte). Dépendance ajoutée : `katex`.
- Les 7 idées validées sont faites. Reste à vérifier dans l'appli : les fenêtres intégrées (YouTube peut refuser sans « referer »), l'aperçu de lien (dépend de chaque site), le plan de la page, « Mentionné dans ».
- Moodboard incrusté dans une page : habillage refait dans la même direction artistique (coins arrondis, relief doux, bandeau avec le nom en gras et le nombre d'éléments seulement s'il y en a, deux actions « Fenêtre flottante » et « Pleine page » dans une pastille qui s'éclaircit au survol, poignée de redimensionnement discrète).
- Moodboard incrusté : l'icône (clic = sélecteur d'icône) et le nom (champ modifiable, Entrée pour valider, Échap pour annuler) se changent directement dans le bandeau ; le mot « vide » est retiré.

## 2026-11-02 — Version 0.47.4
- Contenu : accueil avec sept nouveaux widgets, éditeur plus proche de Notion (aide sur la ligne vide, Espace ouvre l'assistant, Tab), aperçu de lien web et intégrations (YouTube, Spotify, Figma…), menu « / » avec descriptions, plan de la page / « Mentionné dans » / carte de page, bloc Équation (LaTeX), plus de cadre bleu dans l'éditeur, moodboard incrusté avec nouvel habillage.

## 2026-11-02 — Version 0.47.5 : recettes, corriger les quantités en g / ml / l
- Bouton « Corriger les quantités (g, ml)… » à côté du nombre de personnes d'une recette. Il ouvre un APERÇU avant / après de la liste « Ingrédients » : rien ne change tant qu'on ne clique pas sur « Appliquer » (une case par ligne, Ctrl+Z annule).
- Règle : les liquides restent en ml ou en litres, les autres ingrédients passent en grammes (kg à partir de 1000). « 0,52 bloc de feta » -> « 105 g de feta » ; « 1 c. à soupe d'huile » -> « 15 ml d'huile » ; « 1 c. à café de cannelle » -> « 2,5 g de cannelle » ; « 3 boîtes de pois chiches » -> « 720 g ». Un poids déjà écrit dans la ligne passe avant le tableau (« 1 boîte de pois chiches (265 g) » -> « 265 g »). « petit » = 70 %, « gros » = 130 % du poids d'une pièce. Les lignes déjà en g / ml / l ne sont pas arrondies (seulement cl -> ml, 1000 g -> 1 kg).
- Tableau d'équivalences modifiable (une ligne « ingrédient = valeur » : `110 g`, `400 ml`, `0,5 g/ml`, `liquide`, `garder`) dans la fenêtre d'aperçu, enregistré dans le réglage `recipe_equivalences`. Les œufs, gousses d'ail, citrons, pincées... sont « garder ». Un ingrédient absent du tableau n'est jamais inventé : il est listé « à compléter » (un clic l'ajoute au tableau).
- Essai en lecture seule sur les 81 recettes de Victor (820 lignes d'ingrédients) : 267 converties, 457 laissées telles quelles, 96 à compléter (surtout des épices).
- Code : `src/lib/recipeUnits.ts` (+ 22 tests), `src/components/RecipeUnitsDialog.tsx`. Aucune migration. Tests : 638.
- Limite : la fenêtre n'a pas été vue à l'écran (l'appli Windows complète est nécessaire) ; à valider avec la prochaine version installée.
- Envoi vers GitHub : le compte noesainlez-ctrl a été invité comme collaborateur du dépôt (le compte propriétaire nzfhbg95nh-del se connecte avec Apple / une clé d'accès, pas avec un mot de passe).

## 2026-11-02 — Recettes : fiches sans temps, titre qui passe à la ligne, image sans cadre bleu, temps estimés (branche fonction/recettes-temps, pas encore publié)
- Fiches (galerie des recettes) : le temps n'est plus écrit sur la carte (le temps reste dans la propriété « Préparation » de la recette). Les cartes ont une hauteur fixe, donc toutes la même dimension, avec ou sans note ni difficulté.
- Page d'une recette (et de toute page) : le titre est un champ qui passe à la ligne et grandit avec son texte, au lieu d'être coupé (« Acuka (tartinade turque de poivron et d… »). Entrée n'ajoute pas de retour à la ligne.
- Image d'une recette : plus de voile ni de liséré bleu quand le bloc est « sélectionné » (c'est le cas dès qu'on ouvre la page). Règle CSS pour image, vidéo, audio, fichier et photo de recette ; mêmes règles que pour le moodboard incrusté.
- Bouton « Estimer les temps (N) » dans « Toutes les recettes » : aperçu des temps de préparation estimés pour les recettes qui n'en ont pas ; durée modifiable par ligne, case par ligne, rien d'enregistré avant « Enregistrer », un temps déjà rempli n'est jamais touché. Règle : d'après la ligne « Temps : » des notes quand elle donne un temps actif (« 15 min + 35 min de cuisson » -> 15 ; cuisson, repos et mijotage exclus), sinon 5 min + 1,5 min par ingrédient + 2 min par étape, à 5 min près (5 à 90 min).
- Essai en lecture seule sur les 81 recettes : 59 sans temps, 48 estimables (de 10 à 55 min), 11 sans ingrédients ni étapes (pas d'estimation).
- Code : `src/lib/recipeTimes.ts` (+ 11 tests), `src/components/RecipeTimesDialog.tsx`, `PageView.tsx`, `RecipesView.tsx`, `index.css`. Tests : 649.
- Limite : rien de tout cela n'a été vu à l'écran (appli complète nécessaire) ; à valider avec la prochaine version installée.
## 2026-11-02 — Bibliothèque : fréquence de la mise à jour automatique (branche fonction/frequence-mise-a-jour-biblio, pas encore publié)
- Réglages > Bibliothèque : l'interrupteur devient une liste « Mettre à jour la bibliothèque automatiquement » : jamais, à chaque démarrage (comme avant, valeur de départ), une fois par jour, par semaine ou par mois. Le bouton « Mettre à jour la bibliothèque » marche toujours. Pour jour / semaine / mois, la date de la dernière mise à jour terminée est affichée.
- Règle : « par jour » = jour du calendrier (pas 24 h) ; semaine = 7 jours ; mois = 30 jours ; la date n'est notée qu'une fois la mise à jour allée au bout (fermée en route, elle repart au démarrage suivant) ; une horloge reculée ne bloque rien. Les anciens réglages sont repris (interrupteur coupé = « jamais »).
- Réglages : `library_auto_frequency`, `library_auto_last_day` (l'ancien `library_auto_update` reste cohérent). Code : `src/biblio/lib/autoUpdate.ts` (+ 10 tests). Tests : 648.

## 2026-11-02 — Version de travail : branche `travail` et bêta « Form Travail » (pas de nouvelle version publiée)
- Méthode voulue par Victor : on fait les modifications sur la branche `travail` (réunit tout ce qui est en attente), on les essaie dans une bêta installable, et on ne publie une vraie version (fusion dans `main` + étiquette `v…`) qu'une fois que tout est bon.
- Bêta : une étiquette `beta-N` (ex. `beta-1`) lance `.github/workflows/beta.yml`, qui fabrique « Form Travail » : autre nom, autre identifiant (`fr.victor.form.travail`) donc autre dossier de données (`%APPDATA%\fr.victor.form.travail`), autre installateur (s'installe À CÔTÉ de la vraie Form), numéro `0.47.5-N`, aucune mise à jour automatique, rien dans le dépôt public `form-releases`. Elle est publiée comme « pré-version » dans les Releases du dépôt `form`. Les étiquettes `v*` (vraies versions) restent inchangées.
- Pour la remplir avec ses vraies données : copier `form.db` dans `%APPDATA%\fr.victor.form.travail\` (Form Travail fermée). Miniatures et IA se refont dans Form Travail (dossier local séparé).
- Limite : l'installateur n'est pas signé (comme la vraie Form) ; la bêta se fabrique en environ 25 min.
## 2026-11-02 — « Bibliothèque Form » : un dossier déplaçable, photos de recettes et cache dedans (branche fonction/bibliotheque-form, pas encore publié)
- Constat chiffré (Victor veut une appli légère) : images et vidéos = 11,3 Go (Instagram 7,8 Go dont 5,2 Go de vidéos, Pinterest 3,5 Go) ; miniatures 0,56 Go ; modèle d'IA 0,33 Go ; base `form.db` 95 Mo dont 67 Mo d'empreintes d'IA (`lib_embeddings`) ; les pages et recettes ne pèsent que 4 Mo. Le dossier `src-tauri\target` (45 Go, compilation Rust) a été effacé sur accord de Victor : le C: est passé de 0,5 à 45 Go libres.
- Un seul dossier « Bibliothèque Form » : `instagram\`, `pinterest\`, `images ajoutées\` (avant : Documents\Form\Mes ajouts), `recettes\`, `cache\` (miniatures + modèle d'IA), `_archive.sqlite3` (mémoire de gallery-dl). La base ne retient que le chemin À L'INTÉRIEUR du dossier (`instagram/…`, `ajouts/…`) : on déplace le dossier puis on lui redonne son chemin (Réglages > Bibliothèque > Choisir…).
- Réglages > Bibliothèque : « Déplacer ma bibliothèque… » choisit un emplacement (un dossier « Bibliothèque Form » y est créé), montre le nombre de fichiers, la taille et la place libre, puis COPIE (jamais de suppression, l'ancien dossier reste intact) avec barre de progression, bouton Arrêter, vérification de la taille de chaque fichier, reprise possible après interruption (marque `.deplacement-en-cours`), marge de 0,5 Go libre exigée. Il emporte aussi les anciens emplacements (images ajoutées, miniatures et modèle d'IA du disque C:) dans `images ajoutées\` et `cache\`. Tout est copié sans erreur → l'appli pointe vers le nouveau dossier et relit la bibliothèque. Sinon elle reste où elle est.
- Choisir un dossier existant ne crée rien dedans (Save images de Social Saver n'est pas modifié) ; les sous-dossiers naissent au déplacement ou au premier usage. Le cache n'est dans la bibliothèque que si `cache\` existe. D'anciennes images de Mes ajouts restent visibles tant qu'elles n'ont pas été copiées.
- Photos des recettes : Réglages > Bibliothèque > « Ranger les photos dans le dossier recettes » : copie de sécurité de la base, puis chaque photo intégrée à une recette (data:image…) est écrite dans `recettes\<empreinte>.<ext>` (même image = un seul fichier) et la page retient `form-lib:recettes/…`. Une recette n'est réécrite que si toutes ses photos sont rangées. L'éditeur (`resolveFileUrl`), la page Recettes et la galerie des bases retrouvent l'adresse à partir du dossier choisi. Les photos ajoutées plus tard restent dans la base jusqu'au prochain rangement. Limite : l'export Markdown d'une page garde l'adresse `form-lib:…` au lieu de l'image.
- Code Rust : `biblio/layout.rs` (dossiers, cache, `library_set_root`, `library_store_image`), `biblio/relocate.rs` (déplacement), `ajouts.rs` (dossier réglable), `scan.rs` (saute `images ajoutées`, `recettes`, `cache`). Interface : `relocate.ts`, `relocatePure.ts`, `MoveLibrary.tsx`, `RecipePhotos.tsx`, `libraryImages.ts`, `libraryUrl.ts`, `recipePhotos.ts`. Tests TypeScript : 673.
- Windows (Smart App Control) bloque aussi les petits programmes de construction de Rust : IMPOSSIBLE de compiler ou tester le Rust sur ce PC. La bêta lance donc les tests Rust des modules touchés (`cargo test … biblio::relocate biblio::layout biblio::ajouts biblio::trash`) avant de fabriquer l'installateur ; un test qui échoue arrête la fabrication. Numéro des bêtas : `0.99.N` (Windows ignore le 4e chiffre).
- À vérifier avec la bêta : le déplacement (sur un petit dossier d'abord), le cache sur un autre disque, les photos de recettes après rangement, un redémarrage de l'appli.
- Dossier à effacer par Victor : `D:\form-build` (0,8 Go, essai de compilation, hors du projet : la session n'a pas le droit de l'effacer).
## 2026-11-02 — Tout s'appelle « Form » : plus de Social Saver ni de Klippr dans l'appli ; dossier « recette » (branche travail, pas encore publié)
- Demande de Victor : « tout doit être regroupé dans Form » (plus de Social Saver, Klippr, etc.).
- Textes de l'interface réécrits : réglages de la bibliothèque, téléchargement Instagram / Pinterest, corbeille, doublons, accueil (« Mes ajouts » devient « images ajoutées » ; la collection automatique s'appelle « Images ajoutées »). Commentaires du code réécrits (« Form »). Aucun dossier n'est proposé par défaut : Victor choisit sa « Bibliothèque Form ».
- Code mort supprimé : `src/lib/klippr.ts`, `biblioImport.ts` (et leurs tests) et la fonction `importKlipprRecipes` de la base : l'import Klippr n'était plus branché à aucun écran. 16 tests en moins (657 au total).
- Conservés exprès (invisibles) : clés de stockage `klippr.gridSize` / `klippr.recentCollections` (pour ne pas perdre la taille de grille et les récentes de Victor), noms internes de variables, dossiers de test. La lecture des réglages de l'ancien Social Saver sur le Bureau reste (préremplissage du téléchargement, jamais de modification).
- Le dossier des photos de recettes s'appelle « recette » (comme l'a écrit Victor), au lieu de « recettes » : `form-lib:recette/…`.
## 2026-11-02 — Les recettes dans le dossier « recette » ; la bibliothèque est dans Bureau\Bibliotheque (branche travail, bêta 3)
- Demande de Victor : les recettes doivent être dans le dossier de la bibliothèque, avec les images Instagram et Pinterest, dans un dossier « recette » ; la bibliothèque ne doit plus être dans Social Saver mais dans `C:\Users\NOE\Desktop\Bibliotheque`, avec tous les sous-dossiers (recette, instagram, pinterest, images ajoutées, cache). Le nom proposé par défaut pour le dossier est maintenant « Bibliotheque » (sans accent).
- Fait sur le PC (hors appli) : copie vérifiée avec robocopy de `Social Saver\Save images` + cache vers `Desktop\Bibliotheque` : instagram 9 318 fichiers / 7,80 Go, pinterest 7 693 / 3,52 Go, cache\thumbs 15 445 / 0,54 Go, cache\models 1 / 0,33 Go, `_archive.sqlite3` (mémoire de gallery-dl), `images ajoutées\` et `recette\` créés vides. Tout identique aux originaux ; l'ancien dossier Social Saver n'a pas été touché (11,3 Go de doublon sur C: tant que Victor ne l'a pas effacé).
- Réglages > Bibliothèque > « Recettes dans le dossier recette » (remplace « Ranger les photos ») : « Enregistrer mes recettes dans le dossier » range chaque recette dans `recette\<titre> [id]\` : `recette.json` (recette complète, relue pour reprendre les recettes sur un autre ordinateur), `recette.md` (texte lisible) et `photo-N.ext`. Les photos qui étaient dans la base (data:image…) sont écrites en fichiers et la page retient `form-lib:recette/<dossier>/photo-N.ext` : la base s'allège (copie de sécurité avant, page réécrite seulement si tous les fichiers sont bien écrits, VACUUM ensuite). « Reprendre les recettes du dossier » relit les `recette.json` et ajoute les recettes dont le titre n'existe pas (jamais d'écrasement).
- Rust : `library_write_file` / `library_read_text` / `library_list_dir` (biblio/layout.rs), limités au dossier `recette` (refus de tout autre chemin, de `..`, des chemins absolus), écriture par fichier provisoire vérifié et seulement si le contenu change. Les anciennes commandes « par empreinte » sont retirées. Code : `src/lib/recipeFolder.ts` (noms, plan des photos, Markdown, JSON ; 13 tests), `src/biblio/lib/recipeFolderRun.ts`, `RecipeFolder.tsx`, `importRecipeRows` dans la base. Tests : 667.
- Limite : le dossier d'une recette porte son titre au moment de l'enregistrement ; si on renomme la recette plus tard, un nouvel enregistrement crée un nouveau dossier (l'ancien reste). L'enregistrement est manuel (bouton), pas automatique.
## 2026-11-02 — Réglages refaits ; Gemini et l'assistant IA retirés (branche travail)
- Demande de Victor : refaire les réglages de la bibliothèque (pratiques, faciles) et les autres pages (supprimer / ajuster ce qui est dépassé) ; l'assistant IA Gemini « n'est plus utile ».
- Gemini retiré en entier : fenêtre « Assistant IA », boutons « ✨ Lignes depuis un texte » (devis, factures), onglet « Avec l'IA » du sélecteur d'icônes, onglet de réglages, touche Espace sur une ligne vide (la phrase d'aide devient « Tapez « / » pour afficher les commandes »), détection d'informations sensibles, tâches et recettes créées par l'IA ; côté Windows `gemini.rs`, `secrets.rs` (coffre de mots de passe) et la dépendance `keyring`. Supprimés : `ai.ts`, `ai.test.ts`, `sensitive.ts`, `AiSettings.tsx`, `AssistantModal.tsx`. L'IA LOCALE de la bibliothèque (CLIP : classement, ressemblances) n'a rien à voir et reste. Tests : 650.
- Page Réglages : navigation à gauche rangée par thème (Application : Général ; Mes images : Bibliothèque ; Mon entreprise : Entreprise, Conditions de vente ; Importer : Import Notion). Éléments communs dans `SettingsUi.tsx` (titre, bloc de section, onglets).
- Général : trois blocs clairs (Version, Sauvegarde de mes données, Notifications) ; « Exporter tout » devient « Enregistrer une copie… » ; la date de dernière sauvegarde s'écrit jj/mm/aaaa.
- Bibliothèque : six parties au lieu d'une page interminable : Dossier (chemin, Choisir, Ouvrir dans l'Explorateur, rôle de chaque sous-dossier, état du cache, Déplacer), Mise à jour (bouton, progression, fréquence, chiffres), Téléchargement (Instagram / Pinterest), Recettes (dossier « recette »), IA locale, Nettoyage (doublons, corbeille). Un bandeau rouge en haut avec « Choisir le dossier » si le dossier est introuvable ou absent.
- Entreprise : quatre parties (Identité et logo ; Factures et TVA ; Plafonds et cotisations ; Relances) avec une seule barre d'enregistrement ; mention « adresse provisoire » retirée.
- Non vu à l'écran (appli complète nécessaire) : à valider avec la bêta.
## 2026-11-02 — Bêta 4 essayée sur le PC de Victor ; correctifs (bêta 5)
- La bêta 4 (0.99.4) s'installe sur la bêta 1 ; ses tests Rust passent chez GitHub (déplacement, dossiers, images ajoutées, corbeille). Form Travail pointe sur `C:\Users\NOE\Desktop\Bibliotheque` (cache dans la bibliothèque : oui). Réglages lus à l'écran : menu à gauche, six onglets de Bibliothèque, aucune erreur dans la console.
- Rangement des recettes lancé dans Form Travail : 81 recettes → 81 dossiers `recette\<titre> [id]\` (recette.json, recette.md, photo-1.jpg), 243 fichiers, 3,4 Mo, aucun fichier provisoire ; copie de sécurité `form-avant-recettes-dans-le-dossier-2026-11-02.db` ; base de Form Travail 94,6 → 89 Mo. La vraie Form n'a pas été touchée.
- Défaut trouvé à l'essai : après le rangement, les fiches n'affichaient plus de photo (`firstImageUrl` n'acceptait que data:/http). Corrigé : les adresses `form-lib:` sont acceptées (test ajouté). Tests : 651.
- Défaut trouvé : le dossier de sauvegarde automatique (`backup_dir`) pointait vers l'ancien profil `C:\Users\noesa\...` (inexistant sur ce PC) dans les deux bases : les sauvegardes quotidiennes n'allaient nulle part. Corrigé dans les deux bases (`C:\Users\NOE\Documents\Form sauvegardes`, dernière sauvegarde remise à vide pour en refaire une au prochain démarrage).
- À faire par Victor : refaire l'export des fichiers cookies.txt si besoin (les chemins mémorisés pointent vers l'ancien profil) ; effacer `D:\form-build`.
## 2026-11-02 — Miniatures des vidéos sans ffmpeg (bêta 6)
- Constat : les 1 625 vidéos de la bibliothèque étaient toutes « miniature impossible » (thumb_ok = -1) : le code Windows demande à ffmpeg de lire leur première image, et ffmpeg n'est pas installé sur ce PC. Les 15 384 images, elles, avaient leur miniature.
- Solution (sans installer de programme, l'appli reste légère) : la fenêtre de l'appli (WebView2) lit la première image de chaque vidéo — <video> muet, image à 0,5 s ou au milieu d'une vidéo plus courte, canvas réduit à 400 px de large, JPEG qualité 82 — puis Windows range la miniature (`library_write_thumb`, qui n'accepte QUE un nom de miniature de Form « 3f/3fa9…c2.jpg ») dans le dossier des miniatures, et la base est mise à jour (miniature, taille, durée). Trois vidéos en parallèle, résultats enregistrés par lots de 25. Essai sur les vidéos de Victor dans la vraie fenêtre : 6 sur 6 lues en 65 à 90 ms chacune (5 à 8 s de vidéo, ~30 Ko par miniature).
- Quand : automatiquement après chaque mise à jour de la bibliothèque (après le calcul des miniatures d'images), et avec le bouton « Faire les miniatures des vidéos » (Réglages > Bibliothèque > Mise à jour). Une vidéo que la fenêtre ne sait pas lire reste « sans miniature » (rien n'est perdu) et sera réessayée à la mise à jour suivante. La grille se recharge à la fin.
- Le nom de la miniature est calculé comme côté Windows (FNV-1a 64 bits du chemin dans la bibliothèque) : testé avec les valeurs de référence de FNV-1a (« », « a », « foobar »). Code : `videoThumbsPure.ts` (+ 11 tests), `videoThumbs.ts`, `library_write_thumb` (+ test Rust sur les noms refusés), store `videoThumbs`. Tests : 662.
- Inclut aussi le correctif de la bêta 5 (photos des fiches de recettes rangées dans le dossier : `form-lib:` accepté par `firstImageUrl`).
## 2026-11-02 — Pour que ça marche sur n'importe quel ordinateur (bêta 7)
- Demande de Victor : « fais en sorte que ça marche sur tous les ordis possibles ». Audit : les chemins retenus dans les réglages (dossier de sauvegarde, bibliothèque, cookies) viennent de l'ancien profil Windows (`C:\Users\noesa\…`) ; ffmpeg n'est pas toujours installé ; des codecs peuvent manquer (HEVC) ; le disque peut être plein ou débranché.
- Sauvegarde automatique : si le dossier retenu n'existe pas (autre profil, disque débranché, dossier effacé), Form se rabat sur « Documents\Form sauvegardes » de CET ordinateur, sauvegarde quand même et retient ce dossier (avant : l'erreur était avalée et plus rien n'était sauvegardé). 2 tests.
- Bibliothèque : si le dossier est introuvable, Form cherche un dossier « Bibliotheque » sur le Bureau ou dans Documents de cet ordinateur et propose « Utiliser « … » » en un clic (en plus de « Choisir le dossier »).
- Réglages > Général > « Cet ordinateur » : un diagnostic en français simple, avec quoi faire : bibliothèque trouvée ou non, place libre sur son disque (alerte sous 2 Go), cache dans la bibliothèque ou sur C:, dossier de sauvegarde trouvé ou non, vidéos Instagram (H.264) lues ou non, vidéos HEVC (info + Microsoft Store), fichiers sans miniature, ffmpeg (facultatif : les miniatures s'en passent ; seule la lecture du texte des vidéos en a besoin), IA locale (prête, sur quoi elle tourne). Logique pure `diagnostic.ts` (11 tests), écran `SystemCheck.tsx`, commandes Windows `library_dir_exists`, `library_disk_free`, `system_ffmpeg` (+ 2 tests Rust).
- Limites connues, non résolvables par le code : l'installateur n'est pas signé (Smart App Control et SmartScreen peuvent le bloquer sur d'autres ordinateurs ; il faudrait un certificat de signature payant) ; les anciens chemins de cookies.txt sont à refaire dans Téléchargement ; WebView2 est installé par l'installateur au besoin (Windows 10 / 11). Tests : 675.
## 2026-11-02 — La page qu'on quitte reste ouverte (bêta 8)
- Retour de Victor : « quand je clique sur une autre page, la page sur laquelle j'étais se supprime, il faut qu'elle reste ».
- Cause : ouvrir une page la mettait à la place de l'onglet actif (`openTab` sans nouvel onglet, comme un navigateur) ; la page quittée n'était plus dans aucun onglet. Un écran (Devis, Bibliothèque…) affiché sans onglet disparaissait de la même façon.
- Correctif : par défaut, ouvrir une page garde la page (ou l'écran) qu'on quitte dans son onglet et ouvre la nouvelle dans un autre onglet (ou revient à son onglet s'il existe déjà) — même mécanisme que Ctrl+clic. Nouvel interrupteur Réglages > Général > « Mes pages » : « Garder ouverte la page que je quitte » (coché au départ ; décoché = ancien comportement, la page remplace l'onglet actif). État mémorisé (`form-keep-pages`). Précédent / Suivant ne changent pas. Code : `select` et `setKeepPagesOpen` dans `store/app.ts`.
- Conséquence à surveiller : les onglets s'accumulent ; ils se ferment par la croix ou Ctrl+W (Ctrl+Maj+T rouvre le dernier).
## 2026-11-02 — Réglages : plus de gestion des mises à jour de Form ; la mise à jour de la bibliothèque rejoint la bibliothèque (bêta 9)
- Retour de Victor sur la bêta 8 : « pas besoin de la gestion des mises à jour dans les paramètres ; mettre à jour la bibliothèque doit être avec tout ce qui est en rapport avec la bibliothèque ».
- Réglages > Général : le bloc « Version » (version installée, « Rechercher une mise à jour ») est retiré. Les mises à jour de Form continuent toutes seules (recherche au démarrage et toutes les 6 h, bandeau « Installer et redémarrer ») ; seul le bouton manuel disparaît des réglages.
- Réglages > Bibliothèque : l'onglet « Mise à jour » disparaît. La première page, « Ma bibliothèque », réunit : le dossier (choisir, ouvrir, rôle des sous-dossiers, cache), « Mettre à jour » (bouton, progression, fréquence automatique), les miniatures des vidéos, les chiffres, et en bas « Déplacer la bibliothèque ». Restent en onglets : Téléchargement, Recettes, IA locale, Nettoyage.
## 2026-11-02 — Bêtas plus rapides : fabrication à chaque envoi sur la branche travail
- Demande de Victor : installer dans Form Travail « sans GitHub ». Impossible tel quel : compiler la partie Windows (Rust) est bloqué sur son PC par Smart App Control (même les petits programmes de construction), et une appli installée ne peut pas être modifiée pendant qu'elle tourne. Seul levier : réduire l'attente chez GitHub.
- Cause de la lenteur (~40 min par bêta) : le cache de compilation de GitHub n'est pas partagé d'une ÉTIQUETTE à l'autre, donc chaque bêta repartait de zéro. Correctif : `beta.yml` se lance maintenant à chaque envoi sur la branche `travail` (le cache est alors réutilisé : les fabrications suivantes devraient durer ~8 à 12 min après une première complète) ; nom de la bêta `beta-N` (N = numéro de fabrication, aussi le 3e chiffre de la version 0.99.N) ; `concurrency` : un nouvel envoi arrête la fabrication précédente encore en cours. Plus besoin de poser une étiquette `beta-N` à la main.
- Contrepartie : chaque envoi sur `travail` fabrique une bêta ; on regroupe donc les modifications avant d'envoyer. La première fabrication par branche reste longue (le cache se crée à ce moment-là).
## 2026-11-02 — Sauvegarde automatique : « output file already exists »
- Message vu par Victor au démarrage : « La sauvegarde automatique a échoué : error returned from database: (code: 1) output file already exists ».
- Cause : j'avais remis `last_backup_date` à vide pour forcer une sauvegarde ; le fichier du jour (`form-sauvegarde-2026-11-02.db`, fait à 15h29 avec la base vide) existait déjà et `VACUUM INTO` refuse d'écraser un fichier. Défaut réel du code : une seconde sauvegarde le même jour échouait.
- Correctif : si le fichier du jour existe déjà, la sauvegarde en fait un autre daté à la seconde (`form-sauvegarde-AAAA-MM-JJ-HHhMMmSSs.db`, couvert par le ménage `form-sauvegarde-*.db`) ; toute autre erreur remonte comme avant. 3 tests ajoutés (677 au total).
- Réparation côté données : vraies sauvegardes des deux bases faites dans `Documents\Form sauvegardes` (81 recettes, 9 961 blocs chacune) et `last_backup_date` remis à aujourd'hui.
## 2026-11-02 — Smart App Control désactivé par Victor : compilation locale et Form Travail « en direct »
- Victor a désactivé Smart App Control lui-même (réglage de sécurité de Windows : je ne le modifie pas). Vérifié : un programme compilé ici s'exécute ; le registre donne `VerifiedAndReputablePolicyState = 0`.
- Premiers tests Rust sur ce PC (jamais possibles avant) : compilation 3 min 37 s ; `cargo test --lib` : 78 tests, 75 réussis, 3 ignorés exprès (dont celui qui vide vraiment la Corbeille Windows), aucun échec ni avertissement (4 imports `Manager` devenus inutiles retirés).
- La compilation se range sur D: (`D:\form-build\target` et `D:\form-build\cargo`, variables `CARGO_TARGET_DIR` / `CARGO_HOME`) : ne pas supprimer ce dossier ; il pèse plusieurs Go de plus à chaque nouvelle dépendance.
- « Form Travail (direct) » : `scripts\travail-en-direct.ps1` (lancé avec `powershell -ExecutionPolicy Bypass -File .\scripts\travail-en-direct.ps1`) + `dev.conf.json` lancent `tauri dev` : l'appli complète, sur la base de Form Travail (identifiant `fr.victor.form.travail`), dont l'interface se recharge en moins d'une seconde à chaque modification du code (partie Windows : recompilation de quelques minutes). À ne pas lancer en même temps que la Form Travail installée (même base) ni avec un autre serveur sur le port 1420.
- Les bêtas GitHub (installateur .msi) restent utiles pour les autres ordinateurs.
## 2026-11-02 — Connexion à Instagram / Pinterest dans Form + téléchargement automatique
- Nouvelle fenêtre de connexion (`src-tauri/src/biblio/login.rs`) : Victor tape lui-même son mot de passe sur le site, Form lit seulement les cookies de la session et écrit un `cookies.txt` (format Netscape, cookies HttpOnly marqués `#HttpOnly_`, cookies de session datés d'une semaine) dans le dossier de config de l'appli (`cookies/<site>.txt`). Commandes : `login_open`, `login_close`, `login_check`. Pas de mot de passe stocké ni lu.
- Réglages > Bibliothèque > Téléchargement : boutons « Me connecter à Instagram / Pinterest », état (« Connecté (encore N jours) », « Non connecté », « Connexion expirée »), fenêtre refermée toute seule une fois connecté. L'export manuel depuis Chrome reste disponible dans « Avancé ».
- Case « Télécharger aussi mes nouveaux enregistrements quand la bibliothèque se met à jour toute seule » (réglage `library_auto_download`, éteint par défaut) : `startup.ts` lance `autoDownload` (src/biblio/lib/siteLogin.ts) avant la mise à jour ; un site sans connexion valable est sauté et un message s'affiche dans les Réglages (`saver_login_alert`). Form doit être ouvert pour que ça se fasse.
- Tests : `siteLogin.test.ts` (libellés), tests Rust de `login.rs` (format Netscape, HttpOnly, cookies de session) écrits mais pas encore lancés (le programme en direct verrouille la compilation de test) ; le code Rust compile dans l'appli en direct.
- Reste à vérifier à l'écran : connexion réelle à Instagram / Pinterest, puis un téléchargement automatique.

- Téléchargement des enregistrements : arrêt automatique dès que 30 fichiers déjà présents sont rencontrés d'affilée (`skip: abort:30` de gallery-dl, constante `STOP_AFTER_KNOWN` dans saver.rs ; les enregistrements arrivent du plus récent au plus ancien). Le téléchargement ne parcourt plus toute la liste ; test mis à jour.

- Correctif : les miniatures n'apparaissaient plus (images cassées) quand l'Accueil chargeait la grille avant que la bibliothèque soit branchée : le dossier des miniatures était alors demandé à l'ancien emplacement et gardé en mémoire. `grid.load` et `homeData.thumbUrl` branchent maintenant la bibliothèque d'abord et relisent l'emplacement.

- Réglage « Garder ouverte la page que je quitte » retiré (inutile) : chaque page s'ouvre toujours dans son propre onglet.

## 2026-11-02 — Réglages réorganisés en 5 pages
- Pages : Général (cet ordinateur, sauvegarde, notifications), Interface (nouveau : thème clair/sombre, taille du texte en 4 crans, réduire les animations ; `src/lib/uiPrefs.ts`, appliqué dès le démarrage), Bibliothèque, Mon entreprise (les conditions de vente en font partie, 5e onglet ; la date des CGV passe à celle du jour quand le texte est modifié), Import Notion.
- Bibliothèque : « Ma bibliothèque » (dossier, mise à jour + rythme, déplacement), « Téléchargement » (connexion Instagram/Pinterest + rythme propre : jamais / jour / semaine / mois, réglage `library_download_frequency`, indépendant du rythme de la mise à jour), Recettes et Nettoyage inchangés, « IA locale » réduite au classement automatique par type (les empreintes, couleurs et textes se calculent tout seuls ; les boutons de téléchargement des modèles n'apparaissent que si un modèle manque).
- `startup.ts` : téléchargement et mise à jour ont chacun leur échéance ; le jour du téléchargement n'est noté que si aucune connexion n'est à refaire.
- Tests : 685 (rythme de téléchargement, tailles de texte).

## 2026-11-02 — Sauvegarde dans la bibliothèque, jauge de texte, tout automatique après un téléchargement
- Sauvegarde : le dossier est maintenant « sauvegardes » dans la bibliothèque (nouveau dossier réservé, copié avec elle au déplacement) ; si la bibliothèque est introuvable, repli sur Documents\Form sauvegardes (Rust `backup_dirs`, TS `backupDirs`, tests des deux). Réglages > Général : « Sauvegarder maintenant », « Ouvrir le dossier », « Restaurer… », « Enregistrer une copie ailleurs… » ; plus de choix de dossier ni de nombre à garder (30). Les anciennes copies de Documents restent où elles sont.
- Interface : la taille du texte est une jauge (80 à 140 %, pas de 5, réglable comme « Confiance min. ») au lieu de 4 boutons.
- Après un téléchargement Instagram/Pinterest (manuel ou automatique) : lecture du dossier, miniatures, miniatures des vidéos, empreintes d'IA, couleurs et classement se lancent tout seuls (l'IA est branchée avant la mise à jour). Section « Miniatures des vidéos » retirée des Réglages.

- Ménage des réglages devenus inutiles : export manuel des cookies (champs « Cookies », mode d'emploi de l'extension Chrome, avertissement de fichier vieux) retirés, la connexion dans Form suffit ; boutons de téléchargement des modèles d'IA remplacés par un téléchargement automatique au démarrage (image puis texte), avec « Reprendre » seulement si ça s'arrête ; chiffres « miniatures prêtes / à faire / impossibles » retirés de « Ma bibliothèque en chiffres ».

## 2026-11-02 — Interface : barres de choix
- Thème, taille du texte (Petit 85 % / Normal / Grand 115 % / Très grand 130 %) et animations (Normales / Aucune) se choisissent avec une barre dans le style des onglets (`SegmentedBar`). Animations : classe `motion-none` sur la page, les indicateurs de chargement (`.spin`) tournent toujours. Réglage retenu sous `form-motion`.
- Réglages > Général : sauvegarde présentée en bandeau d'état + 4 cartes d'action.

- Cartes cliquables de l'accueil (`data-lift`) : soulèvement au survol adouci (1 px au lieu de 2, ombre plus légère) et fond gris à peine teinté.

- Survol des images (grille, collections, moodboards) : voile noir de 25 % ramené à 10 %.

- Confirmation « mettre un moodboard à la corbeille » (carte des moodboards) refaite : icône, titre court, explication discrète, boutons Annuler / Mettre à la corbeille (rouge) alignés à droite.

- « Nouveau moodboard » (page Moodboards) ouvre une fenêtre « Créer un moodboard » (aperçu, nom avec libellé, grand bouton Créer ; Entrée valide, Échap ou clic à côté ferme) au lieu d'un champ en haut à droite : NewMoodboardDialog.tsx.

- Page Moodboards : une carte « Nouveau moodboard » (même forme qu'un moodboard, bordure en tirets, plus au centre) ouvre la fenêtre de création ; elle est la première de la grille.

- Fenêtre « Créer un moodboard » : photo de couverture au choix (clic sur la grande case de l'aperçu ; Changer / Retirer ; facultative). La photo est posée sur la toile et choisie comme couverture (createBoardWithCover, formBoards.ts). Pastille teintée et boutons arrondis comme le reste de l'appli.

- Moodboards : le menu d'une carte devient « Modifier… » (icône crayon) et « Mettre à la corbeille… » (icône rouge). « Modifier… » rouvre la fenêtre de création en mode modification (nom, photo de couverture, ou choix parmi les images du moodboard) ; l'emplacement de la photo est un carré en pointillés. setBoardCoverFromFile dans formBoards.ts.

- La photo de couverture choisie à la création ou dans « Modifier… » n'est plus posée sur la toile du moodboard : elle est seulement gardée avec lui comme couverture.

- « Mettre à la corbeille » (carte d'un moodboard) : plus de question de confirmation ; le moodboard part directement dans la corbeille de Form et un message en bas de l'écran propose « Annuler ».

- Fenêtre « Créer / Modifier un moodboard » : la photo de couverture est un carré en pointillés à gauche, ses actions (Ajouter / Changer la photo, Retirer, Parmi ses images) à sa droite, le nom en dessous sur toute la largeur.

- Le « + » des boutons ne fait plus de quart de tour au survol (animation retirée de index.css).

- Réglages > Général : section « Notifications » retirée (pas de réglage). Les rappels automatiques (factures en retard, plafonds, URSSAF, tâches) restent actifs comme avant, sans interrupteur.
- Fenêtre moodboard : « Ajouter une photo » aligné en haut du carré, sans texte en dessous.

- Icônes de la barre d'onglets ramenées à la taille de celles de la barre latérale (14 px) pour qu'elles soient identiques.

- Boutons de l'appli (classe `.btn`) : forme en pilule, un peu plus de marge, texte légèrement plus marqué ; mêmes couleurs (fond teinté, accent pour le bouton principal et les choix actifs), à la manière des références.

- Boutons (`.btn`), barre de recherche de la bibliothèque et champ de recherche : hauteur commune de 34 px.

- Jauge (version compacte : taille des vignettes, confiance min.) : même hauteur que les boutons (34 px) et extrémités en pilule.

- Jauge (toutes les versions) : toujours 34 px de haut, bouts en pilule, plus d'amincissement aux extrémités. Texte des boutons ramené à 13 px (comme le champ de recherche).

- Jauge : l'animation d'amincissement aux extrémités (barre fine, libellés qui remontent) est rétablie pour la jauge de la grille ; formes en pilule et 34 px conservés.

- Barres de couleur du filtre « Couleur » : plus fines (10 px au lieu de 18) avec une poignée plus petite (16 px au lieu de 24).

- Jauge de la grille : l'amincissement commence exactement quand la poignée touche un texte (largeurs mesurées), plus à un pourcentage fixe.

- L'amincissement de la jauge (barre fine, texte au-dessus) s'applique à toutes les jauges de ce style (taille des vignettes, confiance min., réglages des outils du moodboard), sauf la transparence de la fenêtre flottante du moodboard (morph={false}).

- Fiches de recettes : seule la photo a un cadre arrondi (voile léger au survol) ; le titre et la difficulté sont posés dessous, sans encadré. Même hauteur pour toutes les fiches.

- Tri des recettes : « Ascendant / Descendant » devient une barre de choix (même style que Clair / Sombre, pleine largeur) ; `SegmentedBar` accepte maintenant des libellés avec icône et l'option `block`.

- Fiches de recettes : espace vertical entre les cartes réduit (bloc de texte plus bas, écart de lignes 8 px).

- Filtres de la bibliothèque : phrases d'aide retirées (« Glisse sur les barres… » ; « Les blocs Pinterest n'ont pas de date… »). La ligne « couleur choisie / Aucune » n'apparaît que quand une couleur est choisie.

- Fiches de recettes : le titre est dans son propre petit cadre arrondi, sous la photo (séparé d'elle).

- Ligne vide d'une page (et encadré vide) : le texte d'aide devient « Écris tes notes ici… » au lieu de « Tapez / pour afficher les commandes » (le menu « / » marche toujours).

- Fiches de recettes : la photo et le titre sont dans un seul cadre arrondi (contour fin, ombre douce, voile léger sur la photo au survol).

- Tri des recettes : la barre Ascendant / Descendant n'a plus que deux flèches (haut / bas), avec le nom en info-bulle.

- Recettes : le bouton « Estimer les temps » est retiré ; les temps de préparation manquants sont estimés une seule fois, automatiquement (réglage `recipe_times_estimated`), puis les nouvelles recettes se remplissent à la main. `RecipeTimesDialog` supprimé. Écart vertical entre les fiches rétabli (16 px).

- Correctif : la bibliothèque est branchée (dossier connu) dès le démarrage et à l'ouverture des Recettes ; sans cela, les photos rangées dans la bibliothèque (`form-lib:`) ne s'affichaient pas tant qu'on n'avait pas ouvert la bibliothèque (icône de poêle à la place).

- Notes rapides (page Recettes) : plus de « + » ni de poignée à gauche, juste du texte (`PageEditor` option `plain`).

- Notes rapides : texte aligné à gauche, sur le titre.

- Fiches de recettes : bloc de texte plus bas (40 px), titre centré ; la ligne de difficulté n'est affichée que s'il y en a une.

- Recettes : la photo devient la vraie image de couverture (bandeau de 256 px tout en haut de la fiche, modifiable dans « Ajouter / Changer l'image de couverture »). À l'ouverture d'une recette sans couverture, sa première photo est enregistrée comme couverture et celle qui ouvrait le corps de la page est masquée (elle reste dans le contenu). `coverStyle` sait afficher les images de la bibliothèque (`form-lib:`) et d'un site (`https:`).
- Icône de poêle à frire (🍳, mise par défaut) retirée : plus de défaut pour les nouvelles recettes, et elle n'est plus montrée sur les recettes existantes (page, fil d'Ariane, fiches).

- Recettes : le bouton « Corriger les quantités (g, ml)… » est supprimé ; à chaque ouverture d'une recette, les quantités de la liste « Ingrédients » passent toutes seules en g / ml / l (liquides en ml ou litres), avec le tableau d'équivalences (réglage `recipe_equivalences`, valeurs de départ sinon). `RecipeUnitsDialog` supprimé : le tableau n'a plus d'écran de modification pour l'instant.
- Bloc « Pour N personnes » : il ne passe plus en bleu quand on clique sur + ou −.

## 2026-11-02 — Page vierge à la manière de Notion
- Nouvelle page : le curseur arrive dans le titre ; pas de phrase d'aide sous le titre tant que le curseur n'est pas dans le texte (`.page-body`) ; plus de rectangle plus clair derrière la première ligne en mode sombre (fond de l'éditeur transparent) ; `color-scheme: dark` en mode sombre (barres de défilement et champs natifs sombres).

## 2026-11-02 — Éditeur de pages : gestes comme dans Notion (1/2)
- Titre : Entrée (ou ↓ en fin de titre) envoie le curseur au début du texte (avant, Entrée ne faisait rien et tout ce qu'on tapait restait dans le titre).
- Sélection de blocs : Échap sélectionne le bloc du curseur, ↑/↓ changent de bloc, Maj+↑/↓ étendent, Entrée revient au texte, Suppr / Retour arrière efface, Ctrl+D duplique, Ctrl+C / Ctrl+X copient ; un clic ailleurs ou toute autre touche quitte la sélection. Le rectangle tracé à la souris donne la même sélection. Logique pure testée (`src/lib/blockSelection.ts`), état dans `src/store/blockSel.ts`, surlignage dessiné par `PageEditor`.
- Clic dans le vide sous le dernier bloc : curseur à la fin de la page (une ligne vide est ajoutée si le dernier bloc n'est pas du texte).
- Tab / Maj+Tab : comportement de Notion (décaler le bloc sous le précédent / le ramener), le réglage « passer à la ligne suivante » est retiré (`tabAction` supprimé).
- À faire ensuite : déplacer (Ctrl+Maj+↑/↓, Alt+glisser, Alt+clic sur +), barre de texte et raccourcis de saisie.

- Éditeur (2/2 pour l'instant) : Ctrl+Maj+↑/↓ déplace le bloc du curseur (déjà fourni par l'éditeur, vérifié) et, avec des blocs sélectionnés, les déplace ensemble ; le surlignage suit le déplacement. Reste : Alt+glisser (dupliquer), Alt+clic sur « + » (ajouter au-dessus), vérification de la barre de texte et des raccourcis de saisie.

## 2026-11-02 — Réglages > Interface : thème Auto, couleur d'accent, moodboards
- Thème : Clair / Sombre / Auto ; « Auto » suit Windows et réagit quand Windows change de mode (`themeMode` dans le store ; sans réglage enregistré, c'est Auto).
- Couleur d'accent : 6 pastilles (bleu d'origine, violet, vert, orange, rose, graphite) avec variante claire et sombre, posée sur `--accent` ; l'ombre du bouton principal suit la couleur.
- Section « Moodboards » : fond par défaut (petits points / quadrillage / uni), couleur du fond (couleur de l'appli, blanc, gris clair, gris foncé, noir), aimantation (activée ou non, douce / normale / forte = 3, 6, 12 px), ouverture (là où j'étais / tout afficher). Réglages dans `localStorage` (`form-board-prefs`), lus à l'ouverture d'un moodboard. Les nouveaux moodboards ont `bg` et `pattern` à « auto » et suivent ces réglages ; un moodboard dont le fond a été changé à la main garde le sien. Nouveau fond « Quadrillage » aussi dans le bouton de la barre du moodboard.

- Recherche (Ctrl+K / Ctrl+T) : une section « Pages de base » en tête (Accueil, Recettes, Tableau de bord, Clients, Tarifs, Devis, Factures, Paiements, Tout, Collections, Moodboards, Carte, Corbeille, Réglages), aussi trouvées en tapant leur nom (sans tenir compte des accents) ; Ctrl+Entrée les ouvre dans un nouvel onglet. L'icône de poêle à frire n'apparaît plus dans les résultats.

- Liens vers les Réglages au bon endroit : nouvelle action `openSettings(page, onglet)` (store `settingsTarget`). Tableau de bord : « Ouvrir les réglages » (SIRET manquant…) mène à Mon entreprise > Identité et logo ; les messages sur les plafonds et sur le taux de cotisations mènent à Mon entreprise > Plafonds et cotisations ; le menu de l'appli (sauvegarde) mène à Général.

## 2026-11-03 — Recherche par image dans « Tout »
- Nouvelle commande Rust `ai_embed_image` (empreinte d'une seule image avec le modèle d'IA local, moteur gardé en mémoire après la première recherche) ; `src/biblio/lib/imageSearch.ts` (image réduite à 512 px → empreinte → `nearestBlocks` sur l'index existant) ; état `imageSearch` dans le store de la grille ; pures testées dans `imageSearchPure.ts`.
- Interface : icône appareil photo à droite de la barre de recherche → fenêtre « Importer une image pour effectuer une recherche » (choisir, glisser ou coller Ctrl+V) ; glisser des fichiers sur la page « Tout » affiche deux zones : « Chercher les images semblables » et « Ajouter à la bibliothèque » (le dépôt ajoutait seulement avant). Résultat : la grille montre les blocs les plus ressemblants avec une barre « Autre image / Effacer la recherche ».
- Non essayé dans l'appli réelle au moment de l'écriture (le navigateur de test n'a pas le moteur d'IA).

- Correctif : les deux zones de dépôt de la page « Tout » pouvaient rester bloquées à l'écran ; elles se referment maintenant dès que la souris bouge, qu'une touche est pressée, qu'on clique ou qu'un dépôt a lieu (garde-fou), et la fenêtre « Autre image » n'en déclenche plus.
- Doublons : une image prise dans un carrousel peut maintenant être supprimée seule (avant : « à garder, ne se supprime pas d'ici », donc deux doublons dans des carrousels ne pouvaient jamais être supprimés). Seule l'image part dans la Corbeille Windows, les autres du carrousel restent ; un carrousel vidé disparaît. `deletionPlan` / `inCarousel` (dupes.ts), `deleteFilesForever` (trash.ts), tests mis à jour.

- Doublons : la recherche « quasi identiques » enchaînait les ressemblances de proche en proche (A~B, B~C…) et a fabriqué un groupe de 1 110 images sans rapport, toutes proposées à la suppression. Corrigé (`dupes.rs`) : un groupe est formé autour de son image de départ (distance à elle seule, jamais en chaîne) ; une empreinte qui ressemble à plus de 11 autres (images plates, très simples) est écartée ; un groupe ne dépasse pas 12. Tests Rust ajoutés. La page lit aussi elle-même le dossier des miniatures (elles étaient cassées quand la grille n'avait pas été ouverte avant).

## 2026-11-03 — Menu d'un bloc façon Notion
- Menu de la poignée ⋮⋮ refait (`BlockMenu.tsx`) : champ « Rechercher des actions… » (liste à plat de toutes les actions, y compris chaque type et chaque couleur), nom du type du bloc (Titre 3…), « Transformer en › » avec icônes et coche sur le type actuel (texte, titres 1 à 4, listes, tâches, menu déroulant, code, citation, encadré, titres déroulants 1 à 4), « Couleur › » (dernière couleur utilisée, 10 couleurs de texte, 10 couleurs de fond, coche sur la couleur actuelle), copier le lien du bloc, dupliquer, supprimer avec leurs raccourcis, pied de menu (date de modification de la page, mots et caractères du bloc). Logique pure testée dans `src/lib/blockKinds.ts`.
- Raccourcis dans le texte : Ctrl+D duplique le bloc du curseur (au lieu de dupliquer la page), Alt+Maj+L copie le lien du bloc, Ctrl+Maj+H applique la dernière couleur utilisée (et la retire si le bloc l'a déjà).
- Pas repris de Notion : Commenter, Suggérer des modifications, Demander à l'IA, Skills (sans objet dans Form), Déplacer vers une autre page (à faire), 2 à 5 colonnes, page, équation, bloc synchronisé dans « Transformer en ».

- Blocs colorés façon Notion : coins arrondis (6 px), le fond déborde de 8 px de chaque côté du texte (le texte reste aligné), couleurs de fond de Notion (pastel en clair ; tons sourds en sombre, le jaune d'origine du mode sombre était trop vif).
- Sélection de blocs façon Notion : un rectangle arrondi par bloc, un peu plus large que le texte, avec un mince espace entre deux blocs, couleur de l'accent à 17 % (un bloc coloré garde sa couleur dessous).
- Sélection de blocs, mise au point d'après une capture de Notion : le rectangle dépasse de 10 px à gauche (là où sont les cases et les puces) et de 4 px à droite, 2 px d'écart entre deux blocs, accent à 15 %. Calcul regroupé dans `src/lib/selectionBox.ts` (testé), partagé par l'éditeur et la sélection à la souris.
- Images : on peut les attraper directement (clic maintenu) pour les déplacer, y compris en colonnes ; le bloc d'une image se resserre autour d'elle pour que « déposer à droite » marche. Plusieurs images sélectionnées : bouton « Ranger en grille » (ou touche G) = lignes de 4 colonnes, dernière ligne complétée de colonnes vides (`imageGrid`, testé). « /image » ouvre le choix de fichiers (plusieurs possibles) : une image = un bloc, plusieurs = grille de 4 ; fenêtre fermée sans choix = bloc image vide habituel. Suppr / Retour arrière / Échap agissent sur les blocs sélectionnés même quand le curseur n'est plus dans le texte (sélection à la souris). À venir : case « + Ajouter une image » en fin de grille.
- Bouton « Ranger en grille » retiré (la touche G et /image restent). Grille façon Pinterest : 3 colonnes (2 pour 2 images) qui empilent les images selon leur proportion. Clic sur une image = sélection (Suppr / Retour arrière).
- « /image » redevient comme dans Notion : un bloc « Ajouter une image » avec la fenêtre Charger / Lien (plus d'ouverture directe des fichiers). Ctrl+A comme Notion : 1er appui = texte du bloc, 2e = tous les blocs (puis Suppr efface tout, il reste une ligne vide). La suppression d'un groupe ne retire que les blocs de plus haut niveau.
- Page toute neuve comme dans Notion : sous la page vide, « Premiers pas… » avec des pastilles (Liste de tâches, Base de données, Moodboard, Modèles ▾) ; elles disparaissent dès que la page a du contenu. L'aide « Écris tes notes ici… » disparaît dès la première lettre écrite (`editorHint.ts`).
- Moodboard en fichier : « Exporter » (barre du moodboard, ou menu ··· de sa carte dans Moodboards) enregistre un fichier `.formboard` avec le plan, le titre, l'icône, la couverture et toutes les images ; « Importer » (page Moodboards) le recrée comme nouveau moodboard, sur n'importe quel ordinateur, sans écraser un moodboard du même nom (« (importé) »). Fichier refusé avec une phrase claire s'il est abîmé, étranger ou d'une version plus récente. Logique dans `boardFile.ts` (14 tests) et `boardTransfer.ts`.
- Validé par Victor dans l'app Windows le 2026-11-03 : « tout marche » (recherche par image, doublons, connexion et téléchargements, grille d'images, suppression au clavier, Premiers pas, export/import de moodboard, barre d'outils, démarrage plus rapide). Audit : voir `docs/audit/SOFTWARE_AUDIT_REPORT.md`.
- Éditeur plus proche de Notion (comparaison avec l'aide officielle) : `> ` + espace crée un menu déroulant (la citation reste sur le guillemet), Ctrl+Maj+0 à 8 (texte, titres 1-3, tâche, puce, numéroté, déroulant, code, même sur clavier AZERTY), Ctrl+Entrée (coche une tâche / déplie un menu déroulant / ouvre une sous-page), Ctrl+Alt+T (déplier ou replier tous les menus déroulants), Maj+clic étend la sélection de blocs, Alt+glisser duplique un bloc. Testés dans l'aperçu : Ctrl+Maj+1/4/7, Ctrl+Entrée (tâche et menu déroulant), Ctrl+Alt+T, Maj+clic. Non vérifiés (l'outil de test ne tape pas comme un clavier / pas de vrai glisser) : `> ` et guillemet en tapant, Alt+glisser.
- Suite de la comparaison avec Notion : menu du bloc « Déplacer vers une page… » (le bloc et ses sous-blocs partent à la fin de la page choisie, `appendBlockToContent` testé) ; le pied du menu donne les mots du bloc ET ceux de la page ; Ctrl+F ouvre « Chercher dans la page » (résultats surlignés, compteur, Entrée / Maj+Entrée, Échap ; accents et majuscules ignorés ; `findInPage.ts` testé). Vérifié dans l'aperçu : déplacement d'un bloc vers une autre page, Ctrl+F (5 résultats comptés, passage au suivant, fermeture). `**gras**` et `*italique*` viennent de l'éditeur (non vérifiés à la frappe) ; `~barré~` à un seul tilde n'existe pas (c'est `~~barré~~` ou Ctrl+Maj+S).
- Derniers blocs de Notion ajoutés : « Fil d'Ariane » (chemin de la page, cliquable), « Bouton » (ouvre un lien, ouvre une page ou crée une page ; la roue dentée règle texte et action), « Équation en ligne » (petite formule KaTeX dans une phrase ; clic pour modifier, Entrée valide), et `~texte~` (un seul tilde) barre le texte. Tous dans le menu « / » (groupe Blocs avancés) et le « + ». Vérifiés dans l'aperçu : insertion, bouton qui ouvre la page choisie, fil d'Ariane, formule rendue, retrouvés après rechargement. `~texte~` : non vérifié à la frappe.
- Pages comme Notion : le titre et le texte partent du même bord (avant, le texte était 6 px plus à droite), colonne de 708 px avec jusqu'à 96 px de marge (variable `--page-pad`), 18 px de moins entre le titre et la première ligne.
- Marges recopiées d'une capture Notion (mesurées) : bloc ordinaire = bleu à 6 px du texte à gauche et à droite, 2 px de retrait en haut/en bas (4 px entre deux blocs) ; bloc coloré = fond à 3 px du texte, 4 px d'espace en haut/en bas, bleu à 3 px (côtés) et 2 px (haut/bas) autour du fond.
- Correctif : le champ « Rechercher des actions » du menu d'un bloc ne prenait pas le curseur à l'ouverture (la frappe partait dans la page) ; il le reprend maintenant.


## 2026-11-03 - Finitions : grille, glisser vers une page, tests de bout en bout, avertissements (branche travail, pas publie)
- Bouton « Ajouter une image » sous une grille d'images (les images rejoignent la grille, reclassee). Glisser une image ou un bloc (poignee) sur une page de la liste « Pages » de la barre laterale : il y est deplace (Alt : copie). Corrige aussi l'apercu de glissement qui restait a l'ecran quand l'image changeait de place.
- Tests de bout en bout : Playwright dans Microsoft Edge (rien a telecharger), 22 scenarios dans e2e/, lancer avec npm run e2e (tous reussis). Exclus de vitest.
- Avertissements du lecteur de code : 135 -> 89 (menu du moodboard sorti du rendu, expressions et cles corrigees). Restent 89, surtout des conseils de style React sans bug constate.
- Test de bout en bout ajoute : un devis a partir d'un tarif (total 300 EUR, acompte 30 % = 90 EUR, mention art. 293 B). 22 scenarios reussis. Rapports d'audit mis a jour (89 avertissements, tests de bout en bout).

## 2026-11-03 - Version 0.48.0
- Rangement du depot : rapports d'audit dans docs/audit/, ancien message de depart et script jetable retires, README.md ajoute, anciennes branches de travail supprimees (toutes deja fusionnees), tout fusionne dans main.
- Regroupe tout le travail depuis la 0.47.5 : bibliotheque (recherche par image, doublons, connexion Instagram/Pinterest, telechargements), reglages refaits, partie Notion plus fidele (selection de blocs, raccourcis, Ctrl+F, grille d'images, blocs Bouton / Fil d'Ariane / equation en ligne, deplacer un bloc), export / import de moodboard, demarrage plus rapide, tests de bout en bout.


## 2026-11-03 - Videos dans les pages et les moodboards (branche travail, pas publie)
- `/video` dans une page : on choisit un fichier de l'ordinateur (mp4, m4v, mov, webm, ogv) ou on colle un lien YouTube / Vimeo / Loom. Le fichier n'est jamais copie : seul son chemin est garde (base legere). Si le fichier est deplace ou supprime : « Video introuvable » + bouton pour en choisir un autre. Les anciennes videos de pages restent lisibles.
- Moodboard : Ajouter > Video… (fichier), ou coller un lien YouTube / Vimeo / Loom. La video se deplace et se redimensionne comme une image ; double-clic pour la lire sur place, un clic ailleurs l'arrete. Le glisser-deposer d'un fichier video affiche un message (Windows ne donne pas l'emplacement du fichier dans ce mode).
- Export .formboard : les videos y gardent leur chemin ou leur lien, sans etre copiees ; sur un autre ordinateur un fichier absent affiche « Video introuvable ».
- Tests : 9 nouveaux (src/lib/video.test.ts, boardFile.test.ts) ; 756 tests reussis.


## 2026-11-04 - Version 0.49.0
- Videos : `/video` dans les pages (fichier de l'ordinateur ou lien YouTube / Vimeo / Loom), videos dans les moodboards (Ajouter > Video…, collage d'un lien, ajout depuis l'onglet « Tout » de la bibliotheque). Lecture au survol (sans le son), double-clic pour le son et les commandes ; les fichiers ne sont jamais copies (seul leur emplacement est garde).
- Rangement : ancien dossier Social Saver supprime (la bibliotheque vit dans Bibliotheque).


## 2026-11-04 - Menu des onglets comme Notion, correctif du classement (branche travail, pas publie)
- Clic droit sur un onglet : Copier le lien, Dupliquer l'onglet, Epingler cet onglet (reste a gauche, sans croix, jamais ferme par « fermer les autres »), Options de la page…, Rouvrir le dernier onglet ferme, Fermer l'onglet / les autres / a gauche / a droite. Non repris de Notion : Actualiser, groupes d'onglets, nouvelle fenetre.
- Correctif : « Refaire le classement » (Bibliotheque) affichait « RangeError: offset is out of bounds » quand aucune image n'etait rangee a la main ou par tableau (aucun exemple : taille des empreintes calculee a 0). La taille vient maintenant des images a classer ; les types decrits en mots fonctionnent sans exemple.
- Tests : 11 nouveaux (src/lib/tabs.test.ts, neighbours.test.ts) ; 767 reussis.


## 2026-11-04 - Import des recettes Notion et des inspirations (branche travail, pas publie)
- Recettes Notion (export .zip, 43 fiches) : 17 etaient deja dans Form (meme lien Instagram / YouTube), 26 manquaient. Elles sont ecrites dans `Bibliotheque\recette` (un dossier par recette, recette.json + recette.md), au meme format et avec les memes regles que les autres : categorie, portions, ingredients a cocher, etapes numerotees (sous-titres quand la recette a plusieurs parties), notes, lien d'origine. Sans photo (Victor les ajoutera). A reprendre dans Reglages > Bibliotheque > Recettes (« reprendre les recettes du dossier ») : aucune recette existante n'est ecrasee.
- Incoherences corrigees et signalees dans les Notes de chaque fiche (ex. tiramisu : cacao et speculoos, houmous : jus de citron, dahl : bouillon / pulpe de tomate, buns au tilleul : sel). 3 fiches vides dans Notion (Cake sale a la feta, Couscous, Moussaka) importees comme fiches a completer.
- Inspirations (`D:\Inspi & autres`, 1 742 fichiers, 1,30 Go) copiees (la source reste intacte, verification fichier par fichier : 0 difference) dans `Bibliotheque\images ajoutees`, sous-dossiers conserves. La bibliotheque les lit au prochain demarrage : miniatures, couleurs, empreintes IA et classement suivent tout seuls.
- Bibliotheque : chaque sous-dossier de « images ajoutees » (3d, Photo, Art graphique, A trier…) devient aussi une collection a son nom, en plus de « Images ajoutees » (src/biblio/lib/scan.ts + 2 tests).


## 2026-11-04 - Onglets comme dans Notion (branche travail, pas publie)
- Repere : la video d'un Notion de Victor (ecran enregistre) : onglets de meme largeur, « + » juste apres le dernier, aucun onglet ne disparait sauf s'il est ferme, un clic dans une page change le contenu de l'onglet, le bouton + ouvre « Ouvrir dans un nouvel onglet… », clic droit : dupliquer, etc.
- Un clic sur une page de la barre laterale ou sur un ecran (Accueil, Devis, Tout, Moodboards…) change le contenu de l'onglet actif ; Ctrl+clic, clic molette, « Nouvel onglet » du menu et le bouton + en ouvrent un autre. Fini l'onglet « fantome » qui apparaissait ou disparaissait selon l'ecran.
- Tous les onglets ont la meme largeur (180 px, ils se resserrent ensemble quand il y en a beaucoup) ; la croix s'affiche au survol et sur l'onglet actif ; il reste toujours au moins un onglet. Au demarrage : un onglet « Accueil » (actif) et, a cote, la derniere page consultee.
- L'onglet d'un ecran de la bibliotheque suit la page choisie (Tout, Collections, Moodboards, Carte).
- Tests : 4 scenarios de bout en bout (e2e/tabs.spec.ts) ; 26 scenarios et 769 tests reussis.


## 2026-11-04 - Precedent / Suivant propres a chaque onglet (branche travail, pas publie)
- Chaque onglet garde son propre historique (50 pas) : changer son contenu (clic dans la barre laterale, lien, ecran) range l'ancien dans son « Precedent » ; « Precedent » et « Suivant » (boutons, menu, Alt+fleches) ne jouent que dans l'onglet actif. Un nouveau contenu efface le « Suivant ». Dupliquer un onglet copie son historique ; fermer, epingler ou deplacer un onglet le garde avec lui. Les pages supprimees ou a la corbeille sont sautees.
- Mettre a la corbeille la page qu'on regarde passe a l'onglet voisin ; il reste toujours un onglet (Accueil si besoin).
- L'ancien historique commun (navBack / navForward) est retire. Le nom de l'onglet d'un ecran de la bibliotheque change quand on choisit une autre page dans la barre laterale (pas quand elle change depuis l'interieur de la bibliotheque).
- Tests : 6 nouveaux (tabs.test.ts) + 1 scenario de bout en bout ; 775 tests et 27 scenarios reussis.


## 2026-11-04 - Onglets : glisser-deposer, largeur corrigee, « + » (branche travail, pas publie)
- On deplace un onglet en le glissant (trait bleu a l'endroit ou il se posera). L'onglet actif reste le meme et chaque onglet garde son historique ; les onglets epingles restent groupes a gauche.
- Correctif : la largeur de 180 px des onglets n'etait pas appliquee (l'onglet Accueil ne faisait que 82 px) ; elle l'est maintenant (test : au moins 170 px).
- Correctif : le « + » (Nouvel onglet) remplacait l'onglet actif pour « Recettes », les clients et les tarifs ; ils s'ouvrent maintenant dans un nouvel onglet, comme les autres choix.
- Le message « Sauvegarde du … effectuee. » en haut de l'ecran est supprime (un echec de sauvegarde reste signale).
- Tests : 4 nouveaux (moveTab) + 2 scenarios de bout en bout ; 779 tests et 29 scenarios reussis.

- Reglages : la barre de sous-navigation (Ma bibliotheque / Telechargement / Recettes…, Identite et logo / Factures et TVA…) n'occupe plus toute la largeur : elle epouse ses onglets (composant SubNav, w-fit).

- Recettes > Gerer les categories : un bouton « Ajouter » (a cote du champ « Nouvelle categorie… ») valide la nouvelle categorie ; avant, seule la touche Entree le faisait et rien ne l'indiquait. Test de bout en bout (e2e/recipes.spec.ts).


## 2026-11-04 - Categorie « Decouverte », types « Ceramique » et « IA », « + » (branche travail, pas publie)
- Recettes : nouvelle categorie « Decouverte » (🧭) pour les recettes originales. Elle est dans les categories de depart et, pour la base existante, ajoutee une seule fois a l'ouverture de « Recettes » (reglage `recipes_discovery_category` : si Victor la supprime ou deplace des recettes, elle ne revient pas). Rangees dedans une seule fois : huile de feuilles de figuier, faux thon a la pasteque, farine de tilleul et buns, boisson chocolatee aux fruits de tilleul, sirops de lilas et de sureau, osmanthus blue coconut, boisson poire-osmanthus-oolong.
- Recettes > Gerer les categories : le « + » est un vrai bouton (sans texte, il met le curseur dans le champ ; avec du texte, il ajoute) en plus du bouton « Ajouter » et de la touche Entree.
- Barre d'onglets : le « + » et les boutons de gauche sont centres sur la hauteur des onglets.
- Bibliotheque / IA locale : deux nouveaux types, « Ceramique » et « IA » (images generees par IA), decrits en mots pour l'IA (comme Typo et Recette). Les dossiers deja ranges de « images ajoutees » donnent leur type a leurs images, qui servent d'exemples a l'IA pour classer le reste, dont « A trier » : Art graphique → Art graphic, 3d → 3D & CGI, Architecture → Architecture & Interior design, Photo → Photography & Clip, Couture & Sappes → Fashion & sewing projects, Meuble & Objets deco → Product design & objects, Ceramique → Ceramique, IA → IA. « Motion », « Aerotecc », « Autres » et « A trier » n'ont pas de type propre.
- Tests : 7 nouveaux, anciens tests mis a jour ; 786 tests et 30 scenarios de bout en bout reussis.


## 2026-11-04 — Types Céramique et IA visibles dès l'ouverture

**Fait**
- Les types de départ (dont Céramique et IA) n'étaient créés que sur « Mettre à jour » : ils sont maintenant créés à l'ouverture de la bibliothèque et avant chaque classement.
- Règle de classement passée à la version 9 : Form refait le classement une fois au démarrage pour que les nouveaux types servent.

**Reste**
- Victor vérifie dans la bêta que Céramique et IA apparaissent dans les types d'image.

- (2026-11-04, suite) Les dossiers de « images ajoutées » (IA, Ceramique…) sont lus une fois au premier démarrage, même si la mise à jour du jour est déjà faite : sans cela, l'IA ne les connaissait pas et les types restaient à 0.

- (2026-11-04, suite) Clic droit sur une page affichée en carte ou en ligne (recettes, bases, accueil, liens de page) : « Ouvrir » / « Ouvrir dans un nouvel onglet » ; le clic du milieu ouvre aussi dans un nouvel onglet. Composant PageContextMenu, attribut data-page-id.

- (2026-11-04, suite) Photos des recettes : 19 images du dossier « Nouveau dossier » copiées dans Bibliotheque\recette\<recette>\photo-1.*. Le bouton « reprendre les recettes du dossier » donne maintenant leur photo aux recettes déjà présentes qui n'en ont pas (sans rien écraser d'autre). Restent sans photo : Cake salé à la feta, Couscous, Poulet tikka masala, Salade croquante, Sirop de fleurs de sureau, Sirop de lilas, Tiramisu aux spéculoos.

- (2026-11-04, suite) 3 photos de plus copiées dans Bibliotheque\recette (Poulet tikka masala, Sirop de fleurs de sureau, Sirop de lilas). Restent sans photo : Cake salé, Couscous, Salade croquante, Tiramisu (Victor : « pas grave »).

- (2026-11-04, suite) Recettes : la photo reprise du dossier devient aussi la couverture (et donc la miniature de la carte), pour les recettes déjà présentes sans couverture comme pour les nouvelles.

- (2026-11-05) Carte : le bouton « Plus pareil » s'appelle maintenant « Similaire ».


## 2026-11-05 - Version 0.50.0

**Fait**
- Version définitive 0.50.0 : onglets façon Notion (largeur égale, glisser-déposer, dupliquer, Précédent/Suivant par onglet), barres de sous-navigation ajustées, catégorie de recettes « Découverte », types d'image « Céramique » et « IA » appris par l'IA locale à partir de leurs dossiers, clic droit / clic du milieu « Ouvrir dans un nouvel onglet », photos de recettes reprises du dossier (couverture et miniature), bouton « Similaire » sur la carte.
- 788 tests automatiques et 31 tests de bout en bout passent.

**Reste**
- Victor installe la 0.50.0 et vérifie.


## 2026-11-05 — Moodboard : navigation, outils sur les images, recadrage

**Fait**
- Molette : monter / descendre ; Ctrl (ou Maj) + molette : gauche / droite ; Alt + molette : zoom.
- Espace : plus de bouton déclenché par erreur (la fenêtre qui s'ouvrait 1 s) ; Espace ne sert qu'à déplacer la toile.
- Menu clic droit : « Disposition » s'ouvre à droite, en dehors du menu.
- Outils Rotation, Échelle, Déformation et Miroir : ils marchent aussi sur les images, notes et textes (clic sur l'élément, puis glisser ; Miroir : un clic, Alt = haut-bas). Nouveau champ `skew` pour la déformation.
- Outil Modelage retiré de la barre.
- Nouvel outil Recadrage pour les images (barre d'outils ou clic droit > Recadrer) ; « Annuler le recadrage » dans le menu. Champ `crop`.
- 792 tests automatiques, 31 de bout en bout.

**Reste**
- Victor teste ces outils dans l'appli.

- (2026-11-05, suite) Moodboard : la pipette marche sur les images (clic = couleur du point en remplissage et copiée dans le presse-papiers ; Alt + clic = contour).

- (2026-11-05, suite) Barre d'outils du moodboard : la liste d'un groupe d'outils s'ouvre juste à droite de l'outil cliqué.

- (2026-11-05, suite) Moodboard : bouton « Aucun » (carré blanc barré de rouge, comme Illustrator) sous le remplissage et le contour : fond ou contour transparent ; à côté, bouton « Couleur ».


## 2026-11-05 — Moodboard : zoom, verrouillage, mesures, barre fine

**Fait**
- Indicateur de zoom en bas à droite (− / % cliquable pour revenir à 100 % / + / Tout afficher).
- Verrouiller un élément (clic droit > Verrouiller) : il ne se choisit plus à la souris (cadenas affiché) ; « Déverrouiller tout » dans le clic droit de la toile.
- Panneau « Mesures » (barre du haut) : X, Y, largeur, hauteur, rotation, opacité de l'élément choisi.
- La barre latérale se replie en entrant dans un moodboard et revient en le quittant.
- Barre d'outils du moodboard un peu plus fine (deux colonnes plus étroites).

**Reste**
- Victor teste dans l'appli ; il a validé l'idée n° 4 de la liste (à préciser).

- (2026-11-05, suite) Moodboard : le bloc de zoom en bas à droite était un doublon de celui du bas à gauche (−, %, +) : retiré. Le bouton « Tout afficher » reste dans la barre du haut (Ajuster).

- (2026-11-05, suite) Moodboard : plus d'ombre derrière les images et les vidéos.

- (2026-11-05, suite) Moodboard : images et vidéos sans coins arrondis ; le sous-menu « Disposition » s'ouvre toujours à droite (le menu clic droit se décale pour lui laisser la place).


## 2026-11-05 - Version 0.51.0

**Fait**
- Version définitive 0.51.0 : tout ce qui a été fait sur les moodboards depuis la 0.50.0 — molette (monter/descendre, Ctrl gauche/droite, Alt zoom), Espace corrigé, sous-menu « Disposition » toujours à droite, outils Rotation / Échelle / Déformation / Miroir et pipette sur les images, outil Recadrage, verrouillage, panneau « Mesures », fond « Aucun » transparent, barre d'outils plus fine, barre latérale repliée dans un moodboard, images sans ombre ni coins arrondis, bouton « Similaire » ; et côté bibliothèque / recettes : types Céramique et IA, photos de recettes en couverture, clic droit « Ouvrir dans un nouvel onglet ».
- 794 tests automatiques et 31 tests de bout en bout passent.

**Reste**
- Victor installe la 0.51.0 et vérifie.

## 2026-11-05 — Fin de la collection « Images ajoutées »
- Les images ajoutées à la main ne créent plus de collection « Images ajoutées » ; celle qui existait est retirée au démarrage (les images restent dans la bibliothèque). Les sous-dossiers (IA, Ceramique…) restent des collections pour l'apprentissage de l'IA.
- Suppression d'une collection : confirmation plus claire (« Non » / « Oui, supprimer »), bouton bloqué pendant la suppression.
- Reste : Victor teste en bêta.

## 2026-11-05 — Version 0.51.1 (officielle)
- Version officielle qui reprend tout le travail de la branche `travail` (moodboards, types Céramique et IA, photos de recettes, fin de la collection « Images ajoutées »). `main` rattrape `travail`.
- Correction : la fenêtre « Modifier ton tableau » laissait passer les clics (elle était posée dans un cadre qui les ignore) : « Supprimer » ouvrait un autre tableau. Elle est maintenant posée tout en haut de la page.

## 2026-11-06 — Tableaux Pinterest : affichage et suppression
- La page Collections affiche maintenant « Mes tableaux Pinterest » (ton compte), qui n'était pas branchée.
- Tous les tableaux Pinterest (les tiens et ceux d'autres comptes) ont une corbeille au survol : on choisit de garder les images ou de les mettre à la corbeille de la bibliothèque.
- Reste : Victor teste en bêta.

## 2026-11-07 — Version 0.51.2 (officielle)
- Reprend la bêta : section « Mes tableaux Pinterest » dans Collections ; corbeille sur chaque tableau Pinterest (garder ou mettre à la corbeille ses images) ; fin de la collection « Images ajoutées » ; fenêtre « Modifier ton tableau » qui ne laisse plus passer les clics.
- Incident : la base de la vraie Form était abîmée. Restaurée depuis la sauvegarde automatique du 07/11 à 14h12, collections recopiées depuis Form Travail. Anciennes bases gardées (form.corrompue-07-11.db…).

## 2026-11-07 — Collections : crayon, clic droit, ordre
- Les tableaux Pinterest ont aussi le crayon : nom, description, couverture, et suppression (garder ou mettre à la corbeille les images) dans la même fenêtre.
- Clic droit sur une carte de collection : Ouvrir, Modifier le tableau…, Changer la couverture…, Supprimer… (plus le menu du navigateur).
- Ordre des images : les plus récentes en haut (Pinterest : numéro d'épingle le plus grand d'abord).
- Reste : Victor teste en bêta.
- La croix de la pastille « Collection … » fait un pas en arrière (page Collections, ou le tableau parent) au lieu d'aller sur « Tout ».

## 2026-11-07 — Version 0.51.3 (officielle)
- Reprend la bêta 45 : crayon et réglages sur les tableaux Pinterest, menu clic droit sur les cartes de collection, images les plus récentes en haut, croix du filtre de collection qui revient à la page Collections.

## 2026-11-07 — Export des images d'un moodboard en dossier
- Bouton « Images » dans la barre du moodboard et entrée « Exporter les images en dossier… » dans le menu d'une carte : on choisit où, Form crée « Titre - images » avec 001.jpg, 002.png… (ordre de lecture de la toile, sans doublon, images d'origine sans recadrage).
- Nouvelle permission de création de dossier (fs:allow-mkdir).
- Reste : Victor teste en bêta.
- Correctif de l'export des images : les images sont décodées à la main (la fenêtre de Form refusait de « télécharger » une adresse data:, d'où « Failed to fetch » et un dossier vide).

## 2026-11-08 — Mesures : molette et petites flèches
- Dans le panneau Mesures du moodboard, chaque champ (X, Y, Largeur, Hauteur, Rotation, Opacité) change à la molette (au survol), avec les petites flèches haut/bas ou les touches ↑ ↓. Maj = par 10, Alt = par 0,1.

## 2026-11-15 — Images ajoutées dans un dossier : elles vont dans le tableau du même nom
- Un dossier de « images ajoutées » (Art graphique, Architecture, 3d…) range maintenant ses images dans le tableau Pinterest qui porte le même nom (ou presque : Art graphique → Art graphic), au lieu d'afficher une collection de plus. Si aucun tableau ne correspond (Ceramique, IA, Motion…), le dossier reste une collection.
- Les images restent aussi dans la collection du dossier (cachée quand un tableau correspond) : c'est elle qui sert à l'IA pour apprendre les types.
- Reste : Victor teste en bêta.

## 2026-11-15 — Sous-tableaux Pinterest
- Les sous-tableaux de mes tableaux Pinterest (sections) avaient disparu avec les collections « man:pin » supprimées. Ils sont remis comme sous-tableaux des tableaux Pinterest (opération sur la base, depuis la sauvegarde du 11/11).
- Supprimer un tableau Pinterest supprime aussi ses sous-tableaux (sinon ils restaient orphelins et invisibles).
- Pas envoyé sur GitHub (demande de Victor : seulement sur demande).

## 2026-11-22 — Reprendre la connexion Instagram / Pinterest de l'autre Form
- Instagram renvoie Victor sur la page de départ quand il se connecte dans la fenêtre de Form. Nouveau bouton « Reprendre la connexion de l'autre Form » (Réglages > Bibliothèque > Téléchargement) : Form reprend les cookies de l'autre version (Form Travail ou la vraie Form), sans repasser par le site. Message clair si la connexion de l'autre version a expiré.
- Rust : `login_import`, `parse_netscape` (+ 2 tests). Compilé et testé ; pas essayé dans l'appli. Pas envoyé sur GitHub.

## 2026-11-22 — Fabrication de la bêta qui échouait (DirectML.dll)
- Les bêtas 50 et 51 échouaient sur GitHub : « resource path `DirectML.dll` doesn't exist ». Le script build.rs peut passer avant que `ort` dépose la DLL ; ça marchait tant que le cache de GitHub la gardait.
- build.rs pose un fichier vide si la DLL manque ; bêta et version officielle remplacent ce fichier par la vraie DLL après compilation et s'arrêtent si elle est absente ou vide (moins de 1 Mo).
- Vérifié : compilation à froid en local OK. Pas encore vérifié sur GitHub. Pas envoyé.
- La bêta 52 passait la compilation mais ne trouvait pas DirectML.dll à côté de l'exécutable (ort ne l'y copie pas sur GitHub). L'étape de fabrication la cherche aussi dans le dossier de téléchargement d'ort (même fichier, vérifié) et affiche ce qu'elle voit si elle ne la trouve pas. Testé en local ; pas encore sur GitHub.
- La bêta 53 voyait bien les DLL sur GitHub mais elles faisaient « 0 octet » (des liens, pas de vrais fichiers). Nouvelle méthode : l'étape télécharge DirectML.dll directement chez Microsoft (paquet officiel Microsoft.AI.DirectML 1.15.4, même fichier qu'ort, empreinte SHA256 vérifiée), dans la bêta et dans la version officielle. build.rs ne copie plus qu'une vraie DLL (plus de 1 Mo). Étape testée en local ; pas encore envoyée.
- Bêta 54 fabriquée avec succès et installée par Victor. Connexion Instagram (« Reprendre la connexion de l'autre Form ») : marche chez lui. Reste à tester dans la bêta : sous-tableaux Pinterest, Art graphique, clic droit sur les collections, ordre des images.

## 2026-11-22 — Corbeille des images et image seule de carrousel
- Grande vue d'une image : « Mettre cette image à la corbeille (N sur M) » retire seulement l'image affichée d'un carrousel ; « Annuler » la remet. Si c'était la dernière, tout le carrousel part.
- Nouvelle table lib_trashed_files (migration 022) : la ligne du fichier y attend ; lib_forgotten_files : une image de carrousel supprimée définitivement n'est plus réimportée (même si gallery-dl la retélécharge).
- La Corbeille de la barre latérale montre maintenant les images (onglet « Images ») en plus des pages. Bouton « Restaurer » sur chaque image, double-clic pour voir en grand, badge carrousel.
- Tests : trashPlan.test.ts (8 tests, 814 au total). Requêtes essayées sur une copie de la vraie base Form Travail (retirer, restaurer : même carrousel, même ordre). Pas encore essayé dans l'app. Pas envoyé.

## 2026-11-22 — Nouvelles images Instagram rangées dans « Autres »
- Constat (copie de la base Form Travail) : les 77 posts Instagram téléchargés aujourd'hui sont bien dans la base (seuls 4 fichiers du dossier n'y sont pas : 2 .mp3 et 2 images ajoutées), mais tous classés « Autres » : le classement est passé avant que l'IA ait analysé ces images (83 blocs sans empreinte).
- Correction : une image pas encore analysée ne reçoit plus « Autres » (elle attend) ; countUnclassified ne compte plus ces images ; à la fin de chaque analyse IA, le classement repasse même si quelques images ont raté (avant : seulement si toutes étaient analysées).
- 14 958 (IA) contre 16 900 (dossier) : normal, l'IA compare les images ; les 1 841 vidéos et les fichiers introuvables ne comptent pas dans ce chiffre.
- Tests : 816. Pas encore essayé dans l'app. Pas envoyé.
- Recherche par image : elle ne voit que les images déjà analysées par l'IA. Message ajouté sous le résultat : « N images pas encore analysées par l'IA : elles ne peuvent pas encore apparaître ici ». Pas envoyé.

## 2026-11-23 — L'IA n'analysait plus les nouvelles images ; moodboards
- Constat : aucune image analysée par l'IA depuis le 4 novembre (223 fichiers du téléchargement Instagram du 22/11 sans empreinte). Conséquence : absentes de la recherche par image et du classement.
- Le moteur d'IA lui-même marche (essai sur ces miniatures, carte graphique OK). Cause : à la fin des miniatures, l'analyse partait avant que les miniatures soient écrites en base, ne trouvait rien et ne repassait jamais ; et un premier branchement de l'IA sans calcul (écran des réglages ouvert) empêchait le rattrapage suivant.
- Corrigé : la bibliothèque lance l'analyse une fois les miniatures (et celles des vidéos) écrites ; au démarrage, les images en attente sont toujours rattrapées ; une analyse demandée pendant une autre est refaite juste après ; une erreur d'enregistrement des empreintes s'affiche au lieu d'être tue. Test : `embedQueue.test.ts`.
- Moodboards : la barre latérale ne se replie plus toute seule en ouvrant un moodboard (demande de Victor).
- Reste : bêta à fabriquer sur demande (« Envoie ») ; vérifier ensuite que les 223 images sont analysées et retrouvées par la recherche par image.
- Démarrage : Form s'ouvre sur l'Accueil seul ; la dernière page consultée n'est plus rouverte (demande de Victor).
- Glisser des blocs « maison » (`src/lib/pointerDrag.ts`) : la poignée ⋮⋮ et les images ne passent plus par le glisser du navigateur. Pendant le glisser : la molette fait défiler la page, la page défile toute seule près du haut / bas (plus vite tout contre le bord, `dragScroll.ts` + tests), un aperçu du bloc suit la souris, Échap annule ; prendre la poignée d'un bloc sélectionné emporte toute la sélection. Le dépôt reste celui de BlockNote (entre deux blocs, colonnes, barre latérale, Alt = copie). Vérifié dans le navigateur intégré par un geste simulé ; à confirmer à la souris dans la bêta.
- Liste des écarts avec Notion : `docs/NOTION-VS-FORM.md`.
- Lot 1 Notion (gestes de l'éditeur) : Ctrl+/ ouvre le menu des actions du bloc ou des blocs sélectionnés (transformer, couleur texte / fond, dupliquer, déplacer vers une page, copier le lien, supprimer), avec recherche par début de mot en français ou en anglais (`lib/blockActions.ts` + tests) ; Tab / Maj+Tab décalent tous les blocs sélectionnés ; Ctrl+Maj+9 transforme la ligne en sous-page ; commandes « / » qui agissent sur le bloc (/rouge, /fond bleu, /dupliquer, /supprimer, /déplacer), montrées seulement après deux lettres. Entrée / Retour arrière : le comportement de BlockNote est déjà celui de Notion (puce vide → texte, Retour arrière au début : texte, puis ressortir, puis fusionner). Vérifié dans le navigateur intégré (Ctrl+/, Tab sur sélection, fond rouge sur 2 blocs) ; le menu « / » est à essayer au vrai clavier.

## 2026-11-23 — Recettes : 12 recettes Instagram, versions sans viande, planning de la semaine (étape 1)
- 12 recettes tirées des vidéos Instagram du 22/11 (son transcrit avec faster-whisper, texte à l'écran, quantités complétées et signalées dans les notes) ; ajoutées par « Reprendre les recettes du dossier ».
- 14 recettes avec viande ou poisson : une partie « Version sans viande » / « Version sans poisson » ajoutée en bas (ingrédients complets, ce qui change, conseil nutrition). Écrit dans la base Form fermé ; copie de sécurité `form.avant-sans-viande-20261123-215836.db`.
- Planning repas, étape 1 : bouton « Semaine » dans Recettes → 7 jours × midi / soir. Glisser une recette de la colonne de gauche ou « + » dans une case ; nombre de personnes par repas (par défaut celui de la recette) ; déplacer un repas en le glissant ; semaine précédente / suivante ; copier la semaine précédente ; vider. Enregistré dans les réglages (`meal_plan`). Logique `lib/mealPlan.ts` + 16 tests. Vérifié dans le navigateur intégré (ajout, glisser, personnes, rechargement, copie).
- Reste (plan validé) : 2 liste de courses, 3 meal prep (séance de cuisine unique), 4 base nutritionnelle Ciqual, 5 bilan et conseils nutrition.
- Planning repas, étape 2 : onglet « Liste de courses » dans la Semaine. Additionne les ingrédients des repas prévus au prorata des personnes (portions de la recette), reconnaît les unités (g/kg, ml/cl/L, cuillères, gousses, boîtes…), fusionne le même ingrédient (pluriels, accents, apostrophes), arrondit les pièces à l'unité au-dessus, ignore l'eau, sépare « Sel et poivre ». Rangement par rayon. Version sans viande utilisée quand la recette en a une (et « le tzatziki de la recette » reprend le bon groupe). Cases à cocher et articles ajoutés à la main, enregistrés par semaine (`shopping_lists`) ; « Copier la liste » (texte sans les articles cochés). Logique `lib/shoppingList.ts` + 22 tests, essayée sur de vraies recettes ; vérifié dans le navigateur intégré.
- Planning repas, étape 3 : onglet « Meal prep » dans la Semaine. Une seule séance de cuisine pour les recettes prévues : à lancer en premier (trempage la veille, four préchauffé, riz/quinoa en lot), mise en place commune (légumes et aromates de toute la semaine coupés en une fois, les communs en tête, herbes et concombre à part), plats dans l'ordre (four d'abord puis du plus long), durée estimée ; jour de la séance réglable. « Ranger et réchauffer » : pour chaque repas, frigo / congélateur / jour même / boîte selon le délai et le plat (curry 4 j et congélation, riz 3 j, croustillant et avocat le jour même…), conseils (crème à ajouter au réchauffage, herbes au service). Idées de meal prep : trios de recettes sans viande qui se gardent bien, partagent des ingrédients et varient les protéines, à « Mettre dans cette semaine » (pour N personnes). Logique `lib/mealPrep.ts` + 21 tests (dont pièges : « c. à soupe » ≠ soupe, paneer ≠ pané, pâte d'ail ≠ pâtes) ; essayé sur les 119 vraies recettes ; vérifié dans le navigateur intégré.
- Notés pour les étapes 4-5 (captures de Victor) : panneau « Infos nutritionnelles » par personne (allergènes, macros en % de l'objectif du jour, oméga 3/6, fibres, sodium) et « Suivi quotidien » (bande de jours, journal en texte libre, % de la journée, onglet Bilan nutritionnel).
- Planning repas, étape 4 : base nutritionnelle. Table officielle Ciqual 2020 (ANSES, Licence Ouverte Etalab 2.0 ; récupérée via la copie de l'Internet Archive car ciqual.anses.fr était en maintenance, fichier identique à celui de data.gouv.fr du 03/07/2020). `scripts/ciqual_build.py` en tire `src/data/ciqual2020.json` (3 185 aliments × 30 nutriments, chargé à part seulement quand on ouvre la nutrition) ; « traces » = 0, « < x » = x/2, « - » = inconnu (jamais inventé) ; énergie complétée (valeur avec fibres, sinon calcul UE 4/4/9/2). `lib/nutrition.ts` : reconnaissance des ingrédients (≈ 150 correspondances sûres + recherche par mots exigeante, mots d'unité retirés), poids en grammes (table d'équivalences + pièces), nutrition par personne, repères journaliers adultes (ANSES/EFSA). Panneau « Infos nutritionnelles » repliable dans chaque recette (version sans viande par défaut, bascule vers l'origine), détail des ingrédients avec « Changer » (choix enregistré pour cet ingrédient dans toutes les recettes, `nutrition_matches`) ou « Ne pas compter ». 13 tests ; essayé sur les 441 ingrédients des 119 recettes.
- Corrigé au passage : dans une page, relâcher un clic commencé dans un champ ou un panneau renvoyait le curseur à la fin du texte (la frappe partait dans la page).
- Planning repas, étape 5 (code fait, vérification à l'écran à terminer) : onglet « Nutrition » dans la Semaine. « Bilan de la semaine » : journée type (moyenne d'un repas × 2) comparée à 70 % des repères ; conseils sans viande (fer visé plus haut, vitamine C repas par repas et thé/café à distance, protéines légumineuse + céréale, oméga-3, calcium, zinc, fibres, sel, saturés, variété, accompagnements non comptés, rappels B12, iode, vitamine D en hiver) avec aliments et recettes de Victor qui aident. « Suivi quotidien » : bande de jours, texte libre par jour (« 1 café », « 1 portion de Chana masala »), « Ajouter les repas prévus », % de la journée par nutriment (`food_journal`). `lib/nutritionAdvice.ts` (11 tests), `lib/foodJournal.ts` (5 tests). Vérifié dans le navigateur intégré le 24/11 (bilan, conseils, suivi : repas prévus ajoutés, café et kiwi reconnus, journal enregistré).

## 2026-11-24 — Recettes : saisons, cueillette, « Mes meal preps »
- Saisons (`lib/seasons.ts` + 5 tests) : calendrier des fruits et légumes frais (Belgique / nord de la France ; conserves, surgelés et secs ignorés). Planning : pastille verte (de saison) ou orange (hors saison) devant chaque recette, case « De saison d'abord ». Idées de meal prep et recettes conseillées en nutrition : celles d'une autre saison sont écartées, les plats de saison passent devant ; cartes « hors saison » (avec l'équivalent : tomates en conserve…) et « de saison ce mois-ci » dans le bilan.
- Cueillette (`lib/forage.ts` + 6 tests, `ForageBanner.tsx`) : en haut de Recettes, « C'est le moment de cueillir » / « Bientôt » (30 jours avant) pour les plantes sauvages des recettes (fleurs de sureau, feuilles / fleurs / fruits de tilleul, lilas, ail des ours, mûres, baies de sureau…), avec conseil de cueillette ; calendrier de l'année replié. En novembre : pas d'alerte, calendrier de 7 plantes. Pas encore de notification Windows.
- Mes meal preps (`MyMealPreps.tsx`) : dans Semaine > Meal prep, partie « Mes meal preps ». Choisir des plats (recherche), Form conseille ceux qui iraient avec (se gardent, ingrédients en commun, apportent une autre protéine, de saison ; avertissement si hors saison ou à manger le jour même ; les variantes du même plat sont écartées), ou partir d'une idée. Nom + portions par plat → enregistré (`meal_preps`). Fiche : plats, à lancer en premier, mise en place commune, plats dans l'ordre avec étapes, conservation et réchauffage, courses par rayon (cases à cocher), « Copier la fiche », « Mettre dans la semaine » (lundi à vendredi midi et soir), renommer, supprimer. Logique `lib/mealPrep.ts` (30 tests). Vérifié dans le navigateur intégré avec les 119 vraies recettes (composition, enregistrement, fiche, mise dans la semaine).
- Reste : notification Windows pour la cueillette (si Victor le veut) ; lots Notion 2-5 et outil de récupération des fichiers introuvables en attente de son accord.

## 2026-11-24 — Refonte Recettes, lot 1 : onglets et accueil cuisine
- Questionnaire avec Victor (cuisine seul, midi et soir, un peu de meal prep + au jour le jour, Tournai, végé par défaut, pas de suivi du frigo). Plan de refonte en 6 lots validé : 1 onglets + accueil, 2 accueil complet (idées du jour, meal prep 3 jours, cueillette autour de Tournai), 3 vignettes et tris, 4 nouveau choix des plats, 5 végé partout, 6 restes et duplication.
- Lot 1 : onglets toujours en haut de Recettes (Accueil · Recettes · Planning · Courses · Meal prep · Nutrition) ; le bouton « Semaine » disparaît ; l'onglet ouvert est gardé quand on revient d'une recette. Accueil cuisine (`KitchenHome.tsx`) : date du jour, fruits et légumes de saison du mois, cueillette (phrase quand il n'y a rien à cueillir). Un repas ajouté compte 1 personne par défaut. Vérifié dans le navigateur intégré.
- Lot 2 : accueil cuisine complet. « À cueillir autour de Tournai » : toutes les plantes de la saison (en cours ou dans le mois), même sans recette, avec où les trouver (haies, bords de l'Escaut, avenues de tilleuls…), celles des recettes en premier ; nèfles ajoutées ; plantes de jardin (figuier, verveine) seulement si une recette les utilise (`forageNearby`, 2 tests). « Idées pour aujourd'hui » : 6 plats sans viande, de saison d'abord, pas déjà prévus cette semaine, une protéine et une variante de plat chacun, qui changent chaque jour (`lib/kitchenIdeas.ts`, 5 tests) ; photo, temps, vignette « de saison », boutons « Ce midi » / « Ce soir » (ajout au planning, 1 personne) ; ce qui est prévu aujourd'hui. « Idées de meal prep » : 3 jours (deux plats) ou la semaine (trois plats), « Prévoir à partir de demain » remplit midi et soir sans écraser un repas déjà prévu, y compris sur la semaine suivante (`suggestIdeas(…, size)`, `prepMeals`, 2 tests) ; lien vers la séance de cuisine. Vérifié dans le navigateur intégré.
- À faire au lot 5 : les titres des idées montrent encore le nom d'origine (« Butter chicken ») alors que la version végé est utilisée.
- Lot 3 : vignettes et tris dans l'onglet Recettes. Sur chaque carte (posées sur la photo, sans changer la taille) : « De saison » ou « Hors saison », « Végé » (recette sans viande ou avec sa version sans viande), temps (propriété « Préparation », sinon estimé d'après les étapes). Barre de filtres : De saison, Temps (30 min ou moins / 30 min à 1 h / plus d'1 h), Cuisine du monde (indienne, Moyen-Orient, Maghreb, méditerranéenne, italienne, asiatique, mexicaine, française), Envie (réconfortant, léger, épicé), « J'ai… » (ingrédients : les recettes qui en utilisent le plus d'abord), Effacer ; nombre de recettes par choix. Cuisine et envies devinées d'après le titre et les ingrédients (un indice dans le titre ou deux dans les ingrédients) ; nouvelles propriétés « Cuisine » et « Envies » dans chaque recette pour corriger (une valeur choisie l'emporte). `lib/recipeFacets.ts` (8 tests), `RecipeFilters.tsx`. Essayé sur les 119 recettes (quelques cas limites, ex. crackers au sésame classés asiatiques : à corriger par la propriété). Vérifié dans le navigateur intégré.
- Lot 4 : nouveau choix des plats (`DishPicker.tsx`), une grande fenêtre au lieu de la petite liste. D'abord « Proposés pour toi » : 6 grandes cartes (photo, temps, vignettes, raisons, avertissement). Pour un repas du planning (`mealSuggestions`, 2 tests) : de saison, sans viande, pas déjà prévu cette semaine, autre protéine que le reste de la journée, ingrédients déjà dans les courses de la semaine en priorité, une variante de plat à la fois. « Remanger un plat déjà prévu (restes) » : les plats de la semaine en un clic. « Choisir moi-même dans toutes mes recettes » : liste lisible (photo, nom, temps, de saison / végé, cuisine), recherche, mêmes filtres que l'onglet Recettes, flèches + Entrée. Dans Mes meal preps : bouton « Ajouter un plat », la fenêtre reste ouverte pour en choisir plusieurs, propositions qui suivent la sélection. Vérifié dans le navigateur intégré.
- Lot 5 : végé partout. Les courses, la nutrition et la séance de meal prep prenaient déjà la version sans viande ; maintenant le nom aussi (`lib/vegTitle.ts`, 5 tests) : cartes de l'onglet Recettes (triées par ce nom, infobulle « Version végé de … »), planning, fenêtre de choix, idées du jour et de meal prep, Mes meal preps, courses, nutrition, cueillette. Le nom vient du titre de la section s'il est écrit (« Version sans viande : Tikka masala de tofu »), sinon il est fabriqué d'après la phrase « Le poulet est remplacé par… » (ex. « Tofu ferme tikka masala », « Butter paneer et naan au fromage », « Pâté de pois chiches », « Arayes palestiniens (pita aux lentilles brunes) et tzatziki »). Essayé sur les 14 recettes concernées. La recherche trouve aussi le nom d'origine ; la page de la recette garde son titre et sa version d'origine. Vérifié dans le navigateur intégré.
- Lot 6 : restes et duplication. Fenêtre de choix d'un repas : « Je cuisine pour 1 / 2 / 3 / 4 repas » → le plat va dans la case choisie puis, en « restes », dans les repas libres suivants (une case remplie est sautée, passage à la semaine suivante après dimanche soir) ; les courses comptent toutes les portions, à cuisiner en une fois. Sur chaque repas : bouton « Dupliquer » (au survol) = le même plat en restes au prochain repas libre ; Ctrl (ou Alt) + glisser un repas = le recopier au lieu de le déplacer. Marque verte « restes » dans la case. Retirer le repas cuisiné : son premier repas de restes devient celui où l'on cuisine. `lib/mealPlan.ts` (`addWithLeftovers`, `duplicateToNext`, `copyEntry`, `nextSlot`, 5 tests). Vérifié dans le navigateur intégré (3 repas, dupliquer) ; Ctrl + glisser à essayer à la souris dans la bêta.
- Refonte Recettes (6 lots) terminée. Reste : faire essayer la bêta à Victor.
- Retour de Victor sur la bêta 58 : filtre « Envie » retiré (trop large : 79 « réconfortant », 62 « épicé » sur 119). La propriété « Envies » est retirée des recettes au prochain lancement. Restent : De saison, Temps, Cuisine du monde, « J'ai… ».

## 2026-11-24 — Carte et fichiers introuvables
- Carte, « Voir sur la carte » : la carte ne cadre plus que les voisines proches de l'image (à moins de 600 unités) et ne descend jamais sous un zoom où l'image reste visible (avant : des voisines éparpillées faisaient « dézoomer » d'un coup). « Retour à l'image » remet l'écran d'où l'on venait (ex. onglet Tout) puis la vue détail : la croix ramène sur cet écran, plus sur la carte.
- Fichiers introuvables (1 901 : 300 Instagram, 1 193 Pinterest, 408 ajoutés à la main) : outil de récupération. Instagram : le code du post est dans le nom du fichier → retéléchargé par gallery-dl dans un dossier temporaire (`link_fetch`), puis remis à son chemin par la nouvelle commande `recover_place` (refuse de sortir du dossier ou d'écraser un fichier ; test Rust), puis la mise à jour le marque retrouvé. Bouton « Retélécharger depuis l'original » dans la vue détail d'une image introuvable, et « Retrouver les fichiers introuvables » (progression, Arrêter) dans Réglages › Bibliothèque › Ma bibliothèque. S'arrête si le site refuse (connexion, trop de demandes). `lib/recover.ts` (7 tests). Essayé à la main : un post Instagram manquant se retélécharge bien. Pinterest : gallery-dl répond « épingle introuvable » pour toute épingle demandée seule, même existante, avec une connexion valide → pas tenté pour l'instant. Images ajoutées à la main : pas de source. Rien de ceci n'est visible dans l'aperçu navigateur (bibliothèque = app Windows) : à essayer dans la bêta.
- Tri rapide des nouveautés (demande de Victor : un téléchargement ramène parfois des images de carrousel non voulues). Form retient la date du dernier tri (réglage `triage_since`, fixé à la première ouverture pour ne pas tout proposer) ; ce qui arrive d'Instagram / Pinterest après est « à trier ». Bandeau en haut de l'onglet Tout (« N nouvelles images… », Trier, Tout garder) et bouton « Trier les nouveautés » sous le téléchargement dans les Réglages. Écran de tri plein écran (`TriageView.tsx`) : une ligne par post, carrousel entier côte à côte en grand ; tout gardé au départ, clic = enlevée (barrée), « Garder tout » / « Enlever tout le post » ; clavier ← → ↑ ↓, Suppr, Entrée, Échap ; « Plus tard » ne change rien. « Terminer le tri » : les images enlevées vont dans la corbeille de Form (post entier si tout est enlevé, sinon seulement ces images du carrousel), avec « Annuler ». Elles ne reviennent pas : gallery-dl garde la liste de ce qu'il a déjà téléchargé, et la mise à jour ignore les images mises à la corbeille. `lib/triage.ts` (4 tests). À essayer dans la bêta (bibliothèque = app Windows).

## 2026-11-26 — Refonte graphique, lot 1 : le nouveau curseur
- Plan de refonte validé avec Victor (6 lots) : 1 curseur, 2 barre « Recherche + filtres » commune (celle de la Bibliothèque), 3 dans la cuisine, 4 dans factures / devis / clients / bases de données, 5 cartes d'aide illustrées (première : glisser une image dans Tout ; reste à savoir si le glisser doit aussi déposer l'image), 6 barre de couleurs d'une image (fine, proportionnelle, largeur minimum cliquable).
- Lot 1 : `SplitSlider` redessiné d'après la référence de Victor : piste gris clair, pastille blanche en relief qui grandit avec la valeur, valeur écrite dedans (ou juste après quand la pastille est courte ; sur une piste trop courte, la valeur seule), fine poignée au bout qui s'allonge pendant le glisser, mouvement doux. Disposition « empilée » (libellé au-dessus, minimum et maximum dessous) pour les réglages des outils du moodboard et « Confiance min. » ; en ligne pour « Taille » (Bibliothèque) et l'opacité du moodboard flottant. Couleurs en jetons (`--slider-track`, `--slider-fill`, `--slider-handle`, `--slider-shadow`), clair et sombre. Vérifié dans le navigateur intégré (clair, sombre, clic).
- Lot 2 : barre « Recherche + filtres » commune (`src/components/SearchFilters.tsx`), tirée de celle de la Bibliothèque : `SearchFilterBar` (la barre et sa ligne des filtres choisis), `SearchField` (recherche en pilule avec loupe ; petite croix pour effacer, ou un bouton au bout comme la recherche par image), `FilterPill` (filtre en pilule qui ouvre un panneau ; teinté en bleu quand il est actif, avec le nombre de choix ; flèche qui pivote ; panneau qui glisse en apparaissant), `ToggleFilter` (filtre allumé / éteint, ex. « De saison »), `CheckRow`, `FilterChips` (« 312 sur 11 713 blocs », filtres choisis à retirer, Tout effacer). La Bibliothèque utilise ces pièces (même aspect ; filtres actifs désormais teintés avec leur nombre). `SearchInput` (Recettes, Clients, Collections) passe aussi par `SearchField`. Vérifié dans le navigateur intégré (clair, sombre, panneau ouvert).
- Lot 3 : la barre commune dans la cuisine. Onglet Recettes : une seule barre au lieu de deux rangées (Chercher une recette, Catégorie, De saison, Temps, Cuisine du monde, J'ai…, Trier à droite) et la ligne des filtres choisis (« 12 sur 119 recettes », chaque filtre à retirer, Tout effacer). « J'ai… » devient un filtre en pilule qui ouvre un champ ; « Catégorie » garde « Gérer les catégories… ». Fenêtre de choix des plats : la même barre (bouton « Suggestions » devant, flèches + Entrée dans la recherche). Planning : recherche en pilule et bascule « De saison d'abord ». `RecipeFilterPills`, `recipeFilterChips`, `RecipeFilterBar` (dans `RecipeFilters.tsx`). Vérifié dans le navigateur intégré (filtres teintés, ligne des filtres choisis).
- Lot 4 : la barre commune dans la micro-entreprise et les bases. Factures et Devis : le titre et les boutons « Nouvelle facture » / « Nouveau devis » sur une ligne, puis la barre (Rechercher : numéro, objet, client ; Statut ; Type pour les factures ; Année et Client quand il y en a), à la place des menus déroulants ; plusieurs choix possibles par filtre ; ligne « 3 sur 12 factures » avec les filtres à retirer (`DocFilterBar.tsx`, `lib/docFilters.ts`, 5 tests). Clients et Tarifs : même en-tête, recherche en pilule, « Archivés » devient un bouton qui s'allume. Bases de données : recherche rapide dans le titre et toutes les cellules (choix d'une sélection par leur nom ; `searchRows`, 1 test), boutons Filtrer / Trier / Réglages de la vue en pilules, teintés avec leur nombre quand ils sont actifs. Collections : déjà sur la recherche commune. Vérifié dans le navigateur intégré (Factures, Clients ; sans données).
- Lot 5 : glisser une image pour la ranger, et cartes d'aide illustrées. Dans « Tout » (et une collection ouverte), appuyer sur une image et bouger de 6 px la fait glisser : une petite vignette suit la souris (avec le nombre d'images si une sélection part avec elle) ; un simple clic ouvre toujours l'image. Une barre monte du bas : jusqu'à 6 collections (celles où l'on a déposé récemment d'abord, puis les plus remplies, avec leur couverture), « Autre collection… » (ouvre le choix complet au dépôt), jusqu'à 3 moodboards, la corbeille (avec Annuler). La case survolée grossit et se teinte ; lâcher ailleurs ou Échap annule. `BlockDrag.tsx` (`useBlockDrag`, `DropDock`). Carte d'aide réutilisable (`components/HelpCard.tsx` : `HelpCard`, dessins `MouseIcon` et `KeyCap`, points de page, Passer / Suivant / Compris) ; la première fois qu'on glisse une image, elle apparaît au-dessus de la barre (4 gestes : ranger, plusieurs à la fois, clic droit, annuler), puis plus jamais (réglage `help_drag_seen`) ; bouton « ? » à côté d'Organiser pour la revoir. Carte et barre vérifiées dans le navigateur intégré ; le glisser lui-même est à essayer dans la bêta (la bibliothèque ne tourne pas dans le navigateur).
- Lot 6 : barre de couleurs (`components/ColorStrip.tsx`), d'après la référence de Victor : bande fine (12 px), chaque couleur à sa proportion, petit espace entre elles, bouts arrondis, largeur minimum de 24 px pour rester cliquable même à 1-2 % ; au survol la couleur s'épaissit et son code (et sa part) s'affiche au-dessus ; clic = copier le code. Vue détail d'une image (« Couleurs ») : remplace l'ancien gros bloc. Palette du moodboard : la barre au-dessus de la grille des codes (parts égales, minimum 14 px dans ce petit panneau). Vérifié dans le navigateur intégré (survol, couleurs à 1-2 %).
- Refonte graphique : les 6 lots du plan sont faits. Reste : faire essayer la bêta à Victor (glisser une image, barre de couleurs et curseurs ne se voient que dans l'app).
- Nouveau style de bouton, assorti au curseur (demande de Victor) : piste gris clair (`--slider-track`), coins arrondis à 10 px au lieu des pilules, icône et texte posés dessus, 32 px de haut ; un bouton actif devient une pastille blanche en relief, texte bleu ; le bouton principal reste bleu. Essai d'une icône dans une petite pastille blanche : refusé par Victor (« juste des icônes, pas dans un double carré »), retiré. Recherche : même piste grise, loupe simple ; en écrivant, la piste devient blanche avec un liseré bleu. Barre de la Bibliothèque simplifiée : « Couleur » devient une pastille arc-en-ciel dans la recherche (à côté de l'appareil photo), « Source » passe en bas du menu « Format » ; restent Type d'image, Format, Date. Vérifié dans le navigateur intégré.
- Barre de « Tout » épurée (demandes de Victor) : bouton « ? » retiré (la carte d'aide reste à la première fois qu'on glisse une image), « Organiser » et « Ajouter » deviennent de simples icônes (nom en infobulle). Fenêtre « Chercher avec une image » (icône appareil photo) redessinée au style des cartes d'aide : trois cases dessinées (Glisser une image, Coller Ctrl + V, Choisir un fichier), toute la fenêtre accepte le dépôt (la première case s'allume), Annuler / Choisir un fichier, Échap ferme. Vérifié dans le navigateur intégré.

## 2026-11-26 — Retours de Victor pendant la refonte
- Cuisine : on arrive directement sur l'onglet Recettes ; l'ancien « Accueil » devient l'onglet « Saison et cueillette » (de saison, à cueillir, idées du jour, idées de meal prep), placé juste après Recettes.
- Filtre « J'ai… » retiré (doublon de la recherche).
- Moodboards et Collections : « Importer », « Nouveau moodboard », « Nouvelle collection », « Nouveau sous-tableau » deviennent de simples icônes (nom en infobulle).
- D.A partout, lot 1 (fenêtres), en cours : composant `Dialog` (fond assombri léger et flou, carte blanche, titre + croix, contenu sur panneau gris clair, boutons en bas à droite, action principale en sombre, `btn-dark` / `btn-danger`) ; confirmation, fiches client / prestation, paiements déjà passés dessus.
- D.A partout, lot 1 terminé : toutes les fenêtres ont le dessin des cartes d'aide (fond assombri léger et flou `form-overlay`, carte `form-dialog` qui monte en douceur, boutons principaux sombres dans les fenêtres). Passées sur le composant `Dialog` : confirmation, fiches client / prestation, paiements. Passées sur les classes : réglages d'une collection, doublons, corbeille (suppression définitive), choix d'une image de la bibliothèque, couverture de moodboard, nouveau moodboard, « À propos », déplacer une page / un bloc, choix des plats, nouvelle recette (catégorie), gérer les catégories, recherche Ctrl+K, dépôt de fichiers sur Tout. Vérifié dans le navigateur intégré (confirmation).
- D.A partout, lot 2 : boutons des barres d'outils en icônes seules (nom en infobulle et pour les lecteurs d'écran). Factures (Facture d'acompte = icône %, Nouvelle facture), Devis, Clients / Tarifs, Recettes (Nouvelle recette ; Trier = icône, le tri choisi reste écrit à côté), bases de données (Filtrer, Trier avec leur nombre, Réglages de la vue, Propriété), planning (Reprendre la semaine précédente, Vider), moodboard (Ajouter, Organiser, Aligner, Mesures, Palette, Ajuster, Épingler, Exporter, Images, Fenêtre flottante ; Images / Ajuster dans un moodboard de page), carte (Tout voir, Recalculer), corbeille (Restaurer, Supprimer définitivement), barre de sélection, widgets de l'accueil (Une autre). Les boutons dans les fenêtres, formulaires et menus gardent leur texte. Vérifié dans le navigateur intégré (Factures).
- D.A partout, lot 3 : champs et menus déroulants au style de la recherche et du curseur (règles dans `index.css`, sans toucher chaque écran) : piste gris clair aux coins arrondis à 10 px, sans bordure ; au survol un peu plus foncé ; en écrivant, blanc en relief avec un liseré bleu. Concerne les champs encadrés (`lib-input` ou classe `border`) et tous les menus déroulants (flèche dessinée, sauf dans l'éditeur de pages) ; les champs fondus dans le texte ne changent pas ; les bordures d'erreur (jaune, rouge) restent visibles. La liste ouverte d'un menu déroulant reste celle de Windows. Vérifié dans le navigateur intégré (Réglages › Mon entreprise).
- D.A partout, lot 4 : menus au style des fenêtres, en plus petit (règles dans `index.css` pour tout `role="menu"` et la classe `form-menu`) : carte blanche aux coins arrondis à 12 px, ombre douce, ouverture en glissant ; lignes aux coins arrondis, survol gris clair (piste du curseur), icônes en gris ; actions destructrices en rouge (déjà). Clic droit d'une image (`form-menu`), palette d'actions d'un bloc, menus « ⋯ » des listes, onglets, pages, catégories, moodboard ; menus de l'éditeur de pages (menu « / », menus des blocs) via leurs classes BlockNote. Vérifié dans le navigateur intégré (menu d'exemple).
- D.A partout, lot 5 : onglets façon curseur (`components/TabRail.tsx`) : piste gris clair, l'onglet choisi est une pastille blanche en relief qui glisse d'un onglet à l'autre (sans animation au premier affichage). Cuisine (Recettes, Saison et cueillette, Planning…), vues des bases de données (avec « + » au bout), Paiements (À encaisser / Livre des recettes), choix d'icône (Émoji / Charger), onglets des pages de réglages (`SubNav`) et barres de choix (`SegmentedBar`, ex. ordre du tri). Vérifié dans le navigateur intégré (onglets de la cuisine, glissement).
- D.A partout : les 5 lots sont faits.
- Téléchargement : bouton « Tout retélécharger » (Réglages › Bibliothèque › Télécharger mes enregistrements), demandé par Victor (fichiers introuvables). Après confirmation, gallery-dl reparcourt tous les enregistrés Instagram et toutes les épingles Pinterest sans la liste des fichiers déjà téléchargés (`build_config(.., full)` : pas d'archive, `skip: true`) : un fichier encore sur le disque est sauté, un fichier disparu est téléchargé de nouveau à sa place (mêmes dossiers, mêmes noms), puis la mise à jour le marque retrouvé. Passe par la liste du compte ou du tableau, qui fonctionne aussi pour Pinterest (contrairement à une épingle seule). Les images supprimées définitivement ou retirées au tri ne reviennent pas dans Form. Test Rust ajouté. À essayer dans l'app (plusieurs heures possibles).

## 2026-11-27 — Recettes : la version végé en haut de la recette
- Retour de Victor : la carte « Butter chicken » disait « Végé » mais la page montrait la recette au poulet, sans la version végé. Elle existait (section « Version sans viande » : poulet → paneer) mais tout en bas. Nouvel encadré vert en haut de chaque recette avec viande ou poisson (`RecipeVegBanner.tsx`) : « Version végé : {nom végé} », la phrase de remplacement, les ingrédients de cette version, bouton « Voir toute la version végé » (fait défiler jusqu'à la section). Sans version écrite : « Pas encore de version végé : par quoi remplacer », une piste par viande (poulet → tofu ferme ou paneer, viande hachée → lentilles ou soja, lardons → tofu fumé, poisson → tofu, crevettes → pois chiches rôtis…, avec un conseil de cuisson) (`lib/vegSwaps.ts`, 3 tests). Vérifié sur la vraie recette (copie de la base) que la section est trouvée ; l'encadré est à voir dans l'app.
- L'encadré végé contient maintenant toute la version végé (`variantSection`, 2 tests) : la phrase de remplacement puis chaque partie de la section (« Ingrédients de cette version », « Ce qui change », étapes…), et un bouton « Aller à la section dans la recette ». Vérifié dans le navigateur intégré avec une recette d'exemple.

## 2026-11-28 — Bibliothèque
- Bouton « Plein écran » retiré de la barre de Tout (demande de Victor).
- Panneau « Chercher par couleur » (pastille dans la recherche) : s'ouvre maintenant comme les autres filtres (aligné sous son bouton) ; la recherche n'est plus un `label`, pour que les clics dans ce panneau ne repartent pas dans le champ.
- Fenêtre « Créer / Modifier un moodboard » redessinée au style des cartes d'aide : deux cases (Photo de couverture : clic ou dépôt d'image, Parmi ses images, Retirer ; Nom du moodboard), Annuler / Créer en sombre en bas à droite. Vérifié dans le navigateur intégré.

## 2026-11-28 — Recettes : nutrition et version végé manquantes
- Audit des 119 recettes (copie de la base) : 21 sans ingrédients lus. Cause 1 (5 recettes, dont « Butter chicken (poulet au beurre indien) », Cinnamon rolls, Salade croquante) : les sous-titres sous « Ingrédients » (« Poulet (marinade) », « Sauce »…) arrêtaient la lecture ; ils ouvrent maintenant un groupe d'ingrédients (`readIngredients`, 1 test). Cause 2 (13 recettes) : corps vraiment vide (modèle sans ingrédients) : Bombay-ish beans, Boulettes végétales, Bowl de houmous, Curry de haricots rouges, Feta grillée, Nouilles au beurre de cacahuète, Pudding de chia, Ragù d'aubergine, Ramen crémeux, Salade de quinoa, Cake salé, Couscous, Moussaka. Le bloc nutrition le dit au lieu de disparaître.
- Encadré végé : s'affiche aussi quand seule la version végé a ses ingrédients (Butter chicken et naan, Pockets de poulet, Sandwich japonais). Pistes de remplacement affinées : bouillon de poulet → bouillon de légumes, sauce de poisson → sauce soja, « ail haché » n'est plus pris pour de la viande hachée (2 tests). Recettes avec viande sans version végé écrite (7) : l'encadré propose par quoi remplacer.
- Encadré végé : de l'espace au-dessus (le filet des propriétés le touchait) ; titre « Version végé » en couleur normale (feuille verte), puis « Pas encore écrite dans cette recette. Pour la faire végé, remplace : » quand il n'y a que des pistes. Vérifié dans le navigateur intégré.
- Pages : la fenêtre « Ajouter une icône » passait sous les blocs sélectionnés (bandes bleues par-dessus) ; elle est maintenant au-dessus du contenu de la page. Vérifié dans le navigateur intégré.
- Pages : Entrée (nouveau bloc) et Maj+Entrée (retour à la ligne) donnent le même écart (l'éditeur ajoutait 6 px entre deux paragraphes ou lignes de liste) ; mesuré dans le navigateur intégré : 24 px dans les deux cas.

## 2026-12-01 — Bibliothèque : suppression sans réarrangement, ouvrir une réf dans un onglet
- Supprimer une image dans Tout (corbeille, glisser, sélection) : les autres images gardent leur place, le trou reste jusqu'au prochain vrai changement (filtre, taille, fenêtre) au lieu que toute la grille se réarrange (`keepPlaces`, 2 tests ; une suppression se reconnaît au nombre total d'images qui baisse).
- Clic droit sur une image : « Ouvrir dans un nouvel onglet ». L'onglet (`view:ref:<bloc>`) montre la bibliothèque avec la vue détail de cette image, titre « @auteur » ou nom du tableau, icône image ; en changeant d'onglet la vue détail se ferme, elle revient en revenant sur l'onglet.
- Fichiers introuvables : « Retélécharger depuis Instagram » s'arrêtait dès le premier post. Cause : le premier fichier manquant était une vidéo ; la récupération ne demandait que des images, gallery-dl ne rendait rien, et le message « vérifie le lien (et tes cookies…) » était pris pour un refus d'Instagram (le mot « cookies »). Corrigé : la récupération prend aussi les vidéos (`link_fetch` + `videos`, `build_fetch_config`) ; seul un vrai refus arrête (401, 403, 429, « login required », redirection vers la connexion, trop de demandes), un post vide ou disparu passe au suivant (3 tests) ; en cas de vrai refus, le message reçu est affiché. Vérifié : la connexion Instagram de Victor fonctionne (un post manquant se liste bien avec ses cookies).
- Grille de la bibliothèque : images fantômes qui dépassaient entre les vignettes (retour de Victor). Cause : une image apparaissait deux fois (ajout à la main avec une photo et une vidéo au même nom, même rang dans le carrousel) ; deux vignettes au même identifiant faussent l'affichage. La requête prend maintenant un seul fichier par image (le premier, de préférence présent) et la liste est dédoublonnée par sécurité ; même correction pour la corbeille. Vérifié sur une copie de la base : 1 image concernée.

## 2026-12-05 — Carte
- Retour de Victor (« la carte est buggée ») : autour de l'image regardée, des voisines très proches sur la carte se chevauchaient (image regardée recouverte, contours orange l'un sur l'autre). Elles sont maintenant écartées à l'écran pour ne plus se recouvrir, l'image regardée restant fixe ; lignes, contours et clics suivent ces places (`spreadApart` dans `mapLayout.ts`, 2 tests). À vérifier dans l'app (la carte ne tourne pas dans le navigateur).

## 2026-12-06 — Bibliothèque : collections personnelles supprimées
- Demande de Victor : supprimer ses collections (il en refera par projet) et leurs liens aux images, en gardant la possibilité d'en créer. Fait directement dans sa base, Form fermé, après sauvegarde complète (`%APPDATA%\fr.victor.form.travail\sauvegarde-avant-suppression-collections-2026-12-06\form.db`) : 162 collections personnelles et 14 265 liens image → collection supprimés, 8 liens « type d'image ← collection » retirés avec elles. Gardés : les 11 731 images, les 32 tableaux Pinterest, les 1 690 comptes Instagram. Aucune collection personnelle n'est recréée automatiquement : « Nouvelle collection » marche comme avant.

## 2026-12-06 — IA des types d'image
- Mesure sur les 5 036 images rangées de Victor (validation en 5 plis, copie de la base) : avec sa confiance à 65 %, 64 % des images rangées (91 % justes), 36 % dans « Autres » ; les petits types presque jamais trouvés (Céramique, IA, Website, Drawing 0 %, Tattoo 25 %) car Art graphic fait 40 % des exemples.
- Correction du déséquilibre (`balance` 0,4 dans `rankEnsemble`/`proposeEnsemble` : score divisé par la part des exemples du type à la puissance 0,4, puis renormalisé ; part calculée dans `buildExampleSet`, 1 test). Mesuré à 40 % : 81 % rangées, 86 % justes, rappel moyen par type 61 % au lieu de 34 % (Tattoo 94 %, Website 29 %, 3D 51 %). Règle du classement passée à 10 (reclassement au démarrage) ; la confiance de Victor passe une fois à 40 % (nouveau défaut).
- Sous le curseur « Confiance min. » : « À 40 % : environ 81 % des images rangées dans un type, avec 86 % de bons types… » (`classifyEstimate.ts`, table mesurée de 20 à 95 %, 1 test).
- Écran « Trier les Autres » (`TypeTriage.tsx`, depuis Réglages › Bibliothèque › IA et en bas du filtre « Type d'image ») : les images de « Autres » avec les 3 types que l'IA hésite à leur donner (`loadTypeGuesser`), un clic = choix à la main (nouvel exemple), « Vraiment autre » ; « Terminer et reclasser » relance le classement. À essayer dans l'app.

## 2026-12-06 — Fichiers introuvables : état des lieux et « Tout réparer »
- Audit (copie de la base + recherche sur les disques C:, D:, F: et dans la corbeille Windows) : 1 594 fichiers vraiment disparus (Pinterest 1 185 dont ~500 de tableaux d'autres personnes comme sachagiorgetti/PRAGMATIC et ~600 de tableaux de Victor ; images ajoutées 407 dont 203 « A trier » ; Instagram 2). Form n'en garde qu'une miniature de 400 px. Pas de déplacement ni de changement de nom à rattraper.
- Essais pour retrouver les épingles une par une : la page publique d'une épingle ne contient plus l'image (rendue par le navigateur) ; l'appel direct de l'interface de Pinterest avec la session de Victor a été refusé par les règles de la session (accès non autorisé) : pas poursuivi.
- Nouveau bouton « Tout réparer » (Réglages › Bibliothèque › Ma bibliothèque) : Instagram post par post (vidéos comprises), puis retéléchargement complet en fond de ses enregistrés Instagram et de ses tableaux Pinterest (mode « Tout retélécharger »), relecture de la bibliothèque à la fin. Reste à décider avec Victor quoi faire des images impossibles à retrouver.
- Suite (« j'ai demandé à tout enlever ») : toutes les collections restantes supprimées de la base, Form fermé, après sauvegarde (`sauvegarde-avant-suppression-tableaux-2026-12-06`) : 32 tableaux Pinterest, 1 690 comptes Instagram, 10 992 liens. Gardés : les 11 731 images et leurs 13 643 types d'image (l'IA garde donc ses exemples). La bibliothèque ne crée plus de collections toute seule (tableaux, comptes, dossiers d'images ajoutées) ; la page Collections ne montre plus que « Mes collections » (plus de groupes « Instagram » ni « À trier »). Les nouvelles images ne reçoivent plus le type de leur tableau : l'IA les classe.

## 2026-12-06 — Fichiers introuvables : un type à part
- Demande de Victor : il retéléchargera ce dont il a besoin et laissera le reste. Section « Retrouver les fichiers introuvables » (et « Tout réparer ») retirée des Réglages ; le bouton « Retélécharger depuis l'original » reste dans la vue détail d'une image Instagram introuvable.
- Nouveau type d'image calculé « Fichiers introuvables » (filtre « Type d'image ») : toutes les images dont un fichier manque, recalculé à chaque lecture (jamais enregistré ni donné par l'IA ; une image retéléchargée en sort toute seule). Exclu des noms d'îlots de la carte et des suggestions de type de la vue détail.

## 2026-12-07 — Fichiers introuvables retirés, type « Hi-fi system »
- Victor a retéléchargé ce qu'il voulait : les 1 603 fichiers encore introuvables sont retirés de sa base (Form fermé, sauvegarde `sauvegarde-avant-retrait-introuvables-2026-12-07`) : 1 600 images entières et 3 images de carrousels (le reste du carrousel gardé), avec leurs empreintes, couleurs, textes lus, types et places sur la carte ; 2 787 miniatures effacées (copiées d'abord dans la sauvegarde, dossier miniatures-N). Reste 10 184 images, 0 fichier introuvable. Pas d'« oubli » : s'il retélécharge un jour la même image, elle revient.
- Outils retirés : type calculé « Fichiers introuvables », bouton « Retélécharger depuis l'original » de la vue détail, `recover.ts`, `RecoverMissing.tsx`, commande Rust `recover_place` et son test. Le petit bandeau « Fichier introuvable » reste, pour le cas où un fichier disparaîtrait encore.
- Nouveau type d'image « Hi-fi system » (création d'enceintes, amplis, platines, matériel audio) : ajouté aux types de départ et trouvé par description (8 descriptions, seuils 0,88 / 0,7 comme Céramique et IA ; 2 descriptions de contraste en plus : mobilier, gadgets). Règle du classement passée à 11 (reclassement au démarrage). Les choix à la main (vue détail, « Trier les Autres ») lui donneront ensuite des exemples.

## 2026-12-07 — Nouveau logo
- Logo fourni par Victor (carré chromé aux diagonales) : détouré (fond blanc extérieur rendu transparent), recadré, carré 1024 px (`app-icon.png`) ; toutes les icônes de l'application Windows régénérées (`npx tauri icon` : icon.ico, PNG, logos Windows). Dans l'appli : à côté de « Form » en haut de la barre latérale, dans « À propos de Form », et comme icône d'onglet (`public/form-logo.png`, remplace favicon.svg) ; inversé en thème sombre pour rester lisible. Vérifié dans le navigateur intégré (clair et sombre).
- Logo : les trous blancs du logo sont maintenant transparents aussi (grandes zones blanches unies fermées), les reflets du chrome restent opaques (seuils serrés) ; icônes de l'application régénérées et petit logo de l'appli refait. Vérifié sur fond coloré.

## 2026-12-09 — Bibliothèque : quatre corrections
- « Ouvrir dans un nouvel onglet » (clic droit sur une image) marche : les identifiants d'images contiennent des « : » (`ig:compte:date`) et l'onglet ne gardait que le début.
- Glisser une image de la grille sur l'appareil photo de la recherche (il s'allume pendant le glisser) ou sur la case « Images semblables » de la barre du bas : la bibliothèque montre ses semblables. Ajouté à la carte d'aide.
- Supprimer une image dans « Tout » ne remélange plus la grille : l'ordre au hasard est maintenant fixé pour chaque image (rang tiré d'après son identifiant), donc les autres gardent leur place. Test ajouté.
- Cliquer sur une entrée de la barre latérale (ex. « Tout » depuis la Carte) referme la vue détail d'une image restée ouverte par-dessus.

## 2026-12-10 — Vue détail d'une image : nouvelle disposition
- Actions en icônes sur une ligne : ouvrir sur Pinterest / Instagram, Explorateur, carte ; corbeille à droite (avec, pour un carrousel, une icône pour ne jeter que l'image affichée).
- Couleurs et Types d'image restent visibles.
- Collections, Moodboards et Note deviennent des sections à déplier, avec un résumé quand elles sont fermées (« Aucune », nom de la collection, début de la note…). Chaque section se souvient si on l'a laissée ouverte.
- Moodboards : bouton « Nouveau moodboard… » (la section était vide quand il n'y avait encore aucun moodboard).
- Carte : l'aperçu de l'image choisie est dans un cadre de taille fixe ; les boutons (Ouvrir, Ajouter à…, Similaire…) ne bougent plus quand on passe d'une image à l'autre.
- Carte : bouton « Voir dans Tout » (icône grille, à côté de « Ajouter à… ») : on passe sur Tout, la grille défile jusqu'à l'image et un cadre bleu l'entoure un instant. Si un filtre la cachait, les filtres sont retirés.
- Vue détail : l'image (avec les images similaires dessous) et le panneau d'infos défilent chacun de leur côté ; faire défiler l'un n'emporte plus l'autre.
- Vue détail : la liste « Ranger dans » (recherche, tableaux, créer un tableau) est directement dans la section Collections ; plus besoin d'ouvrir une seconde fenêtre.
- Vue détail, Collections : la liste a le style de l'appli (champ de recherche gris de la barre de recherche, intertitres en petites capitales, bouton « Créer un tableau » comme les autres boutons), sans cadre blanc autour.
- Onglet d'une image : en passant sur un autre onglet puis en revenant, on retrouve l'endroit où l'on avait fait défiler (image / images similaires et panneau d'infos).
- Vue détail : le contour bleu d'un champ cliqué dans une section dépliable (recherche de collection, note) n'est plus rogné.
- Vue détail, Collections : les intertitres (« Tous les tableaux ») et le texte vide ne sont plus coupés à gauche.

## 2026-12-11 — Réglages façon Notion, lot 1 : la fenêtre
- Les Réglages s'ouvrent dans une grande fenêtre par-dessus l'appli (croix en haut à droite, Échap ou clic à côté pour fermer), comme les paramètres de Notion.
- Colonne de gauche grise : recherche « Chercher un réglage » en haut, puis les entrées rangées sous de petits titres : Form (Préférences, Sauvegarde, Cet ordinateur), Mon entreprise (Identité, Factures et TVA, Plafonds, Relances, Conditions de vente), Bibliothèque (Dossier, Téléchargement, IA, Nettoyage), Cuisine (Recettes), Importer (Notion). Les anciens onglets de « Mon entreprise » et de « Bibliothèque » sont devenus des entrées.
- La recherche trouve les réglages de toutes les pages (sans tenir compte des accents) ; un clic ouvre la page, fait défiler jusqu'au réglage et le fait clignoter.
- Chaque page : grand titre et une phrase d'explication. Les sections n'ont plus de cadre : un titre souligné d'un trait fin.
- Pièces prêtes pour les lots suivants : ligne de réglage (nom + explication à gauche, contrôle à droite), interrupteur, menu déroulant.
- Les liens « Ouvrir les réglages » (tableau de bord, menu) ouvrent la fenêtre sur la bonne entrée. Une saisie pas encore enregistrée dans Mon entreprise n'est pas perdue en passant d'une entrée à l'autre.
- Reste : lot 2 (Préférences, Sauvegarde, Cet ordinateur en lignes), lot 3 (Bibliothèque, Cuisine), lot 4 (Mon entreprise). Les pastilles « ! » (dossier introuvable) et le nombre d'images à la corbeille, qui étaient sur les anciens onglets, reviendront dans la colonne de gauche.

## 2026-12-11 — Réglages façon Notion, lot 2 : Préférences, Sauvegarde, Cet ordinateur
- Préférences : chaque réglage tient sur une ligne (nom et explication à gauche, choix à droite). Thème, taille du texte, fond de la toile, force de l'aimant et ouverture d'un moodboard sont des menus déroulants ; « Réduire les animations » et « Aimantation » sont des interrupteurs ; les couleurs sont de petites pastilles alignées à droite.
- Sauvegarde : deux sections, « Sauvegarde automatique » (dernière sauvegarde + « Sauvegarder maintenant », dossier + « Ouvrir ») et « Copies et restauration » (« Enregistrer… », « Restaurer… »). Les cartes ont disparu. Le message « Sauvegarde effectuée » s'affiche en bas de l'écran.
- Cet ordinateur : un résumé avec « Revérifier » à droite, puis la liste des points vérifiés.
- Relecture du design : les petites explications grises étaient trop pâles pour bien se lire ; elles sont un peu plus foncées dans les Réglages.
- Reste : lot 3 (Bibliothèque, Cuisine), lot 4 (Mon entreprise).

## 2026-12-11 — Réglages façon Notion, lot 3 : Bibliothèque et Cuisine
- Dossier : sections « Emplacement » (chemin + « Choisir… » / « Ouvrir », liste des sous-dossiers), « Mise à jour » (bouton « Mettre à jour » à droite, mise à jour automatique en menu déroulant), « En chiffres » (un nombre par ligne), « Déplacer ».
- Téléchargement : sections « Instagram » et « Pinterest » (interrupteur, pseudo ou lien du profil, connexion), puis « Téléchargement » (télécharger les nouveautés, tout retélécharger, nouveautés à trier, téléchargement automatique, journal).
- IA : « Confiance minimale » (curseur à droite, avec l'estimation en dessous du nom), « Refaire le classement », « Trier les Autres », « Annuler le classement automatique », chacun sur sa ligne.
- Nettoyage : « Doublons » et « Corbeille » sur une ligne chacun.
- Recettes : section « Dossier « recette » » avec « Enregistrer » et « Reprendre » sur deux lignes.
- Colonne de gauche : de nouveau la pastille rouge « ! » sur Dossier quand la bibliothèque est introuvable, et le nombre d'images sur Nettoyage quand la corbeille n'est pas vide.
- Non vu dans l'aperçu (il faut l'appli Windows) : Téléchargement, IA et la corbeille, qui ont besoin des fichiers de la bibliothèque.
- Reste : lot 4 (Mon entreprise).

## 2026-12-11 — Réglages façon Notion, lot 4 : Mon entreprise
- Identité, Factures et TVA, Plafonds, Relances et Conditions de vente passent en lignes : le nom et une courte explication à gauche, le champ à droite (largeur fixe, les champs s'alignent). Les montants et nombres sont alignés à droite.
- Les cases à cocher deviennent des interrupteurs (« Confirmée par un comptable », « J'ai vérifié ces montants », « J'ai vérifié ces taux », « Versement libératoire »). « Je déclare » est un menu déroulant. Le taux du versement libératoire n'apparaît que si l'interrupteur est allumé.
- Les avertissements (« il manque », mention belge, plafonds et taux à vérifier) sont des encadrés doux sans bordure. Celui de la mention belge disparaît quand elle est confirmée, ceux des plafonds et des taux quand ils sont vérifiés.
- La barre « Enregistrer » n'apparaît que s'il y a des modifications ; « Annuler » remet les valeurs enregistrées sans recharger l'appli.
- Fermer les Réglages, ou quitter Mon entreprise, avec une saisie pas encore enregistrée : Form demande d'abord.
- Les quatre lots de la refonte des Réglages sont faits. Reste : Victor teste dans la prochaine bêta (à fabriquer quand il dit « Envoie »).

## 2026-12-11 — Fiche image façon Réglages (design, lot A)
- La fiche d'une image (panneau de droite) reprend le style des nouveaux Réglages. Les titres sont écrits normalement (« Couleurs », « Types d'image »…), sans capitales ni police machine à écrire.
- Couleurs, Types d'image, Collections, Moodboards et Note sont maintenant tous des sections qui se déplient de la même façon. Couleurs et Types sont ouverts au départ. Fermées, elles montrent un résumé : les pastilles de couleur, ou les noms des types.
- « Ajouter à un moodboard » est un menu de Form, qui contient aussi « Nouveau moodboard… ». Ce n'est plus le menu de Windows, et il n'y a plus de bouton séparé.
- Les petits textes gris sont un peu plus foncés, donc plus lisibles.
- Vu dans l'aperçu avec une fausse image, en clair et en sombre. Pas encore vus avec de vraies images (il faut l'appli Windows) : les couleurs et la note.
- Reste : lots B et C (Cuisine), puis le lot D, à décider avec Victor.

## 2026-12-11 — Cuisine : base commune (design, lot B)
- Nouvelles couleurs de sens dans le thème : vert (saison), orange (attention), rouge (erreur), violet. Elles sont un peu plus douces en sombre. Dans toute la Cuisine, elles remplacent les couleurs écrites à la main. Les cases cochées et les jours sélectionnés suivent maintenant la couleur d'accent, aussi en thème sombre.
- Une seule case à cocher pour les Courses, le Meal prep et les meal preps enregistrés : 18 px, avec une zone cliquable un peu plus grande autour.
- Les sélecteurs à onglets (Meal prep, Nutrition, « Je cuisine pour », durée du meal prep) utilisent les onglets habituels de Form.
- Les boutons « Créer » et « Ajouter » des recettes sont les boutons bleus habituels. Nouveau petit bouton « btn-sm » pour « Ce midi » / « Ce soir ». Les tailles de texte forcées sont retirées.
- Vu dans l'aperçu (case, onglets, boutons et couleurs, en clair et en sombre). Les écrans Cuisine eux-mêmes ont besoin de l'appli Windows.
- Reste : lot C (écrans Cuisine), puis le lot D, à décider avec Victor.

## 2026-12-11 — Cuisine : écrans (design, lot C)
- Les titres de section de la Cuisine se ressemblent tous : 15 px, en gras, avec un trait fin dessous, comme dans les Réglages. Ça concerne Saison et cueillette, Meal prep, Mes meal preps, Nutrition et « Toutes les recettes ». Les rayons des Courses ne sont plus en CAPITALES.
- Nouveau gris « --fg-soft » pour les textes secondaires de la Cuisine : il est plus foncé que l'ancien, donc lisible même en petit. Plus aucun texte sous 12 px (badges des cartes, restes, sources).
- Planning : les boutons « Remanger aux restes » et « Retirer » d'un plat sont plus grands (22 px), posés sur un petit fond. Ils apparaissent au survol et aussi au clavier. Les boutons « − » et « + » du nombre de personnes sont plus grands aussi.
- Recettes : le bouton bleu s'appelle maintenant « Nouvelle recette » en toutes lettres.
- Saison et cueillette : un texte « Chargement des idées… » s'affiche tant que le planning n'est pas lu. Un petit texte explique pourquoi il n'y a pas d'idée du jour ou de meal prep, au lieu d'un titre seul.
- Vu dans l'aperçu : le titre de section et le gris. Les écrans eux-mêmes ont besoin de l'appli Windows.
- Reste : lot D (renommer « Saison et cueillette » ou retirer le meal prep de cet onglet), à décider avec Victor.

## 2026-12-11 — Cuisine : onglet « Aujourd'hui » (design, lot D)
- Dans la Cuisine, l'onglet « Saison et cueillette » s'appelle maintenant « Aujourd'hui » : il regroupe le jour (saison, cueillette, idées du jour, idées de meal prep). Sous le titre, il n'y a plus que la date.
- La refonte design de la fiche image et de la Cuisine (lots A à D) est faite. Reste : Victor teste dans la prochaine bêta (à fabriquer quand il dit « Envoie »).

## 2026-12-12 — Fiche image en lignes de propriétés
- Le panneau de droite d'une image suit maintenant la mise en page des propriétés d'une page Form : l'icône et le nom en gris à gauche, la valeur à droite. Les lignes sont Types, Collections et Moodboards, et il n'y a plus de sections qui se plient.
- Un clic sur une ligne ouvre le choix : un champ pour ajouter un type, la petite fenêtre « Ranger dans » pour les collections, un menu pour les moodboards. La petite croix d'une pastille la retire.
- Les icônes d'action (ouvrir, Explorateur, carte, corbeille) n'ont plus de fond gris. Elles en prennent un seulement au survol, et la corbeille devient rouge au survol.
- Les couleurs forment une barre un peu plus haute, sans phrase dessous. Un clic copie le code et affiche « #XXXXXX copié ».
- La note s'écrit directement en bas (« Ajouter une note… »), sans cadre. Le champ grandit avec le texte.
- La date est à côté de l'auteur, sur une seule ligne grise.
- Vu dans l'aperçu avec une fausse image : les lignes, le menu des moodboards et le champ « type ». Pas encore vus avec de vraies images : la note, les couleurs et les pastilles.

## 2026-12-12 — Cuisine repensée, lot 1 : les fondations du meal prep
- Plan de la refonte de la Cuisine accepté par Victor, en 6 lots : 1. fondations, 2. Ma semaine, 3. une seule fenêtre pour choisir un plat, 4. écran Cuisine, 5. nutrition intégrée, 6. nettoyage.
- Nouvelle fonction `planBatch` (testée) : un meal prep remplit seulement les repas libres, à partir d'un jour donné, en alternant les plats. Chaque plat est cuisiné une fois ; ses repas suivants sont des restes (↺).
- Les trois boutons « Prévoir » l'utilisent : l'idée de meal prep d'Aujourd'hui, les idées de l'onglet Meal prep et « Mettre dans la semaine » d'un meal prep enregistré.
- Corrigé au passage : les boutons de l'onglet Meal prep **vidaient toute la semaine** avant de la remplir. Maintenant rien n'est écrasé. Ça commence demain (ou le lundi si la semaine affichée est à venir), sur 3 jours pour 2 plats, 5 jours pour 3 plats et plus. Un petit message dit combien de repas ont été placés.
- Reste : lot 2 (Ma semaine).

## 2026-12-12 — Cuisine repensée, lot 2 : Ma semaine
- Les onglets Planning, Courses et Meal prep sont réunis dans un seul onglet, « Ma semaine ». Les onglets de la Cuisine sont maintenant Recettes, Aujourd'hui, Ma semaine et Nutrition. Nutrition reste à part jusqu'au lot 5.
- Ma semaine contient d'abord la grille des 7 jours, midi et soir, qui prend toute la largeur : la colonne de recettes à glisser est retirée, on ajoute un plat avec « Ajouter » dans une case. Dessous, deux colonnes :
  - « À cuisiner » : un plat par ligne, avec le jour où le cuisiner et le nombre de repas en restes (↺). Le bouton « Séance de cuisine » déplie la séance commune (mise en place, ordre des plats, rangement).
  - « Courses » : la liste de la même semaine, à cocher.
- En bas, « Mes meal preps » se déplie à la demande (créer, enregistrer, remettre dans la semaine).
- Les idées de meal prep ne sont plus en double dans Ma semaine : elles restent dans Aujourd'hui.
- Nouveau calcul `cookGroups` (testé) : les restes d'un plat cuisiné la semaine d'avant ne comptent pas comme un plat à cuisiner.
- Vu dans l'aperçu avec deux fausses recettes : ajout d'un plat pour 3 repas, « À cuisiner », Courses et Séance de cuisine.
- Reste : lot 3 (une seule fenêtre pour choisir un plat, aussi depuis la page recette).

## 2026-12-12 — Cuisine repensée, lot 3 : une seule façon d'ajouter un plat
- Le réglage « Je cuisine pour 1 / 2 / 3 / 4 repas » est le même partout. Il repart de 1 à chaque ouverture. Juste dessous, Form écrit quels repas recevront les restes (« Restes : dimanche midi, dimanche soir »), en sautant les repas déjà prévus. Nouveau calcul `previewLeftovers`, testé.
- Nouvelle fenêtre « Ajouter à ma semaine », pour une recette précise : le jour (aujourd'hui, demain, puis les 5 jours suivants), midi ou soir, le nombre de repas, puis « Ajouter ». Un message confirme ce qui a été ajouté.
- Elle s'ouvre depuis les idées du jour (bouton « Ajouter », qui remplace « Ce midi / Ce soir ») et depuis la page de chaque recette (nouveau bouton « Ajouter à ma semaine » sous les propriétés).
- Dans Ma semaine, le « + » d'une case ouvre toujours la grande fenêtre de choix (propositions puis liste complète), avec le même réglage de repas et l'aperçu des restes.
- Vu dans l'aperçu : la fenêtre, l'aperçu des restes qui saute un repas déjà prévu, et le message de confirmation.
- Reste : lot 4 (écran Cuisine : Aujourd'hui et la galerie réunis).

## 2026-12-12 — Cuisine repensée, lot 4 : l'écran Cuisine
- Les onglets sont maintenant **Cuisine**, **Ma semaine** et **Nutrition**. L'ancien onglet « Aujourd'hui » et la galerie de recettes forment un seul écran, « Cuisine ».
- De haut en bas, l'écran Cuisine montre :
  - le titre et la date, avec le bouton « Nouvelle recette » ;
  - « De saison » sur une seule ligne (les 10 premiers produits, puis « + N autres ») ;
  - « À cueillir autour de Tournai », qui se déplie (Form se souvient si c'est ouvert) ;
  - les idées pour aujourd'hui ;
  - les idées de meal prep, puis « Mes meal preps » avec un bouton « Prévoir » sur chacun (à partir de demain, sans rien écraser) ;
  - **Mes recettes** : la galerie avec les photos, gardée.
- Les catégories sont maintenant des pastilles au-dessus de la recherche (« Tout », puis chaque catégorie avec son nombre de recettes, puis « Gérer »). Un clic n'affiche que cette catégorie. L'écran séparé d'une catégorie est supprimé : dans « Gérer », un clic sur une catégorie filtre la galerie.
- Les étoiles et la difficulté ne sont plus sur les cartes. Les tris « Note » et « Difficulté » sont retirés.
- Les Notes rapides sont en bas de l'écran et se replient (Form se souvient si elles sont ouvertes).
- Vu dans l'aperçu avec 4 fausses recettes : écran complet, pastilles et galerie.
- Reste : lot 5 (Nutrition intégrée à Ma semaine), puis lot 6 (nettoyage).

## 2026-12-12 — Cuisine repensée, lot 5 : la nutrition dans Ma semaine
- L'onglet Nutrition est retiré. Il reste deux onglets : **Cuisine** et **Ma semaine**.
- En bas de Ma semaine, trois sections repliables : « Bilan nutrition de la semaine » (les jauges et les conseils), « Ce que j'ai mangé » (le journal du jour) et « Mes meal preps ». Form se souvient de celles qui sont ouvertes.
- Les données ne changent pas : le journal, les correspondances Ciqual et les meal preps enregistrés se relisent comme avant.
- Vu dans l'aperçu : le bilan se déplie sous la grille, avec ses jauges et ses conseils.
- Reste : lot 6 (nettoyage de l'ancien code).

## 2026-12-12 — Cuisine repensée, lot 6 : nettoyage
- Retiré de la séance de cuisine (Ma semaine) : le bloc « Idées de meal prep avec tes recettes », qui faisait doublon avec l'écran Cuisine.
- Retiré de Ma semaine et de Nutrition : le code des anciens onglets.
- Retiré : trois anciennes fonctions de placement des meal preps, remplacées au lot 1 par le placement « sans rien écraser ». Leurs 2 tests sont partis avec elles.
- Gardés, car ils servent encore : l'accueil (affiché dans l'écran Cuisine) et le composeur « Mes meal preps » (en bas de Ma semaine).
- 1013 tests passent. Vu dans l'aperçu : Ma semaine s'affiche, sans l'ancien bloc d'idées.
- La refonte de la Cuisine (lots 1 à 6) est terminée. Rien n'est envoyé : la bêta attend le « Envoie » de Victor.

## 2026-12-12 — Page recette, lot 1 : le haut de la page
- Sous le titre, une ligne de pastilles cliquables : catégorie, temps (« 35 min »), cuisine du monde, source (« Instagram », avec un bouton pour l'ouvrir). Une pastille vide s'affiche « + Temps », « + Cuisine »… Un clic ouvre une petite fenêtre pour la modifier.
- Version végé : une pastille verte « Version végé » mène à la section végé de la recette. Une pastille orange « Pas encore végé » apparaît quand la recette contient de la viande sans version écrite, et mène aux pistes de remplacement.
- Note et Difficulté ne s'affichent plus. Leurs valeurs restent enregistrées.
- Une barre juste sous les pastilles : « Pour − 4 + personnes » (les quantités suivent, Ctrl+Z annule), « Revenir à N » ou « Recette écrite pour N », et « Ajouter à ma semaine ». L'ancien cadre « Pour N personnes » est masqué dans la page mais reste enregistré, et il garde le nombre choisi.
- La couverture est moins haute.
- Vu dans l'aperçu avec une fausse recette au poulet qui a une version végé : pastilles, choix d'une cuisine, passage de 4 à 5 personnes avec les quantités recalculées.
- Reste : lot 2 (lire en cuisinant, avec un interrupteur Originale / Végé), puis lot 3 (bas de page et recettes vides).

## 2026-12-12 — Page recette, lot 2 : lire en cuisinant
- Dans la barre d'une recette, un choix **En cuisine / Modifier**. Form s'en souvient d'une recette à l'autre. Une recette encore vide s'ouvre toujours en « Modifier ».
- En cuisine :
  - les ingrédients sont à gauche, avec leurs groupes (« Raïta »…), à cocher au fur et à mesure. Cette colonne reste visible quand on fait défiler la page ;
  - les étapes sont numérotées à droite. Un clic barre une étape faite, et la suivante est mise en avant.
- Version végé : un interrupteur **Végé / Originale**, avec Végé par défaut.
  - En végé, la liste d'ingrédients est celle de la version sans viande. Elle reprend les groupes cités (« la raïta de la recette »).
  - La phrase de remplacement s'affiche à côté de l'interrupteur, et un encadré vert « Ce qui change » se place au-dessus des étapes.
- Ce qui est coché reste coché tant que l'app est ouverte. L'éditeur reste chargé, caché, pour que le nombre de personnes continue de recalculer les quantités.
- Nouvelle logique testée : src/lib/cookView.ts (5 tests). La fusion des ingrédients végé est maintenant partagée avec les courses (`variantGroups`).
- Vu dans l'aperçu avec une fausse recette au poulet et sa version végé : deux colonnes, cases, étapes, Végé et Originale, aller-retour avec Modifier.
- Reste : lot 3 (bas de page et recettes vides).

## 2026-12-12 — Page recette, lot 3 : bas de page et recettes vides
- Une recette vide (ni ingrédient ni étape) affiche un encadré « Cette recette est encore vide ». Il explique quoi coller et où, et propose deux boutons :
  - « Ouvrir Instagram », ou le nom du site de la source ;
  - « Écrire les ingrédients », qui place le curseur sous « Ingrédients ».
  « En cuisine » est masqué tant que la recette est vide.
- La version végé n'est plus un grand encadré en haut. C'est une section repliable en bas de la page, au-dessus des infos nutritionnelles, avec :
  - pour une version écrite, son nom, ses ingrédients et un lien vers la section ;
  - sinon, les pistes de remplacement de la viande.
- La pastille végé du haut ouvre cette section. En « Modifier », la pastille « Version végé » mène directement à la section écrite dans la page.
- Vu dans l'aperçu : une recette vide (encadré, curseur bien placé) et une recette au poulet (« Pas encore végé » ouvre la section du bas).
- La refonte de la page recette (lots 1 à 3) est terminée. Rien n'est envoyé.

## 2026-12-12 — Carte de la bibliothèque, lot 1 : la colonne de droite
- Le panneau ne flotte plus par-dessus la carte : c'est une colonne fixe à droite, de la couleur des panneaux de l'app. La carte prend la place qui reste.
- Sans image choisie, la colonne affiche « Explorer la carte » et explique comment s'en servir (clic, double-clic, molette, glisser).
- Avec une image choisie, de haut en bas :
  - la source, puis le nom (@compte ou tableau), puis « par … » et la date, comme dans le panneau des images. Un clic sur l'image l'ouvre ;
  - trois boutons écrits en toutes lettres : « Ouvrir », « Ajouter à… », « Voir dans Tout » ;
  - **Continuer** : les 4 sauts avec leur nom (Similaire, Un peu différent, Mêmes couleurs, Surprends-moi) ;
  - **Images proches**, avec leur nombre ;
  - **Mon chemin** : les 12 dernières images visitées (un clic y retourne), un bouton « ← Retour » pour l'image d'avant, et « Effacer le chemin ».
- Vérifié : tsc et 1018 tests. Dans l'aperçu, la colonne vide s'affiche à côté de la carte. **Pas vu avec une image choisie** : la carte a besoin des fichiers de la bibliothèque, absents de l'aperçu. À regarder dans la bêta.
- Reste : lot 2 (la carte elle-même), lot 3 (barre du haut).

## 2026-12-12 — Carte de la bibliothèque, lot 2 : la carte elle-même
- Les longs traits orange entre l'image choisie et ses voisines sont retirés. Les voisines restent entourées d'orange.
- Une voisine hors de l'écran est signalée par une petite flèche orange au bord de la carte, dans sa direction.
- Quand une image est choisie, les autres images sont moins effacées qu'avant (opacité 55 % au lieu de 30 %).
- Le nom des zones reste affiché plus longtemps quand on zoome. Il ne disparaît qu'une fois bien rapproché.
- Une mini-carte en bas à gauche montre toutes les images en points, le cadre bleu de ce qu'on voit, et un point orange sur l'image choisie. Un clic sur la mini-carte y emmène la carte, au même zoom.
- Vérifié : tsc et 1018 tests. **Pas vu dans l'aperçu**, parce que la carte a besoin des fichiers de la bibliothèque. À regarder dans la bêta.
- Reste : lot 3 (barre du haut : recherche, filtres, zones, menu ⋯).

## 2026-12-12 — Carte de la bibliothèque, lot 3 : la barre du haut
- Sous le titre « Carte », on retrouve la même barre de recherche et de filtres que dans « Tout » : recherche (auteur ou ce qu'on voit), couleur, type, format, date. Ce sont les mêmes filtres : ce qui est filtré dans « Tout » l'est aussi sur la carte.
- Les images qui répondent restent allumées et passent devant leurs voisines. Les autres s'effacent presque entièrement.
- Le bouton « Voir les N trouvées » cadre les images trouvées. S'il n'y en a aucune, il affiche « Rien trouvé sur la carte ».
- Le menu « Zones » liste les zones de la carte par ordre alphabétique, avec leur nombre d'images. Un clic y emmène la carte.
- Le menu « ⋯ » regroupe « Tout voir » et « Replacer toutes les images ».
- Vérifié : tsc, 1018 tests, et l'ouverture du menu « ⋯ » dans l'aperçu. **La recherche sur la carte et les zones n'ont pas été vues**, parce qu'elles ont besoin des fichiers de la bibliothèque. À regarder dans la bêta.
- La refonte de la carte (lots 1 à 3) est terminée. Rien n'est envoyé.

## 2026-12-12 — Cuisine : trois onglets Accueil, Recettes, Ma semaine
- À la demande de Victor, l'écran Cuisine est de nouveau séparé en trois onglets : **Accueil**, **Recettes**, **Ma semaine**.
- **Accueil** (ouvert par défaut) : la date, la saison, la cueillette, les idées du jour et les meal preps.
- **Recettes** : le bouton « Nouvelle recette », les catégories en pastilles, la recherche et la galerie « Toutes les recettes » avec les photos, puis les Notes rapides repliées.
- Vu dans l'aperçu : les trois onglets, Accueil sans la galerie, Recettes avec la galerie.

## 2026-12-12 — Moodboards lot 1 : créer plus vite
- « Nouveau moodboard » crée et ouvre tout de suite le moodboard, sans fenêtre. Son nom s'affiche en haut à gauche de la toile, déjà sélectionné : il suffit de taper puis d'appuyer sur Entrée. On peut le changer à tout moment en cliquant dessus.
- Glisser des images ou un dossier sur la page Moodboards crée un moodboard avec ces images. Un dossier donne son nom au moodboard (sous-dossiers compris).
- La fenêtre « Modifier… » (nom et couverture) reste dans le menu ⋯ des cartes.
- Reste : lot 2 (barre du haut, outils de dessin repliés, moodboard vide, ajout depuis la bibliothèque), lot 3 (moodboards récents dans la barre latérale, recherche, tri, épinglés).

## 2026-12-12 — Moodboards lot 2 : l'intérieur d'un moodboard
- Nouvelle barre du haut, en mots plutôt qu'en petites icônes :
  - à gauche : ← (retour à la liste des moodboards), le nom (modifiable), le nombre d'images ;
  - puis « Ajouter » (texte, forme, lien…), « Images » (de l'ordinateur) et « Bibliothèque » ;
  - puis « Organiser », Aligner, Mesures et « Dessin » ;
  - à droite : « Palette », Tout afficher et un menu ⋯ (fond, motif, rester devant, fenêtre flottante, exports).
- Les outils de dessin sont repliés par défaut ; « Dessin » les ouvre (choix retenu). Un raccourci d'outil (P, M…) les ouvre aussi, le ✕ de la barre les referme.
- Moodboard vide : un cadre « Dépose tes images ici » avec deux boutons (Images de l'ordinateur, Depuis la bibliothèque). Les gestes de la toile passent dans l'aide « ? » en bas à gauche.
- Nouveau : « Depuis la bibliothèque » ouvre une fenêtre avec les images de la bibliothèque, une recherche (auteur, tableau), on coche puis « Ajouter ». Les vidéos ne sont pas proposées.
- Vérifié dans l'aperçu avec de fausses images ; la pose réelle des images de la bibliothèque n'a pas pu être essayée hors de l'app.
- Reste : lot 3 (moodboards récents dans la barre latérale, recherche, tri, épinglés).

## 2026-12-12 — Moodboards lot 3 : les retrouver facilement
- Barre latérale : sous « Moodboards », les 5 derniers moodboards changés, en un clic. La petite flèche (au survol) replie cette liste, et le choix est retenu.
- Page Moodboards :
  - une recherche par nom, sans tenir compte des accents ;
  - un tri « Récents d'abord » ou « Par nom » (retenu) ;
  - une rangée « Favoris » en haut. L'étoile se trouve en haut à droite de chaque carte (au survol) et dans le menu ⋯ « Ajouter aux favoris ». Un moodboard favori apparaît aussi dans « Favoris » de la barre latérale.
- Tests : recherche, tri et derniers moodboards (1022 tests).
- Fin de la refonte des moodboards (lots 1 à 3). À tester dans la bêta : le glisser d'un vrai dossier et l'ajout depuis la bibliothèque.

## 2026-12-12 — Moodboards : corrections après la bêta-77
- La fenêtre « Ajouter depuis la bibliothèque » défile de nouveau à la molette et se ferme (✕, Annuler, clic à côté). Elle était posée dans la toile, qui prenait la molette et les clics pour elle.
- La barre d'outils de gauche est de nouveau affichée d'office (choix de Victor). Le bouton « Outils » (avant « Dessin ») la range ou la remet.
- Reste : améliorer la barre d'outils (plan à valider).

## 2026-12-12 — Moodboards : renommer sur la carte, barre d'outils améliorée
- La grande fenêtre « Modifier » est supprimée.
  - Le nom se change en cliquant dessus, sous la carte (Entrée pour garder, Échap pour annuler) ; « Renommer » dans le menu ⋯ fait pareil.
  - « Changer la couverture… » ouvre les images du moodboard, avec « Depuis l'ordinateur… » et « Revenir aux images les plus récentes ».
- La barre d'outils de gauche est améliorée, sans retirer d'outil :
  - quatre familles séparées par un fin trait : sélection, dessin, texte et formes, transformer ;
  - une famille « moodboard » en bas : Note, Images de l'ordinateur, Images de la bibliothèque, Lien ;
  - une bulle tout de suite au survol, avec le nom de l'outil et sa touche ;
  - sous le remplissage et le contour, les dernières couleurs choisies et celles des images, à cliquer ;
  - la barre reste toujours sous la barre du haut, même quand celle-ci passe sur deux lignes.

## 2026-12-12 — Mon entreprise, lot 1 : « Vue d'ensemble »
- « Tableau de bord » devient « Vue d'ensemble » (barre latérale, recherche, onglets).
- En haut, une liste « À faire » qui se remplit toute seule, la plus urgente d'abord :
  - factures en retard (« Relancer » après le délai de relance des réglages, sinon « Ouvrir ») ;
  - déclaration URSSAF de la période terminée (en tête quand il reste 7 jours ou moins ; « Déclarer » ouvre autoentrepreneur.urssaf.fr) ;
  - devis acceptés pas encore facturés, avec le reste à facturer (« Facturer l'acompte » ou « Facturer le solde ») ;
  - brouillons de factures à émettre ;
  - devis envoyés sans réponse depuis 7 jours (« Accepté » ou ✕ refusé, après confirmation).
- À côté : les tâches du jour. En dessous : les chiffres sur une ligne (cliquables vers Paiements et Devis) et le graphique des encaissements (mois en cours mis en avant).
- Plafonds et cotisations sont repliés, avec un résumé sur une ligne ; les plafonds s'ouvrent d'office s'ils approchent du seuil.
- Calcul « À faire » et « reste à facturer » testés (src/lib/todo.test.ts, 8 tests).
- Reste : lot 2 (page client), lot 3 (Devis et factures réunis), lot 4 (Encaissements, Tarifs dans Réglages).

## 2026-12-12 — Mon entreprise, lot 2 : une vraie page par client
- Cliquer sur un client ouvre sa page (plus de petite fenêtre) :
  - en haut, quatre chiffres : encaissé cette année (et depuis le début), facturé (avoirs déduits), ce qu'il te doit (en rouge s'il y a du retard), devis en attente ;
  - l'historique complet, du plus récent au plus ancien : devis, factures, paiements reçus, avec leur statut ; filtres Tout / Devis / Factures / Paiements ; un clic ouvre le document ;
  - à droite, les coordonnées (e-mail cliquable) avec un crayon pour les modifier ;
  - boutons « + Devis » et « + Facture » : le document est créé avec ce client déjà choisi.
- La liste des clients montre la ville, l'encaissé de l'année, ce que chacun te doit et la date de la dernière activité.
- Un nouveau client ouvre directement sa page ; la recherche Ctrl+K ouvre aussi la page du client.
- Calculs testés (src/lib/clientSummary.test.ts, 4 tests).
- Reste : lot 3 (Devis et factures réunis), lot 4 (Encaissements, Tarifs dans Réglages).

## 2026-12-12 — Mon entreprise, lot 3 : « Devis et factures » réunis
- Dans la barre latérale, « Devis » et « Factures » deviennent une seule entrée : « Devis et factures ».
- Pastilles en haut : Tout, Devis, Factures, Brouillons, Impayées (avec leur nombre ; « Impayées » en rouge s'il y en a).
- Dans « Tout » et « Devis », chaque devis porte ses factures (acompte, solde, avoirs) : une flèche les déplie en dessous.
- La colonne « État » d'un devis dit où il en est : Brouillon, Envoyé, Refusé, À facturer, Acompte facturé, Facturé, Payé, avec une petite barre (vert : encaissé, bleu : facturé) et un lien « Facturer l'acompte » / « Facturer le solde » quand c'est la suite logique.
- « Impayées » montre le reste à encaisser et les jours de retard.
- Les filtres (Statut, Type, Année, Client, recherche) marchent sur les deux ; la pastille et les filtres sont gardés quand on ouvre un document puis qu'on revient.
- Boutons « + Devis », « + Facture » et « % » (facture d'acompte) en haut à droite. Le lien retour d'un devis ou d'une facture s'appelle « Devis et factures ».
- Calculs testés (src/lib/documents.test.ts, 5 tests : avancement d'un devis, avoirs, liste par pastille).
- Reste : lot 4 (Encaissements, Tarifs dans Réglages, nettoyage).

## 2026-12-12 — Mon entreprise, lot 4 : Encaissements, Mes tarifs, nettoyage
- « Paiements » devient « Encaissements » (barre latérale, recherche, onglets, notification de relance). L'écran garde « À encaisser » et « Livre des recettes ».
- Les tarifs quittent la barre latérale : Réglages > Mon entreprise > « Mes tarifs » (liste, « + Nouveau tarif », clic pour modifier ; Échap ferme d'abord la fiche du tarif). La recherche Ctrl+K « Mes tarifs » ou un tarif y mène aussi. Dans un devis ou une facture, « + Depuis mes tarifs… » est inchangé.
- Textes mis à jour : « tableau de bord » → « Vue d'ensemble » dans les réglages des plafonds et la notification URSSAF.
- La barre latérale « Mon entreprise » passe de 6 entrées à 4 : Vue d'ensemble, Clients, Devis et factures, Encaissements.
- Refonte « Mon entreprise » terminée (lots 1 à 4).

## 2026-12-12 — Moodboards : Espace fait apparaître la main tout de suite
- Avant : après avoir choisi une couleur ou une épaisseur dans la barre d'outils, ce petit champ gardait le focus et Espace était ignoré tant qu'on n'avait pas cliqué sur la toile.
- Maintenant, seuls les champs où l'on écrit du texte (note, nom du moodboard…) gardent l'Espace ; partout ailleurs, Espace fait apparaître la main immédiatement et rend le focus à la toile.

## 2026-12-12 — Tour complet de l'appli, lot A : fondations du style (style Notion choisi par Victor)
- Couleurs d'état uniques qui suivent le thème clair / sombre : `text-danger`, `text-warn`, `text-ok` (et `bg-warn/10`, `border-danger/50`…), branchées sur --red / --orange / --green. Une cinquantaine de rouges, jaunes et verts « en dur » remplacés partout. L'étoile des favoris reste jaune.
- Nouvelles briques communes (src/components/Screen.tsx) : `Screen` (la colonne centrée), `ScreenHeader` (grand titre, nombre discret, phrase, boutons, lien retour), `FigureStrip` + `Figure` (ligne de chiffres, bien alignée aussi sur deux lignes), `Notice` (bandeau info / attention / alerte).
- Un seul style d'onglets et de filtres : la piste grise à pastille (TabRail), avec un nombre en rouge possible (« Impayées »).
- Branché sur : Vue d'ensemble, Clients, page client, Mes tarifs, Devis et factures, Encaissements (vrai titre, chiffres, « 0,00 € » plus en rouge quand rien n'est en retard, écran « Rien à encaisser »), Corbeille (onglets, texte d'aide raccourci, écran vide).
- Correction : ouvrir un client, un devis ou une facture depuis un autre écran change aussi le nom de l'onglet.
- Reste : lot B (appliquer à l'Accueil, aux Réglages, à la Bibliothèque, aux Moodboards, à la Carte, aux Recettes, aux pages), lot C (corrections), lot D (améliorations).

## 2026-12-12 — Tour complet de l'appli, lot B : le style partout
- Bibliothèque (Tout, Collections, Moodboards, Carte) : grand titre façon Notion, marges plus larges, en-tête qui passe sur deux lignes au lieu de déborder quand la fenêtre est étroite.
- Petits compteurs (« 5 moodboards », « 1 234 blocs »…) : plus de petites capitales façon machine à écrire, juste du texte gris discret.
- Accueil : le « Résumé de l'activité » reprend la même ligne de chiffres que la Vue d'ensemble ; titre aligné sur les autres écrans.
- Le rouge « en dur » (une trentaine d'endroits : Réglages, Bibliothèque, aide…) suit maintenant le thème.
- Messages d'erreur des devis, factures et de l'import Notion : même bandeau que partout.
- Reste : lot C (corrections), lot D (améliorations).

## 2026-12-12 — Tour complet de l'appli, lot C : corrections
- Recettes « vides » : vérifié, l'écran s'affiche bien (c'était un chargement lent dans l'aperçu navigateur), rien à corriger.
- Barre latérale : « Récentes » perd sa petite horloge, pour ressembler aux autres titres (Favoris, Pages) et ne plus avoir l'air d'une liste à part.
- Écrans vides et chargements unifiés (icône, phrase, conseil) : Corbeille des images, Doublons, Tri, galerie des Recettes (« Pas encore de recette » + où cliquer), chargement de la table Ciqual.
- Reste : lot D (petites améliorations).

## 2026-12-12 — Tour complet de l'appli, lot D : petites améliorations
- Accueil : le widget « Résumé de l'activité » (qui répétait les chiffres de la Vue d'ensemble) devient « Mon entreprise : à faire » : les 4 choses les plus urgentes (facture à relancer, devis à facturer, devis sans réponse, déclaration URSSAF), un clic ouvre la facture ou le devis, et un lien vers la Vue d'ensemble avec ce qui reste à encaisser.
- Le texte de chaque « chose à faire » est écrit à un seul endroit (`todoText`, testé), identique sur l'Accueil et la Vue d'ensemble.
- Textes d'aide raccourcis : Doublons, images pas encore analysées par l'IA, collections vides.
- Le tour de l'appli (lots A à D) est terminé.

## 2026-12-12 — Retours de Victor sur la bêta 81
- Accueil : Victor préférait l'ancien « Résumé de l'activité ». Les 4 cartes (encaissé ce mois-ci, encaissé dans l'année, à encaisser, devis en attente) et le grand « Bonsoir » sont revenus tels qu'avant. « Mon entreprise : à faire » reste disponible comme bloc facultatif (Personnaliser > ajouter un widget).
- Barre latérale : clic droit sur un moodboard (et sur les favoris et pages récentes) ouvre le menu : favoris, renommer (directement dans la barre), dupliquer, exporter en fichier, exporter les images, corbeille, nouvel onglet, aperçu latéral. Pour un moodboard, « Épingler » et « Déplacer vers… » sont masqués (ils n'ont pas de sens ici).
- Pages : espacement façon Notion. Entrée (nouveau bloc) laisse un peu d'air (3 px au-dessus et en dessous de chaque paragraphe, liste ou case à cocher, + 1 px entre blocs), Maj+Entrée (retour à la ligne dans le même bloc) reste serré. Avant, les deux donnaient le même écart.

## 2026-12-16 — Protéger le compte Instagram de Victor (restrictions signalées)
- Causes probables : Form faisait ses demandes 2 à 3 fois plus vite que le rythme par défaut de gallery-dl pour Instagram (2 à 5 s au lieu de 6 à 12 s), réessayait quand Instagram refusait, permettait de tout reparcourir d'un coup, et « Arrêter » ne coupait que le lanceur de gallery-dl (le vrai téléchargement pouvait continuer sans être visible).
- Maintenant (`ig_guard.rs`, testé) : Instagram seulement sur un clic, une fois par jour, 60 nouveaux fichiers au plus (la suite au téléchargement suivant), rythme conseillé, aucune demande refusée n'est retentée. Au premier signe de blocage : arrêt et 7 jours de pause, aussi pour l'import d'un post dans un moodboard.
- « Arrêter » arrête vraiment tout. Téléchargement automatique et « Tout retélécharger » : Pinterest seulement.
- Limite : ça réduit le risque, sans le supprimer. Instagram n'autorise pas officiellement ce type d'outil.
- Pas essayé sur le vrai Instagram (exprès, compte restreint), ni vérifié à l'écran : à regarder dans la bêta.

## 2026-12-16 — Téléchargements seulement à la demande
- Réglages > Téléchargement : un bouton « Télécharger » par site (Instagram, Pinterest) à la place des interrupteurs et du bouton commun. Télécharger Pinterest ne touche plus jamais à Instagram.
- Rien ne se télécharge à l'ouverture de Form, sauf si Victor choisit lui-même un rythme pour Pinterest (« Jamais » par défaut ; l'ancienne case ne compte plus).
- Vérifié dans ses réglages (Form Travail) : le rythme était déjà sur « Jamais ». Ce qui tourne à chaque ouverture est la mise à jour de la bibliothèque, qui lit seulement le dossier du PC.

## 2026-12-20 — Instagram : « Terminé : 0 nouveau, 0 déjà présent »
- Constat chez Victor (bêta 83) : le téléchargement se finit sans rien recevoir ni rien expliquer. Dernière réception réussie : le 6 décembre. Cookies, pseudo et liste des fichiers déjà pris sont en ordre.
- Réponses d'Instagram simulées sur le PC (aucune demande au vrai site) : un refus « 400 » ou une liste vide donnent exactement cet écran. Le « 400 » (compte à vérifier ou limité) n'était pas reconnu comme un blocage, donc pas de pause de 7 jours.
- Corrigé : un 400 sur les enregistrés = blocage (pause de 7 jours) ; liste vide ou autre erreur = message clair au lieu de « Terminé ». La réponse d'Instagram est gardée dans `instagram-protection.json` (`last_problem`).
- Reste à savoir laquelle des deux réponses Victor a reçue (journal sous les boutons, ou prochain essai). Un compte limité ne peut pas être débloqué par Form.
- Délai entre deux téléchargements Instagram ramené de 24 h à 6 h, à la demande de Victor (aucun message de limite sur son compte). Le bouton se réactive tout seul, page ouverte. Le reste de la protection ne change pas (60 fichiers à la fois, rythme lent, pause de 7 jours en cas de blocage).
- Puis 1 h au lieu de 6 h (demande de Victor), avec 4 téléchargements au plus en 24 h. Instagram ne publie aucun seuil ; les témoignages d'utilisateurs de gallery-dl (ticket 5598) montrent que même de longues pauses n'évitent pas toujours l'avertissement. C'est un choix prudent, pas une garantie.

## 2026-12-20 — Doublons : « tout sélectionné » et rien à supprimer
- Cause reproduite : les doublons sont sélectionnés d'office, donc cliquer sur toutes les images les désélectionnait, et le bouton se bloquait sur « Rien à supprimer ».
- Corrigé : cliquer sur la seule image gardée d'un groupe la sélectionne et garde la meilleure des autres ; bouton « Tout sélectionner » ; une phrase explique que tout est déjà sélectionné. Form garde toujours une image par groupe.
- Si des fichiers refusent de partir : le message s'affiche à côté du bouton, et seules ces images restent dans la liste.

## 2026-12-20 — 29 nouvelles recettes tirées des vidéos enregistrées
- Les 29 vidéos de recettes ajoutées à la bibliothèque et restées sans page ont maintenant leur fiche dans Recettes (148 au total) : voix transcrite et traduite, textes à l'écran et gestes lus image par image, recette complète en français, photo du plat, catégorie, cuisine, temps et portions. Chaque fiche dit dans « Notes » ce qui vient de la vidéo et ce qui a été complété.
- La salade au bacon a une version sans viande (tofu fumé) ; toutes les autres sont végétariennes.
- Écrites dans la base de Victor (copie de sûreté faite avant) et dans le dossier « recette » de la bibliothèque.
- Conversion en grammes : « 45 g de yaourt » au lieu de « d'yaourt ». Rappel pour écrire une recette : un poids entre parenthèses est le poids d'UNE pièce.
- Reste : 11 vidéos de recettes plus anciennes (octobre, début novembre) n'ont pas encore de fiche.

## 2026-12-20 — Les 11 anciennes vidéos de recettes ont leur fiche
- Les 11 vidéos restantes (octobre, début novembre) ont leur fiche dans Recettes (159 au total), faites comme les 29 précédentes. Plus aucune vidéo de recette connue sans page.
- Deux fiches ont une version sans viande : pâtes oignon-ail (pois chiches à la place des crevettes) et burger au miel pimenté (pleurotes à la place du poulet).
- Les ingrédients devinés à l'image sont signalés dans « Notes » : surtout le curry au tofu, les deux granolas et les épices du burger.

## 2026-12-20 — Passer d'une recette à l'autre n'empile plus les fiches
- En passant d'une recette à une autre, l'ancienne vue « En cuisine » restait affichée au-dessus de la nouvelle (deux éléments de la page portaient la même clé). Corrigé et vérifié sur 22 passages de suite. Pas encore dans la version installée.

## 2026-12-24 — Carte : voyager d'image en image, retour en arrière, zoom stable
- « Voir dans Tout » (et un clic sur l'image en haut à droite de la Carte) ouvre l'image dans un nouvel onglet, avec ses images similaires dessous. Avant, la grille défilait seulement jusqu'à l'image (retiré).
- Cliquer sur une image similaire garde la précédente dans l'historique de l'onglet : bouton « Retour » à côté de la croix, Alt+← et Alt+→. On retrouve aussi l'endroit où l'on avait défilé. Fermer ramène à l'écran de départ (ou à « Tout »).
- Carte : le bouton « Retour » du voyage est en haut de la colonne (il était caché tout en bas) et retrouve aussi l'image qu'on a fermée.
- Clic droit sur une image de la colonne de droite, ou sur l'image en grand : le menu de Form au lieu de celui du navigateur, avec « Copier l'image » et « Voir dans l'Explorateur » en plus.
- Zoom de la Carte : chaque image a un zoom d'apparition fixe. En zoomant, des images s'ajoutent en fondu et aucune ne disparaît (avant, le choix était refait à chaque cran).
- Vérifié sur une fausse bibliothèque dans Edge (`e2e/carte.spec.ts`), pas encore dans l'appli Windows.

## 2026-12-24 — Carte : onglet d'une image corrigé (retour de Victor sur la bêta 88)
- Fermer une image ouverte depuis la Carte (croix, Échap, Ctrl+W ou croix de l'onglet) ferme son onglet et ramène à la Carte, à la même place. Avant, la croix laissait un onglet « Tout » ouvert à chaque fois.
- La grille « Tout » n'apparaît plus un instant avant l'image.
- « Voir sur la carte » retourne sur l'onglet de la Carte déjà ouvert, et « Retour à l'image » sur celui de l'image. Avant, ça transformait les onglets et en créait en double.
- Une image ouverte par-dessus un écran ne reste plus affichée quand on change d'onglet.
- Ctrl+Maj+T rouvre aussi les onglets d'image et les écrans fermés (l'image fermée, mais pas tout son voyage).
- Vérifié sur une fausse bibliothèque dans le navigateur (`e2e/carte.spec.ts`), pas encore dans l'appli Windows.

## 2026-12-25 — Form prend moins de mémoire
- Mesuré chez Victor : `form.exe` réservait 594 Mo. Cause la plus probable : les modèles d'IA des recherches (par description, par image) restaient chargés jusqu'à la fermeture.
- Ils se libèrent maintenant après une minute sans recherche. Les recherches et les petits lots (jusqu'à 100 images) passent sur le processeur : même empreinte, 83 ms par image, et tout est rendu (358 → 17 Mo). Sur la carte graphique, environ 300 Mo restaient pris même après libération. Les gros lots restent sur la carte graphique.
- Form en arrière-plan depuis une minute : le moteur d'affichage de Windows allège sa mémoire, sans rien arrêter (essai avec une base vide : 102 → 73 Mo). Retour normal dès qu'on revient sur Form.
- Carte cachée depuis une minute : ses vignettes sont libérées, puis relues au retour (même position, même image).
- Pas encore mesuré dans l'appli installée avec la vraie bibliothèque.
