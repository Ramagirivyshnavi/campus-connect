package college_event_platform.controller;

import college_event_platform.dto.RegistrationResponse;
import college_event_platform.exception.ForbiddenException;
import college_event_platform.security.AuthenticatedUser;
import college_event_platform.service.RegistrationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/registrations")
public class RegistrationController {

    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    @PostMapping
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<RegistrationResponse> registerStudent(
            @Valid @RequestBody RegistrationRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        RegistrationResponse registration =
                registrationService.registerStudent(currentUser.getId(), request.getEventId());
        return ResponseEntity.status(HttpStatus.CREATED).body(registration);
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('STUDENT')")
    public List<RegistrationResponse> getMyRegistrations(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return registrationService.getRegistrationsByUser(currentUser.getId());
    }

    @GetMapping("/user/{userId}")
    public List<RegistrationResponse> getRegistrationsByUser(
            @PathVariable Long userId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        if (!currentUser.isAdmin() && !currentUser.getId().equals(userId)) {
            throw new ForbiddenException("You can only view your own registrations.");
        }
        return registrationService.getRegistrationsByUser(userId);
    }

    @PatchMapping("/{registrationId}/cancel")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<RegistrationResponse> cancelRegistrationPatch(
            @PathVariable Long registrationId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(
                registrationService.cancelRegistration(registrationId, currentUser.getId()));
    }

    @DeleteMapping("/{registrationId}")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<RegistrationResponse> cancelRegistrationDelete(
            @PathVariable Long registrationId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(
                registrationService.cancelRegistration(registrationId, currentUser.getId()));
    }

    @GetMapping("/event/{eventId}")
    @PreAuthorize("hasAnyRole('ORGANISER', 'ADMIN')")
    public List<RegistrationResponse> getRegistrationsByEvent(
            @PathVariable Long eventId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return registrationService.getRegistrationsByEvent(eventId, currentUser);
    }

    public static class RegistrationRequest {

        @NotNull(message = "Event ID is required.")
        private Long eventId;

        public Long getEventId() {
            return eventId;
        }

        public void setEventId(Long eventId) {
            this.eventId = eventId;
        }
    }
}
