package college_event_platform.controller;

import college_event_platform.dto.EventResponse;
import college_event_platform.dto.RegistrationResponse;
import college_event_platform.security.AuthenticatedUser;
import college_event_platform.service.EventService;
import college_event_platform.service.RegistrationService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/organiser")
@PreAuthorize("hasAnyRole('ORGANISER', 'ADMIN')")
public class OrganiserController {

    private final EventService eventService;
    private final RegistrationService registrationService;

    public OrganiserController(
            EventService eventService,
            RegistrationService registrationService) {
        this.eventService = eventService;
        this.registrationService = registrationService;
    }

    @GetMapping("/events")
    public List<EventResponse> getMyEvents(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return eventService.getOrganiserEvents(currentUser);
    }

    @GetMapping("/events/{eventId}/registrations")
    public List<RegistrationResponse> getEventRegistrations(
            @PathVariable Long eventId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return registrationService.getRegistrationsByEvent(eventId, currentUser);
    }
}
