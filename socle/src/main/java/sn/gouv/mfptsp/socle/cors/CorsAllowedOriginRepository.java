package sn.gouv.mfptsp.socle.cors;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CorsAllowedOriginRepository extends JpaRepository<CorsAllowedOrigin, Long> {

    Optional<CorsAllowedOrigin> findByOrigin(String origin);

    Optional<CorsAllowedOrigin> findByOriginAndEnabledTrue(String origin);

    List<CorsAllowedOrigin> findAllByOrderByOriginAsc();
}
