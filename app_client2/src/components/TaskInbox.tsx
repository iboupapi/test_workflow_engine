import { useCallback, useEffect, useState } from 'react'
import type { AgentSession, CongesTask } from '../types/workflow'
import { completeCongesTask, describeApiError, listCongesTasks } from '../services/workflowClient'
import { formatDate, isAgentRevisionTask, isChefValidationTask, stepLabel } from '../utils/labels'

interface Props {
  session: AgentSession
  refreshSignal: number
  onActionDone: (businessKey: string) => void
  onNotify: (message: string, kind: 'success' | 'error') => void
}

function taskKey(task: CongesTask): string {
  return task.taskId ?? task.id ?? ''
}

export default function TaskInbox({ session, refreshSignal, onActionDone, onNotify }: Props) {
  const [tasks, setTasks] = useState<CongesTask[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [motifs, setMotifs] = useState<Record<string, string>>({})
  const [motifErrors, setMotifErrors] = useState<Record<string, boolean>>({})
  const [busyTask, setBusyTask] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setTasks(await listCongesTasks(session))
    } catch (requestError) {
      setTasks([])
      setError(describeApiError(requestError).message)
    } finally {
      setLoading(false)
    }
  }, [session])

  useEffect(() => {
    void refresh()
  }, [refresh, refreshSignal])

  const decide = async (task: CongesTask, decision: 'APPROUVE' | 'REJETE') => {
    const id = taskKey(task)
    if (!id) {
      onNotify('Cette étape ne peut pas être traitée. Actualisez la liste.', 'error')
      return
    }

    const motif = (motifs[id] ?? '').trim()
    if (decision === 'REJETE' && !motif) {
      setMotifErrors((current) => ({ ...current, [id]: true }))
      onNotify('Veuillez indiquer le motif du rejet.', 'error')
      return
    }

    setBusyTask(id)
    try {
      const result = await completeCongesTask(
        session,
        id,
        decision,
        decision === 'REJETE' ? motif : undefined,
      )
      await refresh()
      if (task.businessKey) onActionDone(task.businessKey)

      if (decision === 'REJETE') {
        onNotify('Demande renvoyée pour correction.', 'success')
      } else if (result.ended) {
        onNotify('Demande de congé accordée et clôturée.', 'success')
      } else {
        onNotify('Étape accordée et demande transmise.', 'success')
      }
    } catch (requestError) {
      onNotify(describeApiError(requestError).message, 'error')
    } finally {
      setBusyTask(null)
    }
  }

  return (
    <section className="rounded-2xl border border-rh-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-rh-800">
            Demandes à traiter
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Étapes en attente pour le poste de {session.agent.label}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {tasks.length === 0 && !loading && !error && (
        <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          Aucune demande de congé n’attend d’action pour votre poste.
        </div>
      )}

      <ul className="space-y-3">
        {tasks.map((task, index) => {
          const id = taskKey(task)
          const reference = task.businessKey ?? 'Référence non disponible'
          const objet = task.objet?.trim() || 'Objet non précisé'
          const currentStep = stepLabel(task.taskDefinitionKey ?? task.name)
          const isRejected = task.derniereDecision?.trim().toUpperCase() === 'REJETE'
          const isAgentStep = isAgentRevisionTask(task)
          const isChefStep = isChefValidationTask(task)
          const busy = busyTask === id
          const createdAt = formatDate(task.createTime)
          const approveLabel = isAgentStep
            ? isRejected
              ? 'Soumettre à nouveau'
              : 'Transmettre au Chef de bureau'
            : isChefStep
              ? 'Accorder'
              : 'Traiter'

          return (
            <li
              key={id || `${reference}-${index}`}
              className={`rounded-xl border p-4 ${
                isRejected ? 'border-amber-300 bg-amber-50/70' : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-rh-100 px-2.5 py-1 text-sm font-semibold text-rh-900">
                      {reference}
                    </span>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                      {currentStep}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-800">{objet}</p>
                  {createdAt && <p className="mt-1 text-xs text-slate-500">Reçue le {createdAt}</p>}

                  {isRejected && (
                    <div className="mt-3 rounded-lg border border-amber-300 bg-amber-100/80 px-3 py-2 text-sm text-amber-900">
                      <span className="font-semibold">Renvoyé pour correction :</span>{' '}
                      {task.motifRejet?.trim() || 'Motif non précisé'}
                    </div>
                  )}
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-72">
                  {session.agent.canReject && (
                    <div>
                      <label
                        htmlFor={`motif-${id || index}`}
                        className="mb-1 block text-xs font-medium text-slate-600"
                      >
                        Motif du rejet
                      </label>
                      <input
                        id={`motif-${id || index}`}
                        value={motifs[id] ?? ''}
                        onChange={(event) => {
                          const value = event.target.value
                          setMotifs((current) => ({ ...current, [id]: value }))
                          setMotifErrors((current) => ({ ...current, [id]: false }))
                        }}
                        className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                          motifErrors[id]
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                            : 'border-slate-300 focus:border-rh-600 focus:ring-rh-200'
                        }`}
                        placeholder="Obligatoire pour un rejet"
                      />
                      {motifErrors[id] && (
                        <p className="mt-1 text-xs text-red-600">Le motif du rejet est obligatoire.</p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void decide(task, 'APPROUVE')}
                      disabled={busy || !id}
                      className="rounded-lg bg-rh-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rh-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {busy ? 'Envoi…' : approveLabel}
                    </button>
                    {session.agent.canReject && (
                      <button
                        type="button"
                        onClick={() => void decide(task, 'REJETE')}
                        disabled={busy || !id}
                        className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busy ? 'Envoi…' : 'Rejeter'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
