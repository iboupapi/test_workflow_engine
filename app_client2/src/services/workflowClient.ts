import type {
  AgentSession,
  ApiError,
  CompleteTaskResponse,
  CongesDecision,
  CongesDossier,
  CongesTask,
  StartProcessResponse,
} from '../types/workflow'

const BASE_URL = (import.meta.env.VITE_SOCLE_URL || 'http://localhost:8080').replace(/\/$/, '')
const PROCESS_KEY = 'girafe-demande-conge'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function hasErrorMessage(value: unknown): value is { error: string } {
  return isRecord(value) && typeof value.error === 'string' && value.error.length > 0
}

async function request<T>(session: AgentSession, path: string, options: RequestInit = {}): Promise<T> {
  const { agent } = session
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Agent-Id': agent.agentId,
    'X-Agent-Nom': agent.nom,
    'X-Agent-Role': agent.role,
    'X-Agent-Group': agent.candidateGroup,
    'X-Client-App': 'portail-rh-conges',
    ...(options.headers as Record<string, string> | undefined),
  }

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  } catch (error) {
    const isCors =
      error instanceof TypeError &&
      (error.message.toLowerCase().includes('failed to fetch') ||
        error.message.toLowerCase().includes('networkerror'))
    const apiError: ApiError = isCors
      ? {
          kind: 'CORS',
          message: `L'appel au service RH est bloqué depuis ce navigateur. Vérifiez que le service autorise l'adresse ${window.location.origin}.`,
        }
      : {
          kind: 'NETWORK',
          message: 'Le service RH est injoignable. Vérifiez qu’il est démarré.',
        }
    throw apiError
  }

  if (!response.ok) {
    throw {
      kind: 'HTTP',
      status: response.status,
      message: `Le service RH a retourné une erreur (${response.status}). Veuillez réessayer.`,
    } satisfies ApiError
  }

  const text = await response.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw { kind: 'UNKNOWN', message: 'Le service RH a retourné une réponse illisible.' } satisfies ApiError
  }
}

function withParams(path: string, params: Record<string, string | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value != null && value !== '') query.set(key, value)
  }
  const suffix = query.toString()
  return suffix ? `${path}?${suffix}` : path
}

export async function startCongesRequest(
  session: AgentSession,
  input: { businessKey: string; objet: string },
): Promise<StartProcessResponse> {
  return request<StartProcessResponse>(
    session,
    withParams('/debug/flowable/start', {
      processKey: PROCESS_KEY,
      businessKey: input.businessKey,
      roleInitiateur: session.agent.role,
      objet: input.objet,
      acteur: session.agent.nom,
    }),
    { method: 'POST' },
  )
}

export async function listCongesTasks(session: AgentSession): Promise<CongesTask[]> {
  const tasks = await request<CongesTask[]>(
    session,
    `/debug/flowable/tasks?group=${encodeURIComponent(session.agent.candidateGroup)}`,
  )
  return tasks.filter((task) => !task.processKey || task.processKey === PROCESS_KEY)
}

export async function completeCongesTask(
  session: AgentSession,
  taskId: string,
  decision: CongesDecision,
  motifRejet?: string,
): Promise<CompleteTaskResponse> {
  const result = await request<CompleteTaskResponse>(
    session,
    withParams(`/debug/flowable/tasks/${encodeURIComponent(taskId)}/complete`, {
      decision,
      motifRejet: decision === 'REJETE' ? motifRejet : undefined,
      acteur: session.agent.nom,
    }),
    { method: 'POST' },
  )

  if (hasErrorMessage(result)) {
    throw {
      kind: 'HTTP',
      status: 409,
      message: 'Cette étape a déjà été traitée ou n’est plus disponible. Actualisez la liste.',
    } satisfies ApiError
  }
  return result
}

export async function getCongesDossier(session: AgentSession, businessKey: string): Promise<CongesDossier> {
  const data = await request<unknown>(session, `/debug/flowable/dossiers/${encodeURIComponent(businessKey)}`)
  if (hasErrorMessage(data)) {
    throw {
      kind: 'HTTP',
      status: 404,
      message: 'Demande de congé introuvable. Vérifiez la référence saisie.',
    } satisfies ApiError
  }
  if (isRecord(data) && isRecord(data.dossier)) {
    return data.dossier as CongesDossier
  }
  return data as CongesDossier
}

export function describeApiError(error: unknown): ApiError {
  if (isRecord(error) && typeof error.message === 'string') {
    return {
      kind: typeof error.kind === 'string' ? (error.kind as ApiError['kind']) : 'UNKNOWN',
      status: typeof error.status === 'number' ? error.status : undefined,
      message: error.message,
    }
  }
  return { kind: 'UNKNOWN', message: 'Une erreur inattendue est survenue. Veuillez réessayer.' }
}
