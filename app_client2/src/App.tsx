import { useState } from 'react'
import HeaderSession from './components/HeaderSession'
import CongesRequestForm from './components/CongesRequestForm'
import TaskInbox from './components/TaskInbox'
import DossierTracker from './components/DossierTracker'
import { AGENTS, createAgentSession } from './config/agents'
import type { AgentSession } from './types/workflow'

interface Notice {
  id: number
  message: string
  kind: 'success' | 'error'
}

export default function App() {
  const [session, setSession] = useState<AgentSession>(() => createAgentSession(AGENTS[0]))
  const [trackedKey, setTrackedKey] = useState<string | null>(null)
  const [trackerNonce, setTrackerNonce] = useState(0)
  const [inboxNonce, setInboxNonce] = useState(0)
  const [notices, setNotices] = useState<Notice[]>([])

  const notify = (message: string, kind: 'success' | 'error') => {
    const id = Date.now() + Math.random()
    setNotices((current) => [...current, { id, message, kind }])
    setTimeout(() => setNotices((current) => current.filter((notice) => notice.id !== id)), 6000)
  }

  const trackRequest = (businessKey: string) => {
    setTrackedKey(businessKey)
    setTrackerNonce((nonce) => nonce + 1)
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <HeaderSession session={session} onSessionChange={setSession} />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6">
        <CongesRequestForm
          session={session}
          onStarted={(businessKey) => {
            trackRequest(businessKey)
            setInboxNonce((nonce) => nonce + 1)
          }}
          onNotify={notify}
        />

        <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <TaskInbox
            session={session}
            refreshSignal={inboxNonce}
            onActionDone={trackRequest}
            onNotify={notify}
          />
          <DossierTracker
            session={session}
            trackedKey={trackedKey}
            trackerNonce={trackerNonce}
            onTrackRequest={trackRequest}
            onNotify={notify}
          />
        </div>

        <footer className="pb-4 text-center text-xs text-slate-400">
          Portail RH — Gestion des Congés et Absences
        </footer>
      </main>

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {notices.map((notice) => (
          <div
            key={notice.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-lg ${
              notice.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {notice.message}
          </div>
        ))}
      </div>
    </div>
  )
}
