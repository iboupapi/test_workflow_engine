import type { CongesTask } from '../types/workflow'

const STEP_LABELS: Record<string, string> = {
  Activity_1tmzimy: 'Révision de la demande de congé',
  Activity_1u8flo1: 'Avis du Chef de bureau',
  Activity_0gs8ghx: 'Validation finale — Chef de division',
  'Agent bureau': 'Révision de la demande de congé',
  'Chef de bureau': 'Avis du Chef de bureau',
  'Chef de division': 'Validation finale — Chef de division',
}

export function stepLabel(raw: string | null | undefined): string {
  if (!raw) return 'Traitement de la demande de congé'
  const exact = STEP_LABELS[raw.trim()]
  if (exact) return exact

  const value = raw.toLowerCase()
  if (value.includes('conge') || value.includes('congé')) {
    if (value.includes('division')) return 'Validation finale — Chef de division'
    if (value.includes('bureau')) return 'Avis du Chef de bureau'
    return 'Révision de la demande de congé'
  }
  return 'Traitement de la demande de congé'
}

export function isAgentRevisionTask(task: CongesTask): boolean {
  const key = task.taskDefinitionKey?.trim()
  const name = task.name?.trim().toLowerCase() ?? ''
  return key === 'Activity_1tmzimy' || name === 'agent bureau'
}

export function isChefValidationTask(task: CongesTask): boolean {
  const key = task.taskDefinitionKey?.trim()
  const name = task.name?.trim().toLowerCase() ?? ''
  return key === 'Activity_1u8flo1' || key === 'Activity_0gs8ghx' || name === 'chef de bureau' || name === 'chef de division'
}

export function decisionLabel(decision: string | null | undefined): string {
  const value = decision?.trim().toUpperCase()
  if (value === 'APPROUVE') return 'Accordé'
  if (value === 'REJETE') return 'Renvoyé pour correction'
  return 'Étape enregistrée'
}

export function formatDate(value: string | number | Date | null | undefined): string | null {
  if (value == null || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
