package sn.gouv.mfptsp.socle.security;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Garde d'accès pour les endpoints d'administration du socle. */
@Component
public class AdminGuard {

    public static final String REQUIRED_ROLE = "ADMIN_SOCLE";

    public ClientContext requireAdmin() {
        ClientContext ctx = ClientContextHolder.current();
        if (!ctx.isAdmin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Rôle " + REQUIRED_ROLE + " requis");
        }
        return ctx;
    }
}
