package sn.gouv.mfptsp.socle.workflow;

import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.flowable.engine.HistoryService;
import org.flowable.engine.RepositoryService;
import org.flowable.engine.RuntimeService;
import org.flowable.engine.TaskService;
import org.flowable.engine.history.HistoricProcessInstance;
import org.flowable.engine.repository.ProcessDefinition;
import org.flowable.engine.runtime.ProcessInstance;
import org.flowable.identitylink.api.IdentityLink;
import org.flowable.task.api.Task;
import org.flowable.task.api.history.HistoricTaskInstance;
import org.flowable.variable.api.history.HistoricVariableInstance;
import org.springframework.stereotype.Component;

@Component
public class WorkflowFacade {

    private final RepositoryService repositoryService;
    private final RuntimeService runtimeService;
    private final TaskService taskService;
    private final HistoryService historyService;

    public WorkflowFacade(
            RepositoryService repositoryService,
            RuntimeService runtimeService,
            TaskService taskService,
            HistoryService historyService) {
        this.repositoryService = repositoryService;
        this.runtimeService = runtimeService;
        this.taskService = taskService;
        this.historyService = historyService;
    }

    public List<String> listLatestProcessKeys() {
        return repositoryService.createProcessDefinitionQuery()
                .latestVersion()
                .list()
                .stream()
                .map(ProcessDefinition::getKey)
                .distinct()
                .toList();
    }

    public StartedProcess startProcess(String processKey, String businessKey,
                                       Map<String, Object> variables, String clientApp) {
        Map<String, Object> safeVariables = variables != null ? new HashMap<>(variables) : new HashMap<>();
        if (clientApp != null && !clientApp.isBlank()) {
            safeVariables.put("clientApp", clientApp);
        }
        ProcessInstance instance = runtimeService.startProcessInstanceByKey(processKey, businessKey, safeVariables);
        return new StartedProcess(
                instance.getId(),
                instance.getBusinessKey(),
                getActiveTasksForInstance(instance.getId())
        );
    }

    public boolean hasProcessDefinition(String processKey) {
        return processKey != null
                && repositoryService.createProcessDefinitionQuery()
                        .processDefinitionKey(processKey)
                        .latestVersion()
                        .count() > 0;
    }

    /**
     * Tâches candidates pour {@code candidateGroup} restreintes aux dossiers
     * initiés par l'application cliente {@code clientApp} (variable de
     * processus {@code clientApp}). Une tâche sans application d'origine
     * connue n'est jamais retournée.
     */
    public List<ActiveTask> findTasksByCandidateGroup(String candidateGroup, String processKey,
                                                      String clientApp) {
        var query = taskService.createTaskQuery()
                .taskCandidateGroup(candidateGroup)
                .orderByTaskCreateTime()
                .desc();
        if (processKey != null && !processKey.isBlank()) {
            query.processDefinitionKey(processKey);
        }
        List<Task> tasks = query.list();
        Map<String, String> appByInstance = new HashMap<>();
        return tasks.stream()
                .filter(t -> Objects.equals(clientApp,
                        appByInstance.computeIfAbsent(t.getProcessInstanceId(),
                                this::resolveInstanceClientApp)))
                .map(this::toActiveTask)
                .toList();
    }

    /**
     * Vrai si la tâche appartient à une instance initiée par
     * {@code clientApp}. À utiliser avant la complétion pour interdire le
     * traitement croisé entre applications clientes.
     */
    public boolean isTaskOwnedByClientApp(String taskId, String clientApp) {
        if (clientApp == null || clientApp.isBlank()) {
            return false;
        }
        Task task = taskService.createTaskQuery().taskId(taskId).singleResult();
        if (task == null) {
            return false;
        }
        return clientApp.equals(resolveInstanceClientApp(task.getProcessInstanceId()));
    }

    private String resolveInstanceClientApp(String instanceId) {
        Object value = runtimeService.getVariable(instanceId, "clientApp");
        return value != null ? String.valueOf(value) : null;
    }

    /**
     * Vrai si la tâche existe et que {@code candidateGroup} figure parmi ses
     * groupes candidats. Les tâches sans groupe candidat (ex. déjà assignées)
     * ne sont pas filtrées ici.
     */
    public boolean isTaskCandidateForGroup(String taskId, String candidateGroup) {
        if (candidateGroup == null || candidateGroup.isBlank()) {
            return false;
        }
        Task task = taskService.createTaskQuery().taskId(taskId).singleResult();
        if (task == null) {
            return false;
        }
        List<IdentityLink> links = taskService.getIdentityLinksForTask(taskId);
        boolean hasCandidateGroups = links.stream()
                .anyMatch(l -> "candidate".equals(l.getType()) && l.getGroupId() != null);
        if (!hasCandidateGroups) {
            return true;
        }
        return links.stream()
                .anyMatch(l -> "candidate".equals(l.getType()) && candidateGroup.equals(l.getGroupId()));
    }

