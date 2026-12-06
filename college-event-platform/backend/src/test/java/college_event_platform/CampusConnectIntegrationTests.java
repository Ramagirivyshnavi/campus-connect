package college_event_platform;

import college_event_platform.entity.College;
import college_event_platform.entity.Event;
import college_event_platform.entity.User;
import college_event_platform.repository.CollegeRepository;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.RegistrationRepository;
import college_event_platform.repository.UserRepository;
import college_event_platform.service.DataInitializer;
import college_event_platform.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class CampusConnectIntegrationTests {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private RegistrationRepository registrationRepository;

    @Autowired
    private UserService userService;

    private MockMvc mockMvc;

    private College collegeA;
    private College collegeB;
    private College inactiveCollege;
    private User adminUser;
    private User organiserA;
    private User organiserA2;
    private User organiserB;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();

        registrationRepository.deleteAll();
        eventRepository.deleteAll();
        userRepository.deleteAll();
        collegeRepository.deleteAll();

        collegeA = new College();
        collegeA.setName("Alpha Institute of Technology");
        collegeA.setCollegeCode("ALPHA01");
        collegeA.setLocation("Bengaluru");
        collegeA.setActive(true);
        collegeA = collegeRepository.save(collegeA);

        collegeB = new College();
        collegeB.setName("Beta Engineering College");
        collegeB.setCollegeCode("BETA02");
        collegeB.setLocation("Mysuru");
        collegeB.setActive(true);
        collegeB = collegeRepository.save(collegeB);

        inactiveCollege = new College();
        inactiveCollege.setName("Closed Campus");
        inactiveCollege.setCollegeCode("CLOSED99");
        inactiveCollege.setLocation("Pune");
        inactiveCollege.setActive(false);
        inactiveCollege = collegeRepository.save(inactiveCollege);

        adminUser = userService.createAdminIfNotExists(
                "Platform Admin", "admin@campusconnect.test", "AdminPass123!");

        organiserA = createUser("Organiser Alpha", "org.alpha@test.edu", "OrgPass123!", "ORGANISER", collegeA);
        organiserA2 = createUser("Organiser Alpha Two", "org.alpha2@test.edu", "OrgPass123!", "ORGANISER", collegeA);
        organiserB = createUser("Organiser Beta", "org.beta@test.edu", "OrgPass123!", "ORGANISER", collegeB);
    }

    @Test
    void studentRegistrationLoginProfileAndLogoutFlow() throws Exception {
        // Inactive college rejected
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Blocked Student",
                                "email", "blocked@test.edu",
                                "password", "Password123!",
                                "collegeCode", "CLOSED99"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("This college is currently inactive."));

        // Tampered role attempts on public registration are rejected (403)
        for (String forbiddenRole : List.of("ADMIN", "ORGANISER", "TEACHER")) {
            mockMvc.perform(post("/api/users/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(Map.of(
                                    "name", "Tampered User",
                                    "email", "tamper." + forbiddenRole.toLowerCase() + "@test.edu",
                                    "password", "Password123!",
                                    "collegeCode", "ALPHA01",
                                    "role", forbiddenRole
                            ))))
                    .andExpect(status().isForbidden());
        }

        // Valid student registration assigns STUDENT role and omits password hash
        MvcResult regResult = mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Asha Student",
                                "email", "asha@test.edu",
                                "password", "Password123!",
                                "collegeCode", "alpha01"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.collegeName").value("Alpha Institute of Technology"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andReturn();

        Map<String, Object> regBody = readMap(regResult);
        assertThat(regBody.get("token")).isNotNull();

        // Duplicate email rejected
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Asha Duplicate",
                                "email", "ASHA@test.edu",
                                "password", "Password123!",
                                "collegeCode", "ALPHA01"
                        ))))
                .andExpect(status().isConflict());

        // Student cannot sign into Teacher or Admin portals
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "asha@test.edu",
                                "password", "Password123!",
                                "portal", "TEACHER"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "asha@test.edu",
                                "password", "Password123!",
                                "portal", "ADMIN"
                        ))))
                .andExpect(status().isForbidden());

        // Login succeeds and issues token
        String token = loginAndGetToken("asha@test.edu", "Password123!");

        // Profile fetch & update
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Asha Student"))
                .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(put("/api/users/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Asha Updated"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Asha Updated"));

        // Change password validation & persistence
        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "currentPassword", "WrongPassword1!",
                                "newPassword", "NewPassword123!",
                                "confirmPassword", "NewPassword123!"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "currentPassword", "Password123!",
                                "newPassword", "NewPassword123!",
                                "confirmPassword", "Mismatch123!"
                        ))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "currentPassword", "Password123!",
                                "newPassword", "NewPassword123!",
                                "confirmPassword", "NewPassword123!"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Password updated successfully."));

        // New password works for login
        String newToken = loginAndGetToken("asha@test.edu", "NewPassword123!");

        // Logout revokes token
        mockMvc.perform(post("/api/users/logout")
                        .header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + newToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void studentRegistrationEnforcesCollegeIsolationCapacityDeadlineAndCancellation() throws Exception {
        Event eventA = createEvent("Hackathon Alpha", collegeA, organiserA, 1,
                LocalDateTime.now().plusDays(5), LocalDateTime.now().plusDays(3), "PUBLISHED");
        Event eventB = createEvent("Beta Fest", collegeB, organiserB, 10,
                LocalDateTime.now().plusDays(5), LocalDateTime.now().plusDays(3), "PUBLISHED");
        Event expiredEvent = createEvent("Expired Talk", collegeA, organiserA, 10,
                LocalDateTime.now().plusDays(5), LocalDateTime.now().minusHours(2), "PUBLISHED");
        Event draftEvent = createEvent("Draft Event", collegeA, organiserA, 10,
                LocalDateTime.now().plusDays(5), LocalDateTime.now().plusDays(2), "DRAFT");
        createEvent("Cancelled Fest", collegeA, organiserA, 10,
                LocalDateTime.now().plusDays(6), LocalDateTime.now().plusDays(2), "CANCELLED");

        createUser("Student One", "s1@alpha.edu", "Password123!", "STUDENT", collegeA);
        createUser("Student Two", "s2@alpha.edu", "Password123!", "STUDENT", collegeA);

        String tokenS1 = loginAndGetToken("s1@alpha.edu", "Password123!");
        String tokenS2 = loginAndGetToken("s2@alpha.edu", "Password123!");

        // Student One only sees non-draft events in College A
        MvcResult listRes = mockMvc.perform(get("/api/events")
                        .header("Authorization", "Bearer " + tokenS1))
                .andExpect(status().isOk())
                .andReturn();
        List<Map<String, Object>> events = readList(listRes);
        assertThat(events).extracting(e -> e.get("title"))
                .containsExactlyInAnyOrder("Hackathon Alpha", "Expired Talk");

        // Cross-college event access & registration blocked (403)
        mockMvc.perform(get("/api/events/" + eventB.getId())
                        .header("Authorization", "Bearer " + tokenS1))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventB.getId()))))
                .andExpect(status().isForbidden());

        // Draft and expired events blocked
        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", draftEvent.getId()))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", expiredEvent.getId()))))
                .andExpect(status().isBadRequest());

        // Successful registration
        MvcResult regRes = mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventA.getId()))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("REGISTERED"))
                .andReturn();
        Long regId = ((Number) readMap(regRes).get("id")).longValue();

        // Duplicate registration blocked (409)
        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventA.getId()))))
                .andExpect(status().isConflict());

        // Capacity=1 reached -> Student Two blocked (409)
        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventA.getId()))))
                .andExpect(status().isConflict());

        // Student Two cannot cancel Student One's registration
        mockMvc.perform(patch("/api/registrations/" + regId + "/cancel")
                        .header("Authorization", "Bearer " + tokenS2))
                .andExpect(status().isForbidden());

        // Student One cancels -> capacity freed -> Student Two can now register
        mockMvc.perform(patch("/api/registrations/" + regId + "/cancel")
                        .header("Authorization", "Bearer " + tokenS1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + tokenS2)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventA.getId()))))
                .andExpect(status().isCreated());
    }

    @Test
    void organiserAndAdminPermissionsAreEnforcedOnBackend() throws Exception {
        createUser("Student Alpha", "st@alpha.edu", "Password123!", "STUDENT", collegeA);
        String studentToken = loginAndGetToken("st@alpha.edu", "Password123!");
        String orgAToken = loginAndGetToken("org.alpha@test.edu", "OrgPass123!");
        String orgA2Token = loginAndGetToken("org.alpha2@test.edu", "OrgPass123!");
        String adminToken = loginAndGetToken("admin@campusconnect.test", "AdminPass123!");

        // Student cannot create events or access admin endpoints
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "Unauthorized Event",
                                "venue", "Hall",
                                "eventDate", LocalDateTime.now().plusDays(4).toString(),
                                "capacity", 20
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/stats")
                        .header("Authorization", "Bearer " + orgAToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/stats")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/organiser/events")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        // Organiser A cannot create an event under College B
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + orgAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "Cross College Attempt",
                                "venue", "Auditorium",
                                "eventDate", LocalDateTime.now().plusDays(4).toString(),
                                "capacity", 25,
                                "collegeId", collegeB.getId()
                        ))))
                .andExpect(status().isForbidden());

        // Reject unsafe bannerUrl scheme
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + orgAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "Bad Banner Event",
                                "venue", "Auditorium",
                                "eventDate", LocalDateTime.now().plusDays(4).toString(),
                                "capacity", 25,
                                "bannerUrl", "javascript:alert(1)"
                        ))))
                .andExpect(status().isBadRequest());

        // Organiser A creates an event in College A with bannerUrl
        MvcResult createdRes = mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + orgAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "AI Summit",
                                "description", "Student AI conference",
                                "category", "Technical Fests & Hackathons",
                                "bannerUrl", "https://example.com/ai-summit.jpg",
                                "venue", "Main Auditorium",
                                "eventDate", LocalDateTime.now().plusDays(6).toString(),
                                "registrationDeadline", LocalDateTime.now().plusDays(4).toString(),
                                "capacity", 50,
                                "status", "PUBLISHED"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collegeName").value("Alpha Institute of Technology"))
                .andExpect(jsonPath("$.bannerUrl").value("https://example.com/ai-summit.jpg"))
                .andReturn();

        Long eventId = ((Number) readMap(createdRes).get("id")).longValue();

        // Student registers -> Organiser A can view roster; Organiser A2 cannot
        mockMvc.perform(post("/api/registrations")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("eventId", eventId))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/organiser/events/" + eventId + "/registrations")
                        .header("Authorization", "Bearer " + orgAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].studentEmail").value("st@alpha.edu"));

        mockMvc.perform(get("/api/organiser/events/" + eventId + "/registrations")
                        .header("Authorization", "Bearer " + orgA2Token))
                .andExpect(status().isForbidden());

        // Admin creates a new college and a new organiser
        MvcResult newCollegeRes = mockMvc.perform(post("/api/colleges")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Gamma Design School",
                                "collegeCode", "GAMMA03",
                                "location", "Hyderabad"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collegeCode").value("GAMMA03"))
                .andReturn();

        Long gammaId = ((Number) readMap(newCollegeRes).get("id")).longValue();

        MvcResult orgCreated = mockMvc.perform(post("/api/admin/teachers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Gamma Teacher",
                                "email", "teacher@gamma.edu",
                                "password", "GammaPass123!",
                                "department", "Computer Science",
                                "collegeId", gammaId
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("TEACHER"))
                .andExpect(jsonPath("$.department").value("Computer Science"))
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andExpect(jsonPath("$.collegeName").value("Gamma Design School"))
                .andReturn();

        Long gammaTeacherId = ((Number) readMap(orgCreated).get("id")).longValue();

        // Teacher logs in through Teacher / Organiser portal and completes first-login password setup
        MvcResult teacherLogin = mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "teacher@gamma.edu",
                                "password", "GammaPass123!",
                                "portal", "TEACHER"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("TEACHER"))
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andReturn();
        String gammaTeacherToken = readMap(teacherLogin).get("token").toString();

        // Teacher cannot access organiser event APIs until temporary password is changed
        mockMvc.perform(get("/api/organiser/events")
                        .header("Authorization", "Bearer " + gammaTeacherToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + gammaTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "Blocked Before Setup",
                                "venue", "Studio 1",
                                "eventDate", LocalDateTime.now().plusDays(5).toString(),
                                "capacity", 30
                        ))))
                .andExpect(status().isForbidden());

        // Teacher cannot log in via Student or Admin portal
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "teacher@gamma.edu",
                                "password", "GammaPass123!",
                                "portal", "STUDENT"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/users/me/password")
                        .header("Authorization", "Bearer " + gammaTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "currentPassword", "GammaPass123!",
                                "newPassword", "TeacherStrong123!",
                                "confirmPassword", "TeacherStrong123!"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + gammaTeacherToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(false));

        // Teacher can create & publish an event in their college
        mockMvc.perform(post("/api/events")
                        .header("Authorization", "Bearer " + gammaTeacherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "title", "Gamma Design Workshop",
                                "category", "Workshops & Seminars",
                                "venue", "Studio 1",
                                "eventDate", LocalDateTime.now().plusDays(5).toString(),
                                "capacity", 30,
                                "status", "PUBLISHED"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collegeName").value("Gamma Design School"));

        mockMvc.perform(patch("/api/admin/teachers/" + gammaTeacherId + "/college")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("collegeId", collegeA.getId()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.collegeName").value("Alpha Institute of Technology"));

        // College code generation, auto-generation on create, and duplicate code rejection
        mockMvc.perform(get("/api/colleges/generate-code?name=Sunrise+College+of+Engineering")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.collegeCode").isNotEmpty());

        MvcResult autoColRes = mockMvc.perform(post("/api/colleges")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Sunrise College of Engineering",
                                "location", "Chennai"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.collegeCode").isNotEmpty())
                .andReturn();

        String generatedCode = readMap(autoColRes).get("collegeCode").toString();

        mockMvc.perform(post("/api/colleges")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Duplicate Code College",
                                "collegeCode", generatedCode
                        ))))
                .andExpect(status().isConflict());

        // Cannot assign teacher to an inactive college
        mockMvc.perform(patch("/api/admin/teachers/" + gammaTeacherId + "/college")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("collegeId", inactiveCollege.getId()))))
                .andExpect(status().isBadRequest());

        // Deactivated teacher cannot access organiser endpoints
        mockMvc.perform(patch("/api/admin/users/" + gammaTeacherId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("active", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/organiser/events")
                        .header("Authorization", "Bearer " + gammaTeacherToken))
                .andExpect(status().isUnauthorized());

        // Admin-only additional admin provisioning
        mockMvc.perform(post("/api/admin/admins")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Rogue Admin",
                                "email", "rogue@test.edu",
                                "password", "Password123!"
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/admins")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "name", "Second Admin",
                                "email", "admin2@campusconnect.test",
                                "password", "AdminTwo123!"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.password").doesNotExist());

        mockMvc.perform(get("/api/admin/stats")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.colleges").value(5));
    }

    @Test
    void dataInitializerBootstrapsInitialAdminOnlyWhenNoneExists() throws Exception {
        registrationRepository.deleteAll();
        eventRepository.deleteAll();
        userRepository.deleteAll();
        assertThat(userRepository.countByRoleIgnoreCase("ADMIN")).isZero();

        // Missing credentials skips safely
        new DataInitializer(
                eventRepository,
                userRepository,
                userService,
                "",
                "",
                ""
        ).initialize();
        assertThat(userRepository.countByRoleIgnoreCase("ADMIN")).isZero();

        // Existing non-admin email collision does not crash or escalate role
        createUser("Existing Student", "existing.student@campusconnect.test", "StudentPass123!", "STUDENT", collegeA);
        new DataInitializer(
                eventRepository,
                userRepository,
                userService,
                "existing.student@campusconnect.test",
                "BootstrapPass123!",
                ""
        ).initialize();
        assertThat(userRepository.countByRoleIgnoreCase("ADMIN")).isZero();

        DataInitializer initializer = new DataInitializer(
                eventRepository,
                userRepository,
                userService,
                "  Bootstrap@CampusConnect.test ",
                "BootstrapPass123!",
                "Bootstrap Admin"
        );

        initializer.initialize();
        assertThat(userRepository.countByRoleIgnoreCase("ADMIN")).isEqualTo(1);

        // Bootstrapped admin can sign in on the ADMIN portal immediately
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "bootstrap@campusconnect.test",
                                "password", "BootstrapPass123!",
                                "portal", "ADMIN"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.mustChangePassword").value(false))
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Wrong password returns 401 Invalid email or password
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of(
                                "email", "bootstrap@campusconnect.test",
                                "password", "WrongPass123!",
                                "portal", "ADMIN"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password."));

        // Second startup run must not create a duplicate admin
        initializer.initialize();
        assertThat(userRepository.countByRoleIgnoreCase("ADMIN")).isEqualTo(1);
    }

    private User createUser(String name, String email, String rawPassword, String role, College college) {
        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPassword(userService.hashPassword(rawPassword));
        user.setRole(role);
        user.setActive(true);
        user.setCollege(college);
        return userRepository.save(user);
    }

    private Event createEvent(
            String title,
            College college,
            User organiser,
            int capacity,
            LocalDateTime eventDate,
            LocalDateTime deadline,
            String status) {
        Event event = new Event();
        event.setTitle(title);
        event.setDescription("Event description");
        event.setCategory("Tech");
        event.setVenue("Campus Hall");
        event.setCapacity(capacity);
        event.setEventDate(eventDate);
        event.setRegistrationDeadline(deadline);
        event.setStatus(status);
        event.setOrganiserId(organiser.getId());
        event.setCollege(college);
        return eventRepository.save(event);
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return readMap(res).get("token").toString();
    }

    private String json(Object value) {
        return objectMapper.writeValueAsString(value);
    }

    private Map<String, Object> readMap(MvcResult result) throws Exception {
        return objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<Map<String, Object>>() {});
    }

    private List<Map<String, Object>> readList(MvcResult result) throws Exception {
        return objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<List<Map<String, Object>>>() {});
    }
}
