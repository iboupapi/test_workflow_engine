import type {
  AgentRole,
  ApiError,
  CompleteTaskPayload,
  DossierHistoryEntry,
  StartProcessResponse,
  WorkflowDossier,
  WorkflowTask,
} from '../types/workflow'
import { DEFAULT_CIRCUIT } from '../config/circuits'

const BASE_URL = (import.meta.env.VITE_SOCLE_URL || 'http://localhost:8080').replace(/\/$/, '')

export interface WorkflowSession {
  role: AgentRole
  token: string
}

let session: WorkflowSession | null = null

export function setWorkflowSession(s: WorkflowSession | null) {
  session = s
}

export function getWorkflowSession() {
  return session
}

function acteurLabel(role: AgentRole): string {
  return `${role.nom} (${role.matricule})`
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!session) {
    throw { kind: 'UNKNOWN', message: 'Aucun agent connecté. Sélectionnez un compte.' } satisfies ApiError
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Agent-Id': session.role.matricule,
    'X-Agent-Nom': session.role.nom,
    'X-Agent-Role': session.role.key,
    'X-Agent-Group': session.role.candidateGroup,
    'X-Client-App': 'girafe-portail-agents',
    ...(options.headers as Record<string, string> | undefined),
  }

  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  } catch (err) {
    const isCors =
      err instanceof TypeError &&
      (err.message.toLowerCase().includes('failed to fetch') ||
        err.message.toLowerCase().includes('networkerror'))
    const apiError: ApiError = isCors
      ? {
          kind: 'CORS',
          message:
            'Appel réseau bloqué (CORS ou socle injoignable). Vérifiez que le socle tourne sur ' +
            BASE_URL +
            ' et qu\'il autorise l\'origine http://localhost:5173.',
        }
      : {
          kind: 'NETWORK',
          message: `Socle injoignable à ${BASE_URL} : ${(err as Error).message}`,
        }
    throw apiError
  }

  if (!res.ok) {
    let detail = ''
    try {
      const body = await res.text()
      detail = body ? ` — ${body.slice(0, 300)}` : ''
    } catch {
      /* ignore */
    }
    const apiError: ApiError = {
      kind: 'HTTP',
      status: res.status,
      message: `Erreur HTTP ${res.status} ${res.statusText}${detail}`,
    }
    throw apiError
  }

  if (res.status === 204) return undefined as T
  const text = await res.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    return text as unknown as T
  }
}

/** Le contrôleur FlowableSmokeController attend des @RequestParam (query string). */
function withParams(path: string, params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== '') qs.set(k, v)
  }
  const s = qs.toString()
  return s ? `${path}?${s}` : path
}

/** Démarre une instance du circuit choisi (processKey du socle). */
export async function startProcess(input: {
  processKey?: string
  businessKey: string
  objet: string
  roleInitiateur: string
  acteur: string
}): Promise<StartProcessResponse> {
  return request<StartProcessResponse>(
    withParams('/debug/flowable/start', {
      processKey: input.processKey ?? DEFAULT_CIRCUIT.processKey,
      businessKey: input.businessKey,
      roleInitiateur: input.roleInitiateur,
      objet: input.objet,
      acteur: input.acteur,
    }),
    { method: 'POST' },
  )
}

/** Bannette des tâches actives pour le candidateGroup du rôle connecté. */
export async function listTasks(candidateGroup: string): Promise<WorkflowTask[]> {
  const data = await request<WorkflowTask[] | { tasks?: WorkflowTask[]; content?: WorkflowTask[] }>(
    `/debug/flowable/tasks?group=${encodeURIComponent(candidateGroup)}`,
  )
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    if (Array.isArray(data.tasks)) return data.tasks
    if (Array.isArray(data.content)) return data.content
  }
  return []
}

/** Complète une tâche : decision=APPROUVE|REJETE (+ motifRejet obligatoire si REJETE). */
export async function completeTask(
  taskId: string,
  payload: CompleteTaskPayload,
): Promise<unknown> {
  return request(
    withParams(`/debug/flowable/tasks/${encodeURIComponent(taskId)}/complete`, {
      decision: payload.decision,
      motifRejet: payload.motifRejet,
      acteur: payload.acteur,
    }),
    { method: 'POST' },
  )
}

/** État courant + historique complet d'un dossier. */
export async function getDossier(businessKey: string): Promise<WorkflowDossier> {
  const data = await request<unknown>(
    `/debug/flowable/dossiers/${encodeURIComponent(businessKey)}`,
  )
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    if (obj.dossier && typeof obj.dossier === 'object') {
      const d = obj.dossier as WorkflowDossier
      if (!d.history && Array.isArray(obj.history)) {
        d.history = obj.history as DossierHistoryEntry[]
      }
      return d
    }
  }
  return data as WorkflowDossier
}

export function describeApiError(err: unknown): { kind: string; message: string; status?: number } {
  if (err && typeof err === 'object' && 'message' in err) {
    const e = err as ApiError
    return { kind: e.kind ?? 'UNKNOWN', message: e.message, status: e.status }
  }
  return { kind: 'UNKNOWN', message: String(err) }
}
