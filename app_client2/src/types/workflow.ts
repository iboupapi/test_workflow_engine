export type AgentRoleKey = 'AGENT_BUREAU' | 'CHEF_BUREAU' | 'CHEF_DIVISION'

export interface AgentProfile {
  key: AgentRoleKey
  agentId: string
  nom: string
  label: string
  role: AgentRoleKey
  candidateGroup: string
  canInitiate: boolean
  canReject: boolean
  description: string
}

export interface AgentSession {
  agent: AgentProfile
  issuedAt: number
}

export interface CongesTask {
  taskId?: string
  id?: string
  processInstanceId?: string
  processKey?: string
  businessKey?: string
  taskDefinitionKey?: string
  name?: string
  createTime?: string
  objet?: string | null
  derniereDecision?: string | null
  motifRejet?: string | null
  [key: string]: unknown
}

export interface CongesHistoryEntry {
  taskId?: string
  taskDefinitionKey?: string
  name?: string
  assignee?: string | null
  startTime?: string | number | Date
  endTime?: string | number | Date
  decision?: string | null
  motifRejet?: string | null
  [key: string]: unknown
}

export interface CongesDossier {
  businessKey: string
  instanceId?: string
  processKey?: string
  ended?: boolean
  startTime?: string | number | Date
  endTime?: string | number | Date
  variables?: Record<string, unknown>
  activeTasks?: CongesTask[]
  history?: CongesHistoryEntry[]
  [key: string]: unknown
}

export interface StartProcessResponse {
  instanceId?: string
  businessKey?: string
  tasks?: CongesTask[]
  [key: string]: unknown
}

export interface CompleteTaskResponse {
  completedTaskId?: string
  instanceId?: string
  ended?: boolean
  nextTasks?: CongesTask[]
  error?: string
  taskId?: string
  [key: string]: unknown
}

export type CongesDecision = 'APPROUVE' | 'REJETE'

export type ApiErrorKind = 'NETWORK' | 'CORS' | 'HTTP' | 'UNKNOWN'

export interface ApiError {
  kind: ApiErrorKind
  status?: number
  message: string
}
