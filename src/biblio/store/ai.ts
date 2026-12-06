import { create } from 'zustand'
import { NEW_DEFAULT_THRESHOLD } from '@/biblio/lib/classifyEstimate.ts'
import { listen } from '@tauri-apps/api/event'
import { colorCounts, saveColors, startColors, type ColorResult } from '@/biblio/lib/colors.ts'
import { ocrCounts, saveOcr, startOcr, startRecipeOcr, type OcrResult } from '@/biblio/lib/ocr.ts'
import { useLibrary } from '@/biblio/store/library.ts'
import { downloadModel, embeddingCounts, getAiStatus, saveEmbeddings, startEmbeddings, type AiStatus, type EmbedResult } from '@/biblio/lib/ai.ts'
import { downloadText, getTextStatus, type TextStatus } from '@/biblio/lib/aiText.ts'
import { CLASSIFY_VERSION, classifyAll, countUnclassified, type ClassifyRun } from '@/biblio/lib/classifyRun.ts'
import { getSetting, setSetting } from '@/biblio/lib/library.ts'
import { resetSearchIndex } from '@/biblio/lib/searchIndex.ts'
import { DEFAULT_OPTIONS } from '@/biblio/lib/neighbours.ts'
import { clearAutoTypes } from '@/biblio/lib/types.ts'
import { placeAddedImages, placedMessage } from '@/biblio/lib/autoPlaceRun.ts'
import { shouldEmbedAgain } from '@/biblio/lib/embedQueue.ts'
import { useCollections } from '@/biblio/store/collections.ts'
import { useToast } from '@/biblio/store/toast.ts'
import { useGrid } from '@/biblio/store/grid.ts'

interface AiState {
  ready: boolean
  status: AiStatus | null
  dlDone: number
  dlTotal: number
  embedDone: number
  embedTotal: number
  embedded: number
  pending: number
  provider: string | null
  failed: number
  lastRun: { seconds: number; provider: string | null } | null
  error: string | null
  classifying: boolean
  classDone: number
  classTotal: number
  lastClassify: ClassifyRun | null
  /** Confiance minimale (0 à 1) pour qu'une image hors tableau reçoive un type de l'IA ; en dessous : « Autres ». */
  threshold: number
  /** Modèle de texte (descriptions de types). */
  text: TextStatus | null
  textDone: number
  /** Couleurs dominantes : images faites / restantes. */
  colorsDone: number
  /** Texte des vidéos : vidéos lues, dont celles où du texte a été trouvé, et celles qui restent. */
  ocrDone: number
  ocrWithText: number
  ocrPending: number
  colorsPending: number
  init: (run?: boolean) => Promise<void>
  /** Calcule ce qui manque (empreintes, couleurs, texte des vidéos) : à appeler quand de nouvelles miniatures sont écrites en base. */
  catchUp: () => void
  refresh: () => Promise<void>
  download: () => Promise<void>
  downloadText: () => Promise<void>
  embed: () => Promise<void>
  refreshColors: () => Promise<void>
  refreshOcr: () => Promise<void>
  computeOcr: () => Promise<void>
  /** Relecture détaillée des vidéos de recettes (une image toutes les 2 secondes). */
  computeRecipeOcr: () => Promise<void>
  computeColors: () => Promise<void>
  /** Refait le classement automatique (types décrits en mots + « Autres »). */
  classify: () => Promise<void>
  clearAuto: () => Promise<number>
  setThreshold: (value: number) => Promise<void>
}

let listening = false
/** Les calculs en retard ont été lancés pour ce lancement de Form. */
let startupDone = false
/** Une analyse a été demandée pendant qu'une autre tournait : on la refait à la fin. */
let embedAgain = false

