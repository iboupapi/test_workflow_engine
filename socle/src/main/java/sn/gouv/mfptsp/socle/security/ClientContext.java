package sn.gouv.mfptsp.socle.security;

/**
 * Identité de l'appelant résolue pour la requête courante.
 * Peuplement : jeton Bearer validé (authenticated=true) ou en-têtes
 * X-Agent-* / X-Client-App (mode compatibilité, authenticated=false).
 */
public record ClientContext(
        String agentId,
        String agentNom,
        String agentRole,
        String candidateGroup,
        String clientApp,
        boolean authenticated) {

    public static final ClientContext ANONYMOUS =
            new ClientContext(null, null, null, null, null, false);

    public boolean isAdmin() {
        return agentRole != null && agentRole.equals("ADMIN_SOCLE");
    }

    /** Nom affichable de l'acteur : nom complet, sinon identifiant, sinon null. */
    public String displayName() {
        if (agentNom != null && !agentNom.isBlank()) {
            return agentNom;
        }
        return agentId;
    }

    public boolean hasCandidateGroup() {
        return candidateGroup != null && !candidateGroup.isBlank();
    }
}
