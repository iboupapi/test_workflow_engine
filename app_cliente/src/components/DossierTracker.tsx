import { useCallback, useEffect, useState } from 'react'
import type { DossierHistoryEntry, WorkflowDossier } from '../types/workflow'
import { describeApiError, getDossier } from '../services/workflowClient'
import { getCircuit } from '../config/circuits'

interface Props {
  refreshSignal: number
  trackedKey: string | null
  onTrackedKey: (key: string | null) => void
  onNotify: (msg: string, kind: 'success' | 'error') => void
}

function varOf(dossier: WorkflowDossier, key: string): string | undefined {
  const v = dossier.variables?.[key] ?? dossier[key]
  return v == null ? undefined : String(v)
}

/** Traduit une étape/activité technique en libellé métier lisible. */
function stepLabel(raw: string | undefined | null): string | null {
  if (!raw) return null
  const s = raw.toLowerCase()
  if (s.includes('numeroteur') || s.includes('finalisation') || s.includes('numero'))
    return 'Numérotation et clôture de l’acte'
  if (s.includes('visa')) return 'Visa et contrôle du dossier'
  if (s.includes('juridique') || s.includes('sgg')) return 'Validation juridique (SGG)'
  if (s.includes('cabinet') || s.includes('supervision')) return 'Supervision du cabinet (SG)'
  if (s.includes('dgfp') || s.includes('carriere')) return 'Validation DGFP'
  if (s.includes('conge')) {
    if (
      s.includes('validee') ||
      s.includes('cloture') ||
      s.includes('termine') ||
      s.includes('finalis')
    )
      return 'Demande de congé validée'
    if (s.includes('division')) return 'Validation de la division'
    if (s.includes('bureau')) return 'Validation du bureau'
    return 'Traitement de la demande de congé'
  }
  if (s.includes('division')) return 'Validation de la division'
  if (s.includes('bureau') || s.includes('validation')) return 'Validation du bureau'
  return null
}

function statusLabel(d: WorkflowDossier): string {
  if (d.ended)
    return d.processKey === getCircuit('DEMANDE_CONGE').processKey
      ? 'Demande de congé validée'
      : 'Acte numéroté et clôturé'

  const pending = d.activeTasks?.[0]
  const activity =
    d.currentActivity ??
    varOf(d, 'etape') ??
    pending?.name ??
    pending?.taskDefinitionKey ??
    null
  const label = stepLabel(activity)
  if (label) return `En attente chez ${label}`
  return 'En cours de traitement'
}

function fmtDate(v: unknown): string | null {
  if (v == null) return null
  const d = v instanceof Date ? v : new Date(typeof v === 'number' ? v : String(v))
  return Number.isNaN(d.getTime()) ? null : d.toLocaleString('fr-FR')
}

function decisionLabel(h: DossierHistoryEntry): string {
  const raw = (h.decision ?? h.statut ?? '').toString().toLowerCase()
  if (raw.includes('rejet')) return 'Rejeté'
  if (raw.includes('approv') || raw.includes('valid')) return 'Validé'
  if (raw.includes('termine') || raw.includes('complete') || raw.includes('cloture')) return 'Clôturé'
  if (raw.includes('cours')) return 'En cours'
  return h.endTime ? 'Traité' : 'En cours'
}

export default function DossierTracker({ refreshSignal, trackedKey, onTrackedKey }: Props) {
  const [input, setInput] = useState('')
  const [dossier, setDossier] = useState<WorkflowDossier | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (key: string) => {
      if (!key.trim()) return
      setLoading(true)
      setError(null)
      try {
        setDossier(await getDossier(key.trim()))
        onTrackedKey(key.trim())
      } catch (err) {
        setDossier(null)
        const e = describeApiError(err)
        console.error('[DossierTracker] getDossier failed:', err)
        setError(
          e.kind === 'NETWORK' || e.kind === 'CORS'
            ? 'Impossible de joindre le serveur. Veuillez réessayer.'
            : e.status === 404
              ? 'Dossier introuvable. Vérifiez la référence saisie.'
              : `Impossible de charger le dossier${
                  e.status ? ` (erreur ${e.status})` : ''
                }. Veuillez réessayer.`,
        )
      } finally {
        setLoading(false)
      }
    },
    [onTrackedKey],
  )

  useEffect(() => {
    if (trackedKey && refreshSignal > 0) void load(trackedKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal])

  const history = dossier?.history ?? []
  const objet = dossier ? (varOf(dossier, 'objet') ?? varOf(dossier, 'objetActe') ?? '—') : ''
  const motifRejet = dossier ? varOf(dossier, 'motifRejet') : undefined

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Suivi du dossier
      </h2>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void load(input)
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Référence du dossier (ex : DOS-20261202-1234)"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-girafe-500 focus:outline-none focus:ring-1 focus:ring-girafe-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-girafe-700 px-4 py-2 text-sm font-medium text-white hover:bg-girafe-800 disabled:opacity-50"
        >
          {loading ? 'Chargement…' : 'Rechercher'}
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {dossier && (
        <div className="mt-4">
          <div className="rounded-lg border border-girafe-200 bg-girafe-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded bg-white px-2 py-1 text-sm font-semibold text-girafe-800">
                {dossier.businessKey}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-girafe-800">
                {statusLabel(dossier)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-700">{objet}</p>
            {motifRejet && (
              <p className="mt-2 rounded-md border border-amber-300 bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                <span className="font-semibold">Motif de rejet :</span> {motifRejet}
              </p>
            )}
          </div>

          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Historique des actions
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-400">Aucune action enregistrée pour ce dossier.</p>
          ) : (
            <ol className="relative ml-3 space-y-4 border-l-2 border-slate-200 pl-5">
              {history.map((h, i) => {
                const etape =
                  stepLabel(h.activityName ?? h.name) ??
                  stepLabel(h.activityId ?? h.taskDefinitionKey ?? h.taskId) ??
                  'Étape du circuit'
                const acteur = h.assignee ?? h.userId ?? null
                const decision = decisionLabel(h)
                const motif = h.motifRejet
                const isRejet = decision === 'Rejeté'
                return (
                  <li key={i} className="relative">
                    <span
                      className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                        isRejet
                          ? 'bg-red-500'
                          : decision === 'Validé' || decision === 'Clôturé'
                            ? 'bg-emerald-500'
                            : 'bg-girafe-500'
                      }`}
                    />
                    <div className="text-sm">
                      <span className="font-medium text-slate-800">{etape}</span>
                      {acteur && <span className="ml-2 text-xs text-slate-500">— {acteur}</span>}
                    </div>
                    <div className="text-xs">
                      <span
                        className={`font-medium ${isRejet ? 'text-red-600' : 'text-slate-600'}`}
                      >
                        {decision}
                      </span>
                      {fmtDate(h.startTime) && (
                        <span className="ml-2 text-slate-400">
                          {fmtDate(h.startTime)}
                          {h.endTime ? ` → ${fmtDate(h.endTime)}` : ''}
                        </span>
                      )}
                    </div>
                    {motif && <p className="mt-1 text-xs text-amber-700">Motif : {motif}</p>}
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