export const useAi = create<AiState>((set, get) => ({
  ready: false,
  status: null,
  dlDone: 0,
  dlTotal: 0,
  embedDone: 0,
  embedTotal: 0,
  embedded: 0,
  pending: 0,
  provider: null,
  failed: 0,
  lastRun: null,
  error: null,
  classifying: false,
  classDone: 0,
  classTotal: 0,
  lastClassify: null,
  threshold: DEFAULT_OPTIONS.threshold,
  text: null,
  textDone: 0,
  colorsDone: 0,
  ocrDone: 0,
  ocrWithText: 0,
  ocrPending: 0,
  colorsPending: 0,

  async init(run = true) {
    if (!get().ready) {
      await get().refresh()
      // Règle 10 (correction du déséquilibre) : l'ancien réglage est remplacé une fois par le nouveau défaut, 40 %.
      if ((await getSetting('ai_threshold_rule')) !== '10') {
        await setSetting('ai_threshold', String(NEW_DEFAULT_THRESHOLD))
        await setSetting('ai_threshold_rule', '10')
      }
      const saved = Number(await getSetting('ai_threshold'))
      set({ ready: true, threshold: saved >= 0.2 && saved <= 0.95 ? saved : DEFAULT_OPTIONS.threshold })
    }
    if (!listening) {
      listening = true
      await listenAll()
    }
    // `run` : lancer les calculs en retard, une fois par lancement de Form. Un premier appel sans calcul (l'écran des réglages ouvert
    // avant) n'empêche plus le suivant de les lancer : c'est ce qui laissait des images sans analyse.
    if (!run || startupDone) return
    startupDone = true
    // Les modèles qui manquent se téléchargent tout seuls, une seule fois (celui d'images d'abord, puis celui de texte).
    const { status, text } = get()
    if (status && !status.model_ready && !status.downloading) void get().download()
    else if (status?.model_ready && text && !text.ready && !text.downloading) void get().downloadText()
    get().catchUp()

    // Les images ajoutées à la main qui n'ont pas encore été rangées (par exemple ajoutées pendant que l'IA n'était pas prête).
    void placeAddedImages().then(async (placed) => {
      if (placed.length === 0) return
      await useCollections.getState().load()
      useToast.getState().show(placedMessage(placed))
    }).catch(() => undefined)

    // Le classement est refait au démarrage quand la règle a changé, ou quand des images n'ont encore aucun type.
    const version = await getSetting('classify_version')
    if (version !== CLASSIFY_VERSION || (await countUnclassified()) > 0) void get().classify()
  },

  catchUp() {
    void get().embed()
    void get().computeColors()
    void get().computeOcr()
  },

  async refreshColors() {
    const counts = await colorCounts()
    set({ colorsDone: counts.done, colorsPending: counts.pending })
  },

  async refreshOcr() {
    const counts = await ocrCounts()
    set({ ocrDone: counts.done, ocrWithText: counts.withText, ocrPending: counts.pending })
  },

  async computeRecipeOcr() {
    try {
      await startRecipeOcr(useLibrary.getState().root)
    } catch (e) {
      set({ error: String(e) })
    }
  },

  async computeOcr() {
    try {
      await startOcr(useLibrary.getState().root)
    } catch (e) {
      set({ error: String(e) })
    }
    await get().refreshOcr()
  },

  async computeColors() {
    try {
      await startColors()
    } catch (e) {
      set({ error: String(e) })
    }
    await get().refreshColors()
  },

  async refresh() {
    const [status, counts, text] = await Promise.all([getAiStatus(), embeddingCounts(), getTextStatus()])
    set({ status, embedded: counts.embedded, pending: counts.pending, text })
  },

  async download() {
    set({ error: null, dlDone: 0, dlTotal: get().status?.model_size ?? 0 })
    const started = await downloadModel()
    if (started) set((s) => ({ status: s.status ? { ...s.status, downloading: true } : s.status }))
  },

  async downloadText() {
    set({ error: null, textDone: 0 })
    const started = await downloadText()
    if (started) set((s) => ({ text: s.text ? { ...s.text, downloading: true } : s.text }))
  },

  async classify() {
    if (get().classifying) return
    set({ classifying: true, error: null, classDone: 0, classTotal: 0 })
    try {
      const run = await classifyAll(get().threshold, (done, total) => set({ classDone: done, classTotal: total }))
      await setSetting('classify_version', CLASSIFY_VERSION)
      set({ lastClassify: run })
      await useGrid.getState().loadTypes()
      // Les images ajoutées à la main : l'IA les range dans la collection de leurs voisines.
      const placed = await placeAddedImages().catch(() => [])
      if (placed.length > 0) {
        await useCollections.getState().load()
        useToast.getState().show(placedMessage(placed))
      }
    } catch (e) {
      set({ error: String(e) })
    } finally {
      set({ classifying: false })
    }
  },

  async setThreshold(value) {
    set({ threshold: value })
    await setSetting('ai_threshold', String(value))
  },

  async clearAuto() {
    const n = await clearAutoTypes()
    await useGrid.getState().loadTypes()
    return n
  },

  async embed() {
    const { status } = get()
    if (!status?.model_ready) return
    // Une analyse tourne déjà : les nouvelles images seront prises juste après elle.
    if (status.embedding) {
      embedAgain = true
      return
    }
    set({ error: null, failed: 0, embedDone: 0, embedTotal: 0 })
    try {
      const started = await startEmbeddings()
      if (started) set((s) => ({ status: s.status ? { ...s.status, embedding: true } : s.status }))
    } catch (e) {
      set({ error: String(e) })
    }
  },
}))

