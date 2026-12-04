export type CircuitKey = 'AVANCEMENT_ECHELON' | 'DEMANDE_CONGE'

export interface Circuit {
  /** Clé interne du circuit (jamais affichée à l'utilisateur). */
  key: CircuitKey
  /** Libellé métier affiché dans le sélecteur de démarche. */
  label: string
  /** Clé de définition de processus côté socle (usage technique uniquement). */
  processKey: string
}

export const CIRCUITS: readonly Circuit[] = [
  {
    key: 'AVANCEMENT_ECHELON',
    label: 'Avancement d’échelon (Circuit court)',
    processKey: 'girafe-circuit-court',
  },
  {
    key: 'DEMANDE_CONGE',
    label: 'Demande de congé',
    processKey: 'girafe-demande-conge',
  },
] as const

export const DEFAULT_CIRCUIT: Circuit = CIRCUITS[0]

export function getCircuit(key: CircuitKey): Circuit {
  return CIRCUITS.find((c) => c.key === key) ?? DEFAULT_CIRCUIT
}
