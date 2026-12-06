package college_event_platform.controller;

import college_event_platform.dto.CreateAdminRequest;
import college_event_platform.dto.CreateOrganiserRequest;
import college_event_platform.dto.UserResponse;
import college_event_platform.repository.CollegeRepository;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.RegistrationRepository;
import college_event_platform.repository.UserRepository;
import college_event_platform.security.AuthenticatedUser;
import college_event_platform.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserService userService;
    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final RegistrationRepository registrationRepository;

    public AdminController(
            UserService userService,
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            EventRepository eventRepository,
            RegistrationRepository registrationRepository) {
        this.userService = userService;
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.registrationRepository = registrationRepository;
    }

    @GetMapping({"/organisers", "/teachers"})
    public List<UserResponse> listOrganisers() {
        return userService.listOrganisers();
    }

    @PostMapping({"/organisers", "/teachers"})
    public ResponseEntity<UserResponse> createOrganiser(
            @Valid @RequestBody CreateOrganiserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createOrganiser(request));
    }

    @PatchMapping({"/organisers/{id}/college", "/teachers/{id}/college"})
    public ResponseEntity<UserResponse> assignOrganiserCollege(
            @PathVariable Long id,
            @RequestBody Map<String, Long> body) {
        Long collegeId = body != null ? body.get("collegeId") : null;
        if (collegeId == null) {
            throw new IllegalArgumentException("College ID is required.");
        }
        return ResponseEntity.ok(userService.assignOrganiserCollege(id, collegeId));
    }

    @GetMapping("/admins")
    public List<UserResponse> listAdmins() {
        return userService.listAdmins();
    }

    @PostMapping("/admins")
    public ResponseEntity<UserResponse> createAdmin(
            @Valid @RequestBody CreateAdminRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.createAdminByAdmin(request));
    }

    @PatchMapping("/users/{id}/status")
    public ResponseEntity<UserResponse> updateUserStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> body,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        boolean active = body != null && Boolean.TRUE.equals(body.get("active"));
        return ResponseEntity.ok(userService.setUserActive(id, active, currentUser.getId()));
    }

    @GetMapping("/stats")
    public Map<String, Long> getPlatformStats() {
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("colleges", collegeRepository.count());
        stats.put("activeColleges", (long) collegeRepository.findByActiveTrueOrderByNameAsc().size());
        stats.put("students", userRepository.countByRoleIgnoreCase("STUDENT"));
        long teacherCount = userRepository.countByRoleIn(List.of("TEACHER", "ORGANISER"));
        stats.put("organisers", teacherCount);
        stats.put("teachers", teacherCount);
        stats.put("events", eventRepository.count());
        stats.put("registrations", registrationRepository.count());
        return stats;
    }
}
