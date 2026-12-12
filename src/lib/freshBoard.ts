// Un moodboard qu'on vient de créer : à sa première ouverture, son nom est sélectionné pour être tapé tout de suite (comme le titre d'une page Notion).

const fresh = new Set<string>()

/** Note qu'on vient de créer ce moodboard. */
export function markFreshBoard(id: string) {
  fresh.add(id)
}

/** Vrai si on vient de créer ce moodboard et que son nom n'a pas encore été sélectionné. */
export const isFreshBoard = (id: string) => fresh.has(id)

/** Vrai une seule fois, à la première ouverture d'un moodboard qu'on vient de créer. */
export function takeFreshBoard(id: string): boolean {
  return fresh.delete(id)
}
