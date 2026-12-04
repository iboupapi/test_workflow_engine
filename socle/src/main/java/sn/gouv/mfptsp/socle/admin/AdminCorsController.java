package sn.gouv.mfptsp.socle.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import sn.gouv.mfptsp.socle.cors.CorsAllowedOrigin;
import sn.gouv.mfptsp.socle.cors.CorsAllowedOriginRepository;
import sn.gouv.mfptsp.socle.security.AdminGuard;

/**
 * Administration des origines CORS autorisées. Permet d'ajouter ou de
 * désactiver à chaud le domaine d'une nouvelle application cliente sans
 * redémarrer le socle. Réservé au rôle {@code ADMIN_SOCLE}.
 */
@RestController
@RequestMapping("/api/admin/cors/origins")
public class AdminCorsController {

    private final CorsAllowedOriginRepository repository;
    private final AdminGuard adminGuard;

    public AdminCorsController(CorsAllowedOriginRepository repository, AdminGuard adminGuard) {
        this.repository = repository;
        this.adminGuard = adminGuard;
    }

    public record OriginRequest(
            @NotBlank
            @Pattern(regexp = "^https?://[^/\\s]+$",
                    message = "Origine invalide : format attendu http(s)://hote[:port]")
            String origin) {}

    @GetMapping
    public List<CorsAllowedOrigin> list() {
        adminGuard.requireAdmin();
        return repository.findAllByOrderByOriginAsc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CorsAllowedOrigin add(@Valid @RequestBody OriginRequest request) {
        adminGuard.requireAdmin();
        String origin = request.origin().trim();
        CorsAllowedOrigin entity = repository.findByOrigin(origin)
                .orElseGet(() -> new CorsAllowedOrigin(origin));
        entity.setEnabled(true);
        return repository.save(entity);
    }

    @DeleteMapping("/{id}")
    public CorsAllowedOrigin disable(@PathVariable Long id) {
        adminGuard.requireAdmin();
        CorsAllowedOrigin entity = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Origine introuvable : " + id));
        entity.setEnabled(false);
        return repository.save(entity);
    }
}
