package sn.gouv.mfptsp.socle;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import sn.gouv.mfptsp.socle.security.ClientContextFilter;

/**
 * Isolation multi-applications : un dossier initié par une application cliente
 * n'est visible ni complétable par une autre, même avec les mêmes groupes
 * candidats et le même processKey.
 */
@SpringBootTest
class ClientAppIsolationTest {

    private static final String GROUP = "BUREAU:B-RH-1:VALIDEUR";
    private static final String PROCESS_KEY = "demo-validation";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ClientContextFilter clientContextFilter;

    private MockMvc mockMvc;
    private final ObjectMapper mapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .addFilter(clientContextFilter)
                .build();
    }

    private String newBusinessKey() {
        return "BK-ISO-" + UUID.randomUUID();
    }

    private String startDossier(String clientApp, String businessKey) throws Exception {
        var request = post("/debug/flowable/start")
                .param("processKey", PROCESS_KEY)
                .param("businessKey", businessKey);
        if (clientApp != null) {
            request = request.header("X-Client-App", clientApp);
        }
        MvcResult result = mockMvc.perform(request
                        .header("X-Agent-Group", GROUP)
                        .header("X-Agent-Id", "agent-test")
                        .header("X-Agent-Nom", "Agent Test"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tasks = mapper.readTree(result.getResponse().getContentAsString()).get("tasks");
        assertNotNull(tasks);
        assertTrue(tasks.isArray() && !tasks.isEmpty());
        return tasks.get(0).get("taskId").asText();
    }

    private List<String> taskIdsFor(String clientApp) throws Exception {
        var request = get("/debug/flowable/tasks")
                .param("processKey", PROCESS_KEY);
        if (clientApp != null) {
            request = request.header("X-Client-App", clientApp);
        }
        MvcResult result = mockMvc.perform(request
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tasks = mapper.readTree(result.getResponse().getContentAsString());
        List<String> ids = new ArrayList<>();
        for (JsonNode task : tasks) {
            ids.add(task.get("taskId").asText());
        }
        return ids;
    }

    @Test
    void dossierVisibleUniquementDansLaBannetteDeSonApplication() throws Exception {
        String businessKey = newBusinessKey();
        String taskId = startDossier("app1", businessKey);

        assertTrue(taskIdsFor("app1").contains(taskId),
                "La tâche doit être visible dans la bannette de app1");
        assertFalse(taskIdsFor("app2").contains(taskId),
                "La tâche ne doit pas être visible dans la bannette de app2");
    }

    @Test
    void completionDepuisUneAutreApplicationRetourne403() throws Exception {
        String businessKey = newBusinessKey();
        String taskId = startDossier("app1", businessKey);

        mockMvc.perform(post("/debug/flowable/tasks/{taskId}/complete", taskId)
                        .param("decision", "APPROUVE")
                        .header("X-Client-App", "app2")
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isForbidden());

        // La tâche est toujours complétable par l'application d'origine.
        MvcResult allowed = mockMvc.perform(post("/debug/flowable/tasks/{taskId}/complete", taskId)
                        .param("decision", "APPROUVE")
                        .header("X-Client-App", "app1")
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isOk())
                .andReturn();
        assertEquals(taskId, mapper.readTree(allowed.getResponse().getContentAsString())
                .get("completedTaskId").asText());
    }

    @Test
    void clientAppAbsentEstRejete() throws Exception {
        mockMvc.perform(post("/debug/flowable/start")
                        .param("processKey", PROCESS_KEY)
                        .param("businessKey", newBusinessKey())
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/debug/flowable/tasks")
                        .param("group", GROUP))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/debug/flowable/tasks/{taskId}/complete", "task-inexistant")
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isBadRequest());
    }

    @Test
    void dossierHistoriseLesVariablesDAuditEtEstReserveAsonApplication() throws Exception {
        String businessKey = newBusinessKey();
        startDossier("app1", businessKey);

        MvcResult own = mockMvc.perform(get("/debug/flowable/dossiers/{businessKey}", businessKey)
                        .header("X-Client-App", "app1")
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode variables = mapper.readTree(own.getResponse().getContentAsString())
                .get("dossier").get("variables");
        assertNotNull(variables);
        assertEquals("app1", variables.get("clientApp").asText());
        assertEquals("Agent Test", variables.get("acteur").asText());
        assertEquals("agent-test", variables.get("agentId").asText());
        assertFalse(variables.get("horodatage").asText().isBlank());

        mockMvc.perform(get("/debug/flowable/dossiers/{businessKey}", businessKey)
                        .header("X-Client-App", "app2")
                        .header("X-Agent-Group", GROUP))
                .andExpect(status().isForbidden());
    }
}