/** Les événements envoyés par la partie Rust (téléchargements, empreintes, couleurs, texte des vidéos). Branchés une seule fois. */
async function listenAll() {
  const set = useAi.setState
  const get = useAi.getState

  await listen<{ done: number; total: number }>('ai-download', (e) => set({ dlDone: e.payload.done, dlTotal: e.payload.total }))
  await listen<{ ok: boolean; error: string | null }>('ai-download-done', async (e) => {
    await get().refresh()
    if (e.payload.ok) {
      void get().embed() // le modèle est là : on calcule tout de suite les empreintes
      // Puis le modèle de texte (Typo, Recette), s'il manque encore.
      const t = get().text
      if (t && !t.ready && !t.downloading) void get().downloadText()
    }
    else set({ error: e.payload.error })
  })
  await listen<{ done: number; total: number }>('ai-text-download', (e) => set({ textDone: e.payload.done }))
  await listen<{ ok: boolean; error: string | null }>('ai-text-download-done', async (e) => {
    await get().refresh()
    if (e.payload.ok) void get().classify() // le modèle de texte est là : Typo et Recette sont cherchés dans toutes les images
    else set({ error: e.payload.error })
  })
  await listen<string>('ai-provider', (e) => set({ provider: e.payload }))

  let writing = Promise.resolve()
  await listen<{ results: EmbedResult[]; failed: string[]; done: number; total: number }>('ai-batch', (e) => {
    set((s) => ({ embedDone: e.payload.done, embedTotal: e.payload.total, failed: s.failed + e.payload.failed.length }))
    writing = writing
      .then(() => saveEmbeddings(e.payload.results))
      .catch((err) => set({ error: `Les empreintes d'IA n'ont pas pu être enregistrées : ${String(err)}` }))
  })
  await listen<{ error: string | null; provider: string | null; seconds: number }>('ai-done', async (e) => {
    await writing
    const again = embedAgain
    embedAgain = false
    set((s) => ({
      error: e.payload.error ?? s.error,
      lastRun: e.payload.error ? null : { seconds: e.payload.seconds, provider: e.payload.provider },
    }))
    await get().refresh()
    resetSearchIndex() // de nouvelles empreintes : la recherche par contenu les relira
    const { pending, failed, embedTotal } = get()
    // Des images sont arrivées pendant l'analyse : on les fait tout de suite (les images illisibles ne relancent rien).
    if (!e.payload.error && shouldEmbedAgain({ requested: again, pending, failed })) {
      void get().embed()
      return
    }
    // De nouvelles images ont leur empreinte : on les classe (même si quelques images n'ont pas pu être analysées).
    if (!e.payload.error && embedTotal > 0) void get().classify()
  })
  // Couleurs dominantes : calculées sur les miniatures, sans modèle ni téléchargement.
  let colorWriting = Promise.resolve()
  await listen<{ results: ColorResult[] }>('colors-batch', (e) => {
    colorWriting = colorWriting.then(() => saveColors(e.payload.results)).catch(() => undefined)
  })
  await listen('colors-done', async () => {
    await colorWriting
    await get().refreshColors()
    await useGrid.getState().loadColors()
  })
  // Texte lu dans les vidéos (recettes…) : par la lecture de texte de Windows, sans rien télécharger.
  let ocrWriting = Promise.resolve()
  await listen<{ results: OcrResult[] }>('ocr-batch', (e) => {
    ocrWriting = ocrWriting.then(() => saveOcr(e.payload.results)).catch(() => undefined)
  })
  await listen<{ error: string | null }>('ocr-done', async (e) => {
    await ocrWriting
    if (e.payload.error) set({ error: e.payload.error })
    await get().refreshOcr()
    await useGrid.getState().load()
  })
  // Les nouvelles miniatures : c'est la bibliothèque qui appelle catchUp(), une fois les miniatures écrites en base
  // (avant, l'analyse partait trop tôt, ne trouvait rien à faire, et ne repassait jamais).
}
