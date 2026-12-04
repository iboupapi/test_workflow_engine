import { useState } from 'react'
import type { AgentSession } from '../types/workflow'
import { describeApiError, startCongesRequest } from '../services/workflowClient'

interface Props {
  session: AgentSession
  onStarted: (businessKey: string) => void
  onNotify: (message: string, kind: 'success' | 'error') => void
}

function suggestReference(): string {
  const now = new Date()
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `CNG-${date}-${suffix}`
}

export default function CongesRequestForm({ session, onStarted, onNotify }: Props) {
  const [reference, setReference] = useState(suggestReference)
  const [objet, setObjet] = useState('Congé annuel — 15 jours')
  const [loading, setLoading] = useState(false)

  if (!session.agent.canInitiate) {
    return (
      <section className="rounded-2xl border border-rh-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Nouvelle demande de congé
        </h2>
        <p className="mt-3 rounded-xl bg-rh-50 px-4 py-3 text-sm text-rh-900">
          L’enregistrement d’une demande est réservé à l’Agent de Bureau. Votre rôle permet de
          consulter les demandes et de les traiter selon votre niveau de validation.
        </p>
      </section>
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const businessKey = reference.trim()
    const objetValue = objet.trim()

    if (!businessKey || !objetValue) {
      onNotify('Veuillez renseigner la référence et l’objet de la demande.', 'error')
      return
    }

    setLoading(true)
    try {
      const response = await startCongesRequest(session, {
        businessKey,
        objet: objetValue,
      })
      const createdKey = response.businessKey ?? businessKey
      onNotify(`Demande ${createdKey} créée et transmise pour traitement.`, 'success')
      onStarted(createdKey)
    } catch (error) {
      onNotify(describeApiError(error).message, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-2xl border border-rh-200 bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-rh-800">
          Nouvelle demande de congé
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Saisissez les informations de la demande avant de l’envoyer au circuit de validation.
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_1.4fr_auto] lg:items-end">
        <div>
          <label htmlFor="reference-conge" className="mb-1 block text-sm font-medium text-slate-700">
            Référence de la demande
          </label>
          <input
            id="reference-conge"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rh-600 focus:outline-none focus:ring-2 focus:ring-rh-500"
            placeholder="Ex : CNG-20261203-1001"
          />
        </div>

        <div>
          <label htmlFor="objet-conge" className="mb-1 block text-sm font-medium text-slate-700">
            Objet de la demande
          </label>
          <input
            id="objet-conge"
            value={objet}
            onChange={(event) => setObjet(event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-rh-600 focus:outline-none focus:ring-2 focus:ring-rh-500"
            placeholder="Ex : Congé annuel — 15 jours"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-rh-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rh-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Envoi…' : 'Créer et transmettre'}
        </button>
      </form>
    </section>
  )
}
