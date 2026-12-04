export type RoleKey =
  | 'AGENT_BUREAU'
  | 'CHEF_BUREAU'
  | 'CHEF_DIVISION'
  | 'DIVISION_SVISA'
  | 'DGFP'
  | 'SG'
  | 'SGG'
  | 'NUMEROTEUR'

export interface AgentRole {
  key: RoleKey
  label: string
  matricule: string
  nom: string
  /** Groupe candidat Flowable interrogé via /debug/flowable/tasks?group= */
  candidateGroup: string
  /** Rôle envoyé au socle comme roleInitiateur */
  roleInitiateur: string
  /** Peut démarrer un dossier (POST /debug/flowable/start) */
  canInitiate: boolean
  /** Peut rejeter une tâche avec motif */
  canReject: boolean
  description: string
}

export interface AgentSession {
  role: AgentRole
  token: string
  issuedAt: number
}

export interface WorkflowTask {
  /** Le socle expose `taskId` (record ActiveTask du WorkflowFacade). */
  id?: string
  taskId?: string
  name?: string
  taskDefinitionKey?: string
  businessKey?: string
  processInstanceId?: string
  processDefinitionKey?: string
  candidateGroup?: string
  assignee?: string | null
  createTime?: string
  createdAt?: string
  objet?: string | null
  derniereDecision?: string | null
  /** Champs métier renvoyés par le socle (objet, étape, motifRejet...) */
  variables?: Record<string, unknown>
  [key: string]: unknown
}

export interface DossierHistoryEntry {
  taskId?: string
  activityId?: string
  taskDefinitionKey?: string
  activityName?: string
  name?: string
  assignee?: string | null
  userId?: string | null
  startTime?: string
  endTime?: string
  deleteReason?: string | null
  /** Décision / statut renvoyé par le socle */
  decision?: string | null
  statut?: string | null
  motifRejet?: string | null
  [key: string]: unknown
}

export interface WorkflowDossier {
  businessKey: string
  instanceId?: string
  processInstanceId?: string
  processDefinitionKey?: string
  processKey?: string
  /** Vrai si le circuit est terminé (record DossierDetails du socle). */
  ended?: boolean
  status?: string
  startTime?: string
  endTime?: string
  currentActivity?: string | null
  currentTaskId?: string | null
  activeTasks?: WorkflowTask[]
  objet?: string | null
  /** Vrai si le dernier passage a été un rejet (retour au rôle connecté) */
  rejetRetour?: boolean
  motifRejet?: string | null
  history?: DossierHistoryEntry[]
  variables?: Record<string, unknown>
  [key: string]: unknown
}

export interface StartProcessResponse {
  processInstanceId?: string
  businessKey?: string
  status?: string
  [key: string]: unknown
}

export interface CompleteTaskPayload {
  decision: 'APPROUVE' | 'REJETE'
  motifRejet?: string
  acteur: string
}

export type ApiErrorKind = 'NETWORK' | 'CORS' | 'HTTP' | 'UNKNOWN'

export interface ApiError {
  kind: ApiErrorKind
  status?: number
  message: string
}
