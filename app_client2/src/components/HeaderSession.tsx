import type { AgentRoleKey, AgentSession } from '../types/workflow'
import { AGENTS, createAgentSession } from '../config/agents'

interface Props {
  session: AgentSession
  onSessionChange: (session: AgentSession) => void
}

export default function HeaderSession({ session, onSessionChange }: Props) {
  const switchAgent = (key: AgentRoleKey) => {
    const next = AGENTS.find((agent) => agent.key === key)
    if (next) onSessionChange(createAgentSession(next))
  }

  return (
    <header className="border-b border-rh-800 bg-rh-950 text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rh-300">
            Portail RH
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Gestion des Congés</h1>
          <p className="mt-1 text-sm text-rh-100">
            Demandes, validations et suivi des congés
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-rh-100">Agent connecté :</span>
            <select
              value={session.agent.key}
              onChange={(event) => switchAgent(event.target.value as AgentRoleKey)}
              className="rounded-lg border border-rh-700 bg-rh-900 px-3 py-2 font-medium text-white focus:border-rh-400 focus:outline-none focus:ring-2 focus:ring-rh-500"
            >
              {AGENTS.map((agent) => (
                <option key={agent.key} value={agent.key}>
                  {agent.nom} — {agent.label}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-lg border border-rh-800 bg-rh-900/80 px-3 py-2">
            <div className="text-sm font-semibold">{session.agent.nom}</div>
            <div className="text-xs text-rh-200">{session.agent.label}</div>
          </div>
        </div>
      </div>
    </header>
  )
}
