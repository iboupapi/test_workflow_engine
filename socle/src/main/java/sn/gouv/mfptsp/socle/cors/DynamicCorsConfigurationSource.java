package sn.gouv.mfptsp.socle.cors;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

/**
 * Source CORS adossée à la table {@code cors_allowed_origins} : les origines
 * autorisées sont lues en base à chaque requête, ce qui permet d'ajouter ou
 * désactiver le domaine d'une application cliente à chaud, sans redémarrage.
 */
@Component
public class DynamicCorsConfigurationSource implements CorsConfigurationSource {

    private static final List<String> ALLOWED_METHODS =
            List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
    private static final List<String> ALLOWED_HEADERS = List.of(
            "Authorization", "Content-Type",
            "X-Agent-Id", "X-Agent-Nom", "X-Agent-Role", "X-Agent-Group",
            "X-Client-App");

    private final CorsAllowedOriginRepository repository;

    public DynamicCorsConfigurationSource(CorsAllowedOriginRepository repository) {
        this.repository = repository;
    }

    @Override
    public CorsConfiguration getCorsConfiguration(HttpServletRequest request) {
        String origin = request.getHeader(HttpHeaders.ORIGIN);
        if (origin == null || origin.isBlank()) {
            return null;
        }
        return repository.findByOriginAndEnabledTrue(origin.trim())
                .map(o -> build(origin.trim()))
                .orElse(null);
    }

    private static CorsConfiguration build(String origin) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(origin));
        config.setAllowedMethods(ALLOWED_METHODS);
        config.setAllowedHeaders(ALLOWED_HEADERS);
        config.setExposedHeaders(List.of("Authorization"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);
        return config;
    }
}
