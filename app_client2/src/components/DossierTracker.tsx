import { useCallback, useEffect, useState } from 'react'
import type { AgentSession, CongesDossier, CongesHistoryEntry } from '../types/workflow'
import { describeApiError, getCongesDossier } from '../services/workflowClient'
import { decisionLabel, formatDate, stepLabel } from '../utils/labels'

interface Props {
  session: AgentSession
  trackedKey: string | null
  trackerNonce: number
  onTrackRequest: (businessKey: string) => void
  onNotify: (message: string, kind: 'success' | 'error') => void
}

function variableText(dossier: CongesDossier, key: string): string | null {
  const value = dossier.variables?.[key] ?? dossier[key]
  if (value == null || value === '') return null
  return String(value)
}

function historyDecision(entry: CongesHistoryEntry): string {
  if (entry.decision) return decisionLabel(entry.decision)
  return entry.endTime ? 'Étape enregistrée' : 'En cours'
}

export default function DossierTracker({
  session,
  trackedKey,
  trackerNonce,
  onTrackRequest,
  onNotify,
}: Props) {
  const [input, setInput] = useState('')
  const [dossier, setDossier] = useState<CongesDossier | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (businessKey: string) => {
      setLoading(true)
      setError(null)
      try {
        setDossier(await getCongesDossier(session, businessKey))
      } catch (requestError) {
        setDossier(null)
        setError(describeApiError(requestError).message)
      } finally {
        setLoading(false)
      }
    },
    [session],
  )

  useEffect(() => {
    if (!trackedKey) {
      setDossier(null)
      setInput('')
      return
    }
    setInput(trackedKey)
    void load(trackedKey)
  }, [load, trackedKey, trackerNonce])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const businessKey = input.trim()
    if (!businessKey) {
      onNotify('Veuillez saisir la référence de la demande.', 'error')
      return
    }
    onTrackRequest(businessKey)
  }

  const activeTask = dossier?.activeTasks?.[0]
  const currentStep = activeTask ? stepLabel(activeTask.taskDefinitionKey ?? activeTask.name) : null
  const objet = dossier ? variableText(dossier, 'objet') ?? 'Objet non précisé' : ''
  const history = dossier?.history ?? []

  return (
    <section className="rounded-2xl border border-rh-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-rh-800">
        Suivi de la demande
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Consultez l’avancement et l’historique des décisions.
      </p>

      <form onSubmit={submitSearch} className="mt-4 flex gap-2">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Référence de la demande (ex : CNG-20261203-1001)"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rh-600 focus:outline-none focus:ring-2 focus:ring-rh-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-rh-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rh-800 disabled:opacity-60"
        >
          {loading ? 'Chargement…' : 'Suivre'}
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {dossier && (
        <div className="mt-5">
          <div className="rounded-xl border border-rh-200 bg-rh-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-rh-900">
                {dossier.businessKey}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  dossier.ended
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-white text-rh-800 ring-1 ring-rh-200'
                }`}
              >
                {dossier.ended
                  ? 'Demande de congé accordée et clôturée'
                  : currentStep
                    ? `Étape courante : ${currentStep}`
                    : 'En cours de traitement'}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-700">{objet}</p>
            {formatDate(dossier.startTime) && (
              <p className="mt-2 text-xs text-slate-500">
                Déposée le {formatDate(dossier.startTime)}
              </p>
            )}
          </div>

          <h3 className="mb-3 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Historique des étapes
          </h3>
          {history.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
              Aucune étape enregistrée pour cette demande.
            </p>
          ) : (
            <ol className="relative ml-3 space-y-5 border-l-2 border-rh-200 pl-6">
              {history.map((entry, index) => {
                const label = decisionLabel(entry.decision)
                const rejected = entry.decision?.trim().toUpperCase() === 'REJETE'
                const approved = entry.decision?.trim().toUpperCase() === 'APPROUVE'
                const motif = entry.motifRejet?.trim()
                const start = formatDate(entry.startTime)
                const end = formatDate(entry.endTime)

                return (
                  <li key={entry.taskId ?? index} className="relative">
                    <span
                      className={`absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                        rejected ? 'bg-red-500' : approved ? 'bg-emerald-500' : 'bg-rh-500'
                      }`}
                    />
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-slate-800">
                        {stepLabel(entry.taskDefinitionKey ?? entry.name)}
                      </span>
                      {entry.assignee && (
                        <span className="text-xs text-slate-500">— {entry.assignee}</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
                      <span className={rejected ? 'font-semibold text-red-700' : 'font-medium text-slate-700'}>
                        {historyDecision(entry)}
                      </span>
                      {start && (
                        <span className="text-slate-400">
                          {start}
                          {end ? ` → ${end}` : ''}
                        </span>
                      )}
                    </div>
                    {rejected && motif && (
                      <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        Motif : {motif}
                      </p>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  )
}
