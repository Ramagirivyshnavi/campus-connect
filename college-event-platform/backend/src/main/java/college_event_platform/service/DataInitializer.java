package college_event_platform.service;

import college_event_platform.entity.Event;
import college_event_platform.entity.User;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;

    public DataInitializer(
            EventRepository eventRepository,
            UserRepository userRepository,
            UserService userService,
            @Value("${app.bootstrap.admin-email:}") String adminEmail,
            @Value("${app.bootstrap.admin-password:}") String adminPassword,
            @Value("${app.bootstrap.admin-name:Platform Admin}") String adminName) {
        this.eventRepository = eventRepository;
        this.userRepository = userRepository;
        this.userService = userService;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void initialize() {
        backfillEventColleges();
        bootstrapAdminIfConfigured();
    }

    private void backfillEventColleges() {
        List<Event> eventsWithoutCollege = eventRepository.findByCollegeIsNull();
        if (eventsWithoutCollege.isEmpty()) {
            return;
        }
        int updated = 0;
        for (Event event : eventsWithoutCollege) {
            if (event.getOrganiserId() != null) {
                User organiser = userRepository.findById(event.getOrganiserId()).orElse(null);
                if (organiser != null && organiser.getCollege() != null) {
                    event.setCollege(organiser.getCollege());
                    eventRepository.save(event);
                    updated++;
                }
            }
        }
        if (updated > 0) {
            log.info("Backfilled college association on {} existing event(s).", updated);
        }
    }

    private void bootstrapAdminIfConfigured() {
        if (userRepository.countByRoleIgnoreCase("ADMIN") > 0) {
            return;
        }
        String normalizedEmail = adminEmail != null ? adminEmail.trim().toLowerCase() : "";
        if (normalizedEmail.isEmpty() || adminPassword == null || adminPassword.isBlank()) {
            log.warn("No ADMIN account exists in database; initial admin bootstrap skipped because "
                    + "CAMPUSCONNECT_ADMIN_EMAIL and CAMPUSCONNECT_ADMIN_PASSWORD are not configured.");
            return;
        }
        if (adminPassword.length() < 8) {
            log.warn("No ADMIN account exists in database; initial admin bootstrap skipped because "
                    + "CAMPUSCONNECT_ADMIN_PASSWORD must be at least 8 characters.");
            return;
        }

        String displayName = (adminName != null && !adminName.isBlank())
                ? adminName.trim()
                : "Platform Admin";

        try {
            User admin = userService.createAdminIfNotExists(displayName, normalizedEmail, adminPassword);
            if ("ADMIN".equalsIgnoreCase(admin.getRole())) {
                log.info("Bootstrapped initial ADMIN account for {}.", admin.getEmail());
            }
        } catch (IllegalStateException ex) {
            log.warn("Initial admin bootstrap skipped: {}", ex.getMessage());
        }
    }
}
