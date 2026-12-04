import { useState } from 'react'
import HeaderSession from './components/HeaderSession'
import InitiationForm from './components/InitiationForm'
import TaskInbox from './components/TaskInbox'
import DossierTracker from './components/DossierTracker'
import { ROLES, makeFakeJwt } from './config/roles'
import { setWorkflowSession } from './services/workflowClient'
import type { AgentSession } from './types/workflow'

interface Notice {
  id: number
  message: string
  kind: 'success' | 'error'
}

export default function App() {
  const [session, setSession] = useState<AgentSession>(() => ({
    role: ROLES.AGENT_BUREAU,
    token: makeFakeJwt({ agent: 'AGENT_BUREAU', group: ROLES.AGENT_BUREAU.candidateGroup }),
    issuedAt: Date.now(),
  }))
  const [notices, setNotices] = useState<Notice[]>([])
  const [refreshSignal, setRefreshSignal] = useState(0)
  const [trackedKey, setTrackedKey] = useState<string | null>(null)

  // Session posée de façon synchrone : les useEffect des enfants
  // (TaskInbox, DossierTracker) s'exécutent avant celui du parent.
  setWorkflowSession({ role: session.role, token: session.token })

  const notify = (message: string, kind: 'success' | 'error') => {
    const id = Date.now() + Math.random()
    setNotices((n) => [...n, { id, message, kind }])
    setTimeout(() => setNotices((n) => n.filter((x) => x.id !== id)), 6000)
  }

  const bumpRefresh = () => setRefreshSignal((s) => s + 1)

  return (
    <div className="min-h-screen bg-slate-100">
      <HeaderSession session={session} onSessionChange={setSession} />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <InitiationForm
          role={session.role}
          onStarted={(bk) => {
            setTrackedKey(bk)
            bumpRefresh()
          }}
          onNotify={notify}
        />

        <div className="grid gap-5 lg:grid-cols-2">
          <TaskInbox
            role={session.role}
            refreshSignal={refreshSignal}
            onNotify={notify}
            onActionDone={(bk) => {
              setTrackedKey(bk)
              bumpRefresh()
            }}
          />
          <DossierTracker
            refreshSignal={refreshSignal}
            trackedKey={trackedKey}
            onTrackedKey={setTrackedKey}
            onNotify={notify}
          />
        </div>

        <footer className="pb-4 text-center text-xs text-slate-400">
          GIRAFE — Espace de travail des agents administratifs
        </footer>
      </main>

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-96 flex-col gap-2">
        {notices.map((n) => (
          <div
            key={n.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-lg ${
              n.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {n.message}
          </div>
        ))}
      </div>
    </div>
  )
}
