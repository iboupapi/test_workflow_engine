package sn.gouv.mfptsp.socle.api;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import sn.gouv.mfptsp.socle.security.ClientContext;
import sn.gouv.mfptsp.socle.security.ClientContextHolder;
import sn.gouv.mfptsp.socle.workflow.WorkflowFacade;
import sn.gouv.mfptsp.socle.workflow.WorkflowFacade.ActiveTask;
import sn.gouv.mfptsp.socle.workflow.WorkflowFacade.CompletedTaskResult;
import sn.gouv.mfptsp.socle.workflow.WorkflowFacade.DossierDetails;
import sn.gouv.mfptsp.socle.workflow.WorkflowFacade.StartedProcess;

@RestController
@RequestMapping("/debug/flowable")
public class FlowableSmokeController {

    private final WorkflowFacade workflowFacade;

    public FlowableSmokeController(WorkflowFacade workflowFacade) {
        this.workflowFacade = workflowFacade;
    }

    @GetMapping("/processes")
    public List<String> processes() {
        return workflowFacade.listLatestProcessKeys();
    }

    @PostMapping("/start")
    public Map<String, Object> start(
            @RequestParam String processKey,
            @RequestParam(defaultValue = "DOSSIER-001") String businessKey,
            @RequestParam(defaultValue = "AGENT_BUREAU") String roleInitiateur,
            @RequestParam(defaultValue = "Demande d'avancement d'échelon") String objet,
            @RequestParam(required = false) String acteur) {

        if (!workflowFacade.hasProcessDefinition(processKey)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "processKey inconnu : " + processKey);
        }

        ClientContext ctx = ClientContextHolder.current();
        String clientApp = requiredClientApp(ctx);
        String acteurResolu = ctx.displayName() != null ? ctx.displayName() : acteur;

        Map<String, Object> vars = new HashMap<>();
        vars.put("incidenceFinanciere", true);
        vars.put("montant", 1500000);
        vars.put("roleInitiateur", roleInitiateur);
        vars.put("objet", objet);
        vars.put("initiateur", acteurResolu);
        vars.put("clientApp", clientApp);
        putAuditVars(vars, ctx, acteurResolu);

        StartedProcess started = workflowFacade.startProcess(processKey, businessKey, vars, clientApp);

        return Map.of(
                "instanceId", started.instanceId(),
                "businessKey", started.businessKey(),
                "tasks", started.activeTasks()
        );
    }

    @GetMapping("/tasks")
    public List<ActiveTask> tasksByGroup(
            @RequestParam(required = false) String group,
            @RequestParam(required = false) String processKey) {
        ClientContext ctx = ClientContextHolder.current();
        String clientApp = requiredClientApp(ctx);
        String effectiveGroup = ctx.hasCandidateGroup() ? ctx.candidateGroup() : group;
        if (effectiveGroup == null || effectiveGroup.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Paramètre 'group' requis (ou en-tête X-Agent-Group / jeton)");
        }
        return workflowFacade.findTasksByCandidateGroup(effectiveGroup, processKey, clientApp);
    }

    @GetMapping("/dossiers/{businessKey}")
    public Map<String, Object> dossier(@PathVariable String businessKey) {
        ClientContext ctx = ClientContextHolder.current();
        String clientApp = requiredClientApp(ctx);
        try {
            DossierDetails details = workflowFacade.getDossierByBusinessKey(businessKey);
            Object owner = details.variables().get("clientApp");
            if (owner == null || !clientApp.equals(String.valueOf(owner))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Accès refusé : dossier rattaché à une autre application cliente");
            }
            return Map.of("dossier", details);
        } catch (IllegalArgumentException ex) {
            return Map.of("error", ex.getMessage());
        }
    }

    @PostMapping("/tasks/{taskId}/complete")
    public Map<String, Object> complete(
            @PathVariable String taskId,
            @RequestParam(defaultValue = "APPROUVE") String decision,
            @RequestParam(required = false) String motifRejet,
            @RequestParam(required = false) String acteur) {

        ClientContext ctx = ClientContextHolder.current();
        String clientApp = requiredClientApp(ctx);
        if (ctx.hasCandidateGroup()
                && !workflowFacade.isTaskCandidateForGroup(taskId, ctx.candidateGroup())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Le groupe candidat de l'appelant ne correspond pas à la tâche " + taskId);
        }
        if (!workflowFacade.isTaskOwnedByClientApp(taskId, clientApp)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Accès refusé : dossier rattaché à une autre application cliente");
        }

        String acteurResolu = ctx.displayName() != null ? ctx.displayName() : acteur;

        try {
            Map<String, Object> vars = new HashMap<>();
            vars.put("derniereDecision", decision);
            if (motifRejet != null && !motifRejet.isBlank()) {
                vars.put("motifRejet", motifRejet);
            } else if ("APPROUVE".equals(decision)) {
                vars.put("motifRejet", "");
            }
            putAuditVars(vars, ctx, acteurResolu);

            CompletedTaskResult result = workflowFacade.completeTask(taskId, acteurResolu, vars);

            return Map.of(
                    "completedTaskId", result.completedTaskId(),
                    "instanceId", result.processInstanceId(),
                    "ended", result.ended(),
                    "nextTasks", result.nextTasks()
            );
        } catch (IllegalArgumentException ex) {
            return Map.of("error", ex.getMessage(), "taskId", taskId);
        }
    }

    /**
     * Identifiant d'application cliente normalisé (trim + minuscules) exigé
     * sur les routes métier. Absent ou vide → 400.
     */
    private static String requiredClientApp(ClientContext ctx) {
        String app = ctx.clientApp();
        if (app == null || app.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "En-tête X-Client-App (ou claim clientApp du jeton) requis");
        }
        return app.trim().toLowerCase(Locale.ROOT);
    }

    /** Variables d'audit enregistrées dans l'instance Flowable à chaque étape. */
    private static void putAuditVars(Map<String, Object> vars, ClientContext ctx, String acteur) {
        vars.put("acteur", acteur != null ? acteur : "");
        vars.put("agentId", ctx.agentId() != null ? ctx.agentId() : "");
        String app = ctx.clientApp();
        vars.put("clientApp", app != null && !app.isBlank()
                ? app.trim().toLowerCase(Locale.ROOT) : "");
        vars.put("horodatage", Instant.now().toString());
    }
}
