import { useCallback, useEffect, useState } from 'react'
import type { AgentRole, WorkflowTask } from '../types/workflow'
import {
  completeTask,
  describeApiError,
  getWorkflowSession,
  listTasks,
} from '../services/workflowClient'

interface Props {
  role: AgentRole
  refreshSignal: number
  onNotify: (msg: string, kind: 'success' | 'error') => void
  onActionDone: (businessKey: string) => void
}

function varOf(task: WorkflowTask, key: string): string | undefined {
  const v = task.variables?.[key] ?? task[key]
  return v == null ? undefined : String(v)
}

/** Libellé métier de l'étape, déduit des informations disponibles sur la tâche. */
function stepLabel(task: WorkflowTask): string {
  const raw = [
    varOf(task, 'etape'),
    varOf(task, 'currentActivity'),
    task.name,
    task.taskDefinitionKey,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  if (raw.includes('numeroteur') || raw.includes('finalisation') || raw.includes('numero'))
    return 'Attribution du numéro et clôture'
  if (raw.includes('visa')) return 'Visa et contrôle du dossier'
  if (raw.includes('juridique') || raw.includes('sgg')) return 'Validation juridique'
  if (raw.includes('cabinet') || raw.includes('supervision')) return 'Supervision du cabinet'
  if (raw.includes('dgfp') || raw.includes('carriere')) return 'Validation DGFP'
  if (raw.includes('conge')) {
    if (
      raw.includes('validee') ||
      raw.includes('cloture') ||
      raw.includes('termine') ||
      raw.includes('finalis')
    )
      return 'Demande de congé validée'
    if (raw.includes('division')) return 'Validation de la division'
    if (raw.includes('bureau')) return 'Validation du bureau'
    return 'Traitement de la demande de congé'
  }
  if (raw.includes('division')) return 'Validation de la division'
  if (raw.includes('bureau') || raw.includes('validation')) return 'Validation du bureau'
  return 'Traitement du dossier'
}

export default function TaskInbox({ role, refreshSignal, onNotify, onActionDone }: Props) {
  const [tasks, setTasks] = useState<WorkflowTask[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [motifs, setMotifs] = useState<Record<string, string>>({})
  const [busyTask, setBusyTask] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!getWorkflowSession()?.token) {
      setTasks([])
      setError(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setTasks(await listTasks(role.candidateGroup))
    } catch (err) {
      const e = describeApiError(err)
      console.error('[TaskInbox] listTasks failed:', err)
      setError(
        e.kind === 'NETWORK' || e.kind === 'CORS'
          ? 'Impossible de joindre le serveur. Veuillez réessayer.'
          : `Impossible de charger vos dossiers${
              e.status ? ` (erreur ${e.status})` : ''
            }. Veuillez réessayer.`,
      )
      setTasks([])
    } finally {
      setLoading(false)
    }
  }, [role.candidateGroup])

  useEffect(() => {
    void refresh()
  }, [refresh, refreshSignal])

  const acteur = `${role.nom} (${role.matricule})`

  /** Identifiant stable de la tâche côté socle (champ `taskId` du record ActiveTask). */
  const taskKey = (t: WorkflowTask): string => t.taskId ?? t.id ?? ''

  const decide = async (task: WorkflowTask, decision: 'APPROUVE' | 'REJETE') => {
    const taskId = taskKey(task)
    if (!taskId) {
      onNotify('Cette tâche ne peut pas être traitée. Veuillez actualiser la liste.', 'error')
      return
    }
    const motif = (motifs[taskId] ?? '').trim()
    if (decision === 'REJETE' && !motif) {
      onNotify('Veuillez renseigner un motif de rejet.', 'error')
      return
    }
    setBusyTask(taskId)
    try {
      await completeTask(taskId, {
        decision,
        motifRejet: decision === 'REJETE' ? motif : undefined,
        acteur,
      })
      onNotify(
        decision === 'APPROUVE' ? 'Dossier validé.' : 'Dossier rejeté.',
        'success',
      )
      if (task.businessKey) onActionDone(task.businessKey)
      await refresh()
    } catch (err) {
      const e = describeApiError(err)
      onNotify(
        e.kind === 'NETWORK' || e.kind === 'CORS'
          ? 'Impossible de joindre le serveur. Veuillez réessayer.'
          : 'L’action n’a pas pu être enregistrée. Veuillez réessayer.',
        'error',
      )
    } finally {
      setBusyTask(null)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Mes dossiers à traiter
        </h2>
        <button
          onClick={() => void refresh()}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tasks.length === 0 && !loading && !error && (
        <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          {getWorkflowSession()?.token
            ? 'Aucun dossier en attente pour votre poste.'
            : 'Sélectionnez un agent pour afficher ses dossiers.'}
        </p>
      )}

      <ul className="space-y-3">
        {tasks.map((task, index) => {
          const taskId = taskKey(task)
          const bk = task.businessKey ?? '—'
          const objet = varOf(task, 'objet') ?? varOf(task, 'objetActe') ?? '—'
          const motifRejet = varOf(task, 'motifRejet')
          const isRejectedReturn =
            varOf(task, 'rejetRetour') === 'true' ||
            varOf(task, 'derniereDecision') === 'REJETE' ||
            Boolean(motifRejet)
          const step = stepLabel(task)
          const busy = busyTask === taskId
          const submitLabel = step.includes('clôture') || step.includes('numéro')
            ? 'Clôturer'
            : isRejectedReturn && role.canInitiate
              ? 'Soumettre à nouveau'
              : 'Valider'

          return (
            <li
              key={taskId || `${task.businessKey ?? 'task'}-${index}`}
              className={`rounded-lg border p-4 ${
                isRejectedReturn ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-girafe-100 px-2 py-0.5 text-sm font-semibold text-girafe-800">
                      {bk}
                    </span>
                    <span className="text-xs text-slate-500">{step}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{objet}</p>
                  {isRejectedReturn && (
                    <p className="mt-2 rounded-md border border-amber-300 bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                      <span className="font-semibold">Renvoyé pour correction :</span>{' '}
                      {motifRejet ?? 'Motif non précisé'}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="flex gap-2">
                    <button
                      onClick={() => void decide(task, 'APPROUVE')}
                      disabled={busy}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {busy ? '…' : submitLabel}
                    </button>
                    {role.canReject && (
                      <button
                        onClick={() => void decide(task, 'REJETE')}
                        disabled={busy}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {busy ? '…' : 'Rejeter'}
                      </button>
                    )}
                  </div>
                  {role.canReject && (
                    <input
                      value={motifs[taskId] ?? ''}
                      onChange={(e) => setMotifs((m) => ({ ...m, [taskId]: e.target.value }))}
                      placeholder="Motif de rejet (obligatoire)"
                      className="w-64 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-red-400 focus:outline-none focus:ring-1 focus:ring-red-400"
                    />
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
