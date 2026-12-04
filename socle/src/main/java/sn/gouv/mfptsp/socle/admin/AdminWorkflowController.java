package sn.gouv.mfptsp.socle.admin;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.flowable.engine.RepositoryService;
import org.flowable.engine.repository.Deployment;
import org.flowable.engine.repository.ProcessDefinition;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import sn.gouv.mfptsp.socle.security.AdminGuard;

/**
 * Déploiement à chaud des circuits BPMN en base PostgreSQL via Flowable.
 * Réservé au rôle {@code ADMIN_SOCLE}.
 */
@RestController
@RequestMapping("/api/admin/workflows")
public class AdminWorkflowController {

    private static final long MAX_FILE_SIZE = 5L * 1024 * 1024; // 5 Mo

    private final RepositoryService repositoryService;
    private final AdminGuard adminGuard;

    public AdminWorkflowController(RepositoryService repositoryService, AdminGuard adminGuard) {
        this.repositoryService = repositoryService;
        this.adminGuard = adminGuard;
    }

    @PostMapping(value = "/deployments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> deploy(@RequestParam("file") MultipartFile file) {
        adminGuard.requireAdmin();

        String filename = file.getOriginalFilename();
        if (file.isEmpty() || filename == null
                || !(filename.endsWith(".bpmn20.xml") || filename.endsWith(".bpmn") || filename.endsWith(".xml"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Fichier BPMN requis (.bpmn20.xml / .bpmn / .xml)");
        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Fichier trop volumineux (max 5 Mo)");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Lecture du fichier impossible : " + ex.getMessage());
        }

        Deployment deployment;
        try {
            deployment = repositoryService.createDeployment()
                    .name(filename)
                    .addBytes(filename, bytes)
                    .deploy();
        } catch (Exception ex) {
            // Flowable lève XMLException / FlowableException selon le stade
            // de l'échec de parsing : toute erreur de déploiement est
            // imputable au fichier fourni.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "BPMN invalide : " + ex.getMessage());
        }

        List<ProcessDefinition> definitions = repositoryService.createProcessDefinitionQuery()
                .deploymentId(deployment.getId())
                .list();

        return Map.of(
                "deploymentId", deployment.getId(),
                "name", deployment.getName(),
                "processKeys", definitions.stream().map(ProcessDefinition::getKey).distinct().toList()
        );
    }
}
