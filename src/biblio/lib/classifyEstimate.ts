// Ce que donne la « confiance minimale » du classement automatique, pour l'afficher sous son curseur.
// Mesuré en décembre 2026 sur les 5 036 images rangées de Victor (validation en 5 plis, correction du déséquilibre à 0,4) :
// pour chaque seuil, la part des images rangées dans un type et, parmi elles, la part de bons types.

const TABLE: Record<number, [number, number]> = {
  20: [99, 79], 25: [97, 81], 30: [93, 82], 35: [88, 84], 40: [81, 86], 45: [74, 88], 50: [67, 90], 55: [60, 92],
  60: [54, 93], 65: [48, 94], 70: [42, 95], 75: [35, 96], 80: [29, 97], 85: [23, 98], 90: [16, 99], 95: [8, 99],
}

/** Pour une confiance minimale (0 à 1) : environ quelle part des images est rangée, et avec quelle part de bons types (en %). */
export function thresholdEstimate(threshold: number): { ranged: number; right: number } {
  const t = Math.min(95, Math.max(20, Math.round((threshold * 100) / 5) * 5))
  const [ranged, right] = TABLE[t]
  return { ranged, right }
}

/** Ancienne valeur par défaut de Victor (65 %) remplacée une fois par la nouvelle (40 %) avec la règle 10. */
export const NEW_DEFAULT_THRESHOLD = 0.4
