import { useState } from 'react'
import type { AgentRole } from '../types/workflow'
import { CIRCUITS, DEFAULT_CIRCUIT, getCircuit, type CircuitKey } from '../config/circuits'
import { describeApiError, startProcess } from '../services/workflowClient'

interface Props {
  role: AgentRole
  onStarted: (businessKey: string) => void
  onNotify: (msg: string, kind: 'success' | 'error') => void
}

function suggestReference(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `DOS-${ymd}-${rand}`
}

export default function InitiationForm({ role, onStarted, onNotify }: Props) {
  const [reference, setReference] = useState(suggestReference)
  const [objet, setObjet] = useState('')
  const [circuitKey, setCircuitKey] = useState<CircuitKey>(DEFAULT_CIRCUIT.key)
  const [loading, setLoading] = useState(false)

  if (!role.canInitiate) return null

  const circuit = getCircuit(circuitKey)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reference.trim() || !objet.trim()) {
      onNotify('Veuillez renseigner la référence du dossier et l’objet de l’acte.', 'error')
      return
    }
    setLoading(true)
    try {
      await startProcess({
        processKey: circuit.processKey,
        businessKey: reference.trim(),
        objet: objet.trim(),
        roleInitiateur: role.roleInitiateur,
        acteur: `${role.nom} (${role.matricule})`,
      })
      onNotify(`Dossier ${reference.trim()} créé et soumis.`, 'success')
      onStarted(reference.trim())
    } catch (err) {
      const e = describeApiError(err)
      onNotify(
        e.kind === 'NETWORK' || e.kind === 'CORS'
          ? 'Impossible de joindre le serveur. Veuillez réessayer.'
          : 'Impossible de créer le dossier. Veuillez réessayer.',
        'error',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Nouveau dossier
      </h2>
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-[1fr_1.2fr_1fr_auto] md:items-end">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Référence du dossier
          </label>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-girafe-500 focus:outline-none focus:ring-1 focus:ring-girafe-500"
            placeholder="Ex : DOS-20261202-1234"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Objet de l’acte
          </label>
          <input
            value={objet}
            onChange={(e) => setObjet(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-girafe-500 focus:outline-none focus:ring-1 focus:ring-girafe-500"
            placeholder={`Ex : ${circuit.label} — objet de la demande`}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Démarche
          </label>
          <select
            value={circuitKey}
            onChange={(e) => setCircuitKey(e.target.value as CircuitKey)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-girafe-500 focus:outline-none focus:ring-1 focus:ring-girafe-500"
          >
            {CIRCUITS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-girafe-700 px-5 py-2 text-sm font-medium text-white hover:bg-girafe-800 disabled:opacity-50 md:w-auto"
          >
            {loading ? 'Envoi…' : 'Créer et soumettre'}
          </button>
        </div>
      </form>
    </section>
  )
}