    public CompletedTaskResult completeTask(String taskId, String acteur, Map<String, Object> variables) {
        Task task = taskService.createTaskQuery().taskId(taskId).singleResult();
        if (task == null) {
            throw new IllegalArgumentException("Tâche introuvable ou déjà complétée : " + taskId);
        }

        if (acteur != null && !acteur.isBlank() && task.getAssignee() == null) {
            taskService.claim(taskId, acteur);
        }

        String instanceId = task.getProcessInstanceId();
        Map<String, Object> safeVariables = variables != null ? new HashMap<>(variables) : new HashMap<>();

        // On stocke aussi en variable locale de tâche pour garder la trace exacte de chaque étape
        taskService.setVariablesLocal(taskId, safeVariables);
        taskService.complete(taskId, safeVariables);

        HistoricProcessInstance historic = historyService.createHistoricProcessInstanceQuery()
                .processInstanceId(instanceId)
                .singleResult();

        boolean ended = historic != null && historic.getEndTime() != null;
        List<ActiveTask> nextTasks = ended ? List.of() : getActiveTasksForInstance(instanceId);

        return new CompletedTaskResult(taskId, instanceId, ended, nextTasks);
    }

    public DossierDetails getDossierByBusinessKey(String businessKey) {
        HistoricProcessInstance historic = historyService.createHistoricProcessInstanceQuery()
                .processInstanceBusinessKey(businessKey)
                .orderByProcessInstanceStartTime()
                .desc()
                .list()
                .stream()
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Aucun dossier trouvé pour : " + businessKey));

        String instanceId = historic.getId();
        boolean ended = historic.getEndTime() != null;
        List<ActiveTask> activeTasks = ended ? List.of() : getActiveTasksForInstance(instanceId);

        Map<String, Object> processVariables = new HashMap<>();
        for (HistoricVariableInstance var : historyService.createHistoricVariableInstanceQuery()
                .processInstanceId(instanceId)
                .list()) {
            if (var.getTaskId() == null) {
                processVariables.put(var.getVariableName(), var.getValue());
            }
        }

        List<HistoricStep> history = historyService.createHistoricTaskInstanceQuery()
                .processInstanceId(instanceId)
                .orderByHistoricTaskInstanceStartTime()
                .asc()
                .list()
                .stream()
                .map(h -> toHistoricStep(h))
                .toList();

        return new DossierDetails(
                historic.getBusinessKey(),
                instanceId,
                historic.getProcessDefinitionKey(),
                ended,
                historic.getStartTime(),
                historic.getEndTime(),
                processVariables,
                activeTasks,
                history
        );
    }

    private List<ActiveTask> getActiveTasksForInstance(String instanceId) {
        return taskService.createTaskQuery()
                .processInstanceId(instanceId)
                .list()
                .stream()
                .map(this::toActiveTask)
                .toList();
    }

    private ActiveTask toActiveTask(Task task) {
        ProcessInstance instance = runtimeService.createProcessInstanceQuery()
                .processInstanceId(task.getProcessInstanceId())
                .singleResult();
        String businessKey = instance != null ? instance.getBusinessKey() : null;

        Map<String, Object> vars = runtimeService.getVariables(task.getProcessInstanceId());
        String objet = vars.get("objet") != null ? String.valueOf(vars.get("objet")) : "";
        String derniereDecision = vars.get("derniereDecision") != null ? String.valueOf(vars.get("derniereDecision")) : "";
        String motifRejet = vars.get("motifRejet") != null ? String.valueOf(vars.get("motifRejet")) : "";
        String clientApp = vars.get("clientApp") != null ? String.valueOf(vars.get("clientApp")) : null;

        ProcessDefinition definition = repositoryService
                .getProcessDefinition(task.getProcessDefinitionId());
        String processKey = definition != null ? definition.getKey() : null;

        return new ActiveTask(
                task.getId(),
                task.getProcessInstanceId(),
                businessKey,
                processKey,
                task.getTaskDefinitionKey(),
                task.getName(),
                task.getCreateTime(),
                objet,
                derniereDecision,
                motifRejet,
                clientApp
        );
    }

    private HistoricStep toHistoricStep(HistoricTaskInstance h) {
        Map<String, Object> localVars = new HashMap<>();
        for (HistoricVariableInstance v : historyService.createHistoricVariableInstanceQuery()
                .taskId(h.getId())
                .list()) {
            localVars.put(v.getVariableName(), v.getValue());
        }

        return new HistoricStep(
                h.getId(),
                h.getTaskDefinitionKey(),
                h.getName(),
                h.getAssignee(),
                h.getStartTime(),
                h.getEndTime(),
                localVars.get("derniereDecision") != null ? String.valueOf(localVars.get("derniereDecision")) : null,
                localVars.get("motifRejet") != null ? String.valueOf(localVars.get("motifRejet")) : null
        );
    }

    public record StartedProcess(String instanceId, String businessKey, List<ActiveTask> activeTasks) {}

    public record ActiveTask(
            String taskId,
            String processInstanceId,
            String businessKey,
            String processKey,
            String taskDefinitionKey,
            String name,
            Date createTime,
            String objet,
            String derniereDecision,
            String motifRejet,
            String clientApp) {}

    public record CompletedTaskResult(
            String completedTaskId,
            String processInstanceId,
            boolean ended,
            List<ActiveTask> nextTasks) {}

    public record HistoricStep(
            String taskId,
            String taskDefinitionKey,
            String name,
            String assignee,
            Date startTime,
            Date endTime,
            String decision,
            String motifRejet) {}

    public record DossierDetails(
            String businessKey,
            String instanceId,
            String processKey,
            boolean ended,
            Date startTime,
            Date endTime,
            Map<String, Object> variables,
            List<ActiveTask> activeTasks,
            List<HistoricStep> history) {}
}