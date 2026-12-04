import type { AgentProfile, AgentRoleKey, AgentSession } from '../types/workflow'

export const AGENTS: AgentProfile[] = [
  {
    key: 'AGENT_BUREAU',
    agentId: 'RH-AGT-001',
    nom: 'Moussa Diop',
    label: 'Agent de Bureau',
    role: 'AGENT_BUREAU',
    candidateGroup: 'AGENT_BUREAU:BUREAU:INITIATION',
    canInitiate: true,
    canReject: false,
    description: 'Enregistre et transmet les demandes de congé.',
  },
  {
    key: 'CHEF_BUREAU',
    agentId: 'RH-AGT-002',
    nom: 'Fatou Ndiaye',
    label: 'Chef de Bureau',
    role: 'CHEF_BUREAU',
    candidateGroup: 'CHEF_BUREAU:BUREAU:VALIDATION',
    canInitiate: false,
    canReject: true,
    description: 'Donne son avis sur les demandes de congé du bureau.',
  },
  {
    key: 'CHEF_DIVISION',
    agentId: 'RH-AGT-003',
    nom: 'Amadou Fall',
    label: 'Chef de Division',
    role: 'CHEF_DIVISION',
    candidateGroup: 'CHEF_DIVISION:DIVISION:VALIDATION',
    canInitiate: false,
    canReject: true,
    description: 'Valide définitivement les demandes de congé.',
  },
]

export const DEFAULT_AGENT_KEY: AgentRoleKey = AGENTS[0].key

export function createAgentSession(agent: AgentProfile): AgentSession {
  return {
    agent,
    issuedAt: Date.now(),
  }
}
