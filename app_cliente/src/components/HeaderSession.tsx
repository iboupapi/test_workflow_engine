import type { AgentRole, AgentSession, RoleKey } from '../types/workflow'
import { ROLE_LIST, makeFakeJwt } from '../config/roles'

interface Props {
  session: AgentSession
  onSessionChange: (s: AgentSession) => void
}

export default function HeaderSession({ session, onSessionChange }: Props) {
  const { role } = session

  const switchRole = (key: RoleKey) => {
    const next: AgentRole = ROLE_LIST.find((r) => r.key === key)!
    onSessionChange({
      role: next,
      token: makeFakeJwt({ agent: next.key, group: next.candidateGroup }),
      issuedAt: Date.now(),
    })
  }

  return (
    <header className="bg-girafe-900 text-white shadow-lg">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">GIRAFE</h1>
          <p className="text-xs text-girafe-100">Validation des actes administratifs</p>
        </div>

        <div className="flex items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-girafe-100">Agent connecté :</span>
            <select
              value={role.key}
              onChange={(e) => switchRole(e.target.value as RoleKey)}
              className="rounded-md border border-girafe-700 bg-girafe-800 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-girafe-500"
            >
              {ROLE_LIST.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.nom} — {r.label}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-md bg-girafe-800/70 px-3 py-1.5">
            <div className="font-medium">{role.nom}</div>
            <div className="text-xs text-girafe-100">{role.label}</div>
          </div>
        </div>
      </div>
    </header>
  )
}
