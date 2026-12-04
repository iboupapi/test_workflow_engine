package sn.gouv.mfptsp.socle.security;

import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Jetons clients au format {@code v1.<payload-base64url>.<signature-base64url>}.
 * Le payload est une suite {@code cle=valeur} URL-encodée ; la signature est un
 * HMAC-SHA256 du payload, calculée avec le secret partagé du socle
 * ({@code socle.security.token-secret}). En production, ce service peut être
 * remplacé par la validation d'un JWT de l'IdP sans changer le contrat
 * {@link ClientContext}.
 */
@Service
public class ClientTokenService {

    private static final String VERSION = "v1";
    private static final String SEPARATOR = "&";
    private static final Base64.Encoder B64E = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64D = Base64.getUrlDecoder();

    private final byte[] secret;
    private final long ttlSeconds;

    public ClientTokenService(
            @Value("${socle.security.token-secret:dev-secret-change-me}") String secret,
            @Value("${socle.security.token-ttl-seconds:3600}") long ttlSeconds) {
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.ttlSeconds = ttlSeconds;
    }

    public String issue(String agentId, String agentNom, String agentRole,
                        String candidateGroup, String clientApp) {
        Map<String, String> claims = new LinkedHashMap<>();
        claims.put("agentId", agentId);
        claims.put("nom", agentNom);
        claims.put("role", agentRole);
        claims.put("group", candidateGroup);
        claims.put("clientApp", clientApp);
        claims.put("iat", String.valueOf(Instant.now().getEpochSecond()));
        claims.put("exp", String.valueOf(Instant.now().plusSeconds(ttlSeconds).getEpochSecond()));

        String payload = B64E.encodeToString(encode(claims).getBytes(StandardCharsets.UTF_8));
        String signature = B64E.encodeToString(hmac(payload));
        return VERSION + "." + payload + "." + signature;
    }

    public Optional<ClientContext> validate(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.trim().split("\\.");
        if (parts.length != 3 || !VERSION.equals(parts[0])) {
            return Optional.empty();
        }
        String expected = B64E.encodeToString(hmac(parts[1]));
        if (!MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                parts[2].getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }
        try {
            Map<String, String> claims = decode(
                    new String(B64D.decode(parts[1]), StandardCharsets.UTF_8));
            long exp = Long.parseLong(claims.getOrDefault("exp", "0"));
            if (exp > 0 && Instant.now().getEpochSecond() > exp) {
                return Optional.empty();
            }
            return Optional.of(new ClientContext(
                    claims.get("agentId"),
                    claims.get("nom"),
                    claims.get("role"),
                    claims.get("group"),
                    claims.get("clientApp"),
                    true));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    private static String encode(Map<String, String> claims) {
        StringBuilder sb = new StringBuilder();
        claims.forEach((key, value) -> {
            if (value == null) {
                return;
            }
            if (sb.length() > 0) {
                sb.append(SEPARATOR);
            }
            sb.append(URLEncoder.encode(key, StandardCharsets.UTF_8))
              .append('=')
              .append(URLEncoder.encode(value, StandardCharsets.UTF_8));
        });
        return sb.toString();
    }

    private static Map<String, String> decode(String payload) {
        Map<String, String> claims = new LinkedHashMap<>();
        if (payload == null || payload.isEmpty()) {
            return claims;
        }
        for (String pair : payload.split(SEPARATOR)) {
            int idx = pair.indexOf('=');
            if (idx <= 0) {
                continue;
            }
            claims.put(
                    URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8),
                    URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8));
        }
        return claims;
    }

    private byte[] hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("HmacSHA256 indisponible", ex);
        }
    }
}
