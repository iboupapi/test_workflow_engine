package sn.gouv.mfptsp.socle.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Résout l'identité appelante de chaque requête et la publie dans
 * {@link ClientContextHolder}.
 *
 * - Routes publiques : {@code OPTIONS} (preflight CORS) et {@code /actuator/**}.
 * - {@code Authorization: Bearer <jeton>} présent et valide → contexte authentifié.
 * - Jeton présent mais invalide → 401.
 * - Sans jeton → repli sur les en-têtes {@code X-Agent-Id}, {@code X-Agent-Nom},
 *   {@code X-Agent-Role}, {@code X-Agent-Group} et {@code X-Client-App}
 *   (compatibilité avec les applications clientes existantes).
 */
@Component
public class ClientContextFilter extends OncePerRequestFilter {

    private static final String HEADER_AGENT_ID = "X-Agent-Id";
    private static final String HEADER_AGENT_NOM = "X-Agent-Nom";
    private static final String HEADER_AGENT_ROLE = "X-Agent-Role";
    private static final String HEADER_AGENT_GROUP = "X-Agent-Group";
    private static final String HEADER_CLIENT_APP = "X-Client-App";
    private static final String BEARER_PREFIX = "Bearer ";

    private final ClientTokenService tokenService;

    public ClientContextFilter(ClientTokenService tokenService) {
        this.tokenService = tokenService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())
                || request.getRequestURI().startsWith("/actuator/")) {
            filterChain.doFilter(request, response);
            return;
        }

        Optional<ClientContext> resolved = resolve(request);
        if (resolved.isEmpty()) {
            response.sendError(HttpServletResponse.SC_UNAUTHORIZED,
                    "Jeton Bearer absent ou invalide");
            return;
        }

        ClientContextHolder.set(resolved.get());
        try {
            filterChain.doFilter(request, response);
        } finally {
            ClientContextHolder.clear();
        }
    }

    private Optional<ClientContext> resolve(HttpServletRequest request) {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization != null && authorization.startsWith(BEARER_PREFIX)) {
            return tokenService.validate(authorization.substring(BEARER_PREFIX.length()));
        }
        if (authorization != null && !authorization.isBlank()) {
            // En-tête Authorization présent mais mal formé
            return Optional.empty();
        }
        return Optional.of(new ClientContext(
                header(request, HEADER_AGENT_ID),
                header(request, HEADER_AGENT_NOM),
                header(request, HEADER_AGENT_ROLE),
                header(request, HEADER_AGENT_GROUP),
                header(request, HEADER_CLIENT_APP),
                false));
    }

    private static String header(HttpServletRequest request, String name) {
        String value = request.getHeader(name);
        return value != null && !value.isBlank() ? value.trim() : null;
    }
}
