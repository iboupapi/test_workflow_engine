import type { AgentRole, RoleKey } from '../types/workflow'

export const ROLES: Record<RoleKey, AgentRole> = {
  AGENT_BUREAU: {
    key: 'AGENT_BUREAU',
    label: 'Agent de Bureau',
    matricule: 'MAT-1024',
    nom: 'Moussa Diop',
    candidateGroup: 'AGENT_BUREAU:BUREAU:INITIATION',
    roleInitiateur: 'AGENT_BUREAU',
    canInitiate: true,
    canReject: false,
    description: 'Initie les dossiers d’avancement d’échelon.',
  },
  CHEF_BUREAU: {
    key: 'CHEF_BUREAU',
    label: 'Chef de Bureau',
    matricule: 'MAT-2011',
    nom: 'Fatou Ndiaye',
    candidateGroup: 'CHEF_BUREAU:BUREAU:VALIDATION',
    roleInitiateur: 'CHEF_BUREAU',
    canInitiate: true,
    canReject: true,
    description: 'Valide ou rejette les initiations du bureau.',
  },
  CHEF_DIVISION: {
    key: 'CHEF_DIVISION',
    label: 'Chef de Division',
    matricule: 'MAT-3015',
    nom: 'Amadou Fall',
    candidateGroup: 'CHEF_DIVISION:DIVISION:VALIDATION',
    roleInitiateur: 'CHEF_DIVISION',
    canInitiate: true,
    canReject: true,
    description: 'Valide ou rejette les dossiers au niveau division.',
  },
  DIVISION_SVISA: {
    key: 'DIVISION_SVISA',
    label: 'Division / S-Visa',
    matricule: 'MAT-4102',
    nom: 'Awa Sow',
    candidateGroup: 'DIVISION_SVISA:VISA:CONTROLE',
    roleInitiateur: 'DIVISION_SVISA',
    canInitiate: false,
    canReject: true,
    description: 'Vise et contrôle ; rejet avec renvoi au Chef de Division.',
  },
  DGFP: {
    key: 'DGFP',
    label: 'DGFP',
    matricule: 'MAT-5008',
    nom: 'Ibrahima Sarr',
    candidateGroup: 'DGFP:CARRIERE:VALIDATION',
    roleInitiateur: 'DGFP',
    canInitiate: false,
    canReject: true,
    description: 'Validation au niveau Direction Générale de la FP.',
  },
  SG: {
    key: 'SG',
    label: 'Secrétaire Général',
    matricule: 'MAT-6001',
    nom: 'Cheikh Ba',
    candidateGroup: 'SG:CABINET:SUPERVISION',
    roleInitiateur: 'SG',
    canInitiate: false,
    canReject: true,
    description: 'Supervision finale du cabinet.',
  },
  SGG: {
    key: 'SGG',
    label: 'Secrétaire Général du Gouvernement',
    matricule: 'MAT-7003',
    nom: 'Mariama Gueye',
    candidateGroup: 'SGG:JURIDIQUE:VALIDATION',
    roleInitiateur: 'SGG',
    canInitiate: false,
    canReject: true,
    description: 'Validation juridique.',
  },
  NUMEROTEUR: {
    key: 'NUMEROTEUR',
    label: 'Numéroteur',
    matricule: 'MAT-8007',
    nom: 'Ousmane Kane',
    candidateGroup: 'NUMEROTEUR:FINALISATION:ACTE',
    roleInitiateur: 'NUMEROTEUR',
    canInitiate: false,
    canReject: false,
    description: 'Attribue le numéro officiel et clôture le dossier.',
  },
}

export const ROLE_LIST: AgentRole[] = Object.values(ROLES)

export function makeFakeJwt(payload: Record<string, unknown>): string {
  const b64 = (obj: unknown) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const header = b64({ alg: 'HS256', typ: 'JWT' })
  const body = b64({
    sub: 'simulation-client-girafe',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...payload,
  })
  const signature = b64({ sig: `sim-${Math.random().toString(36).slice(2)}` })
  return `${header}.${body}.${signature}`
}
