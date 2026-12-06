package college_event_platform.service;

import college_event_platform.dto.EventRequest;
import college_event_platform.dto.EventResponse;
import college_event_platform.entity.College;
import college_event_platform.entity.Event;
import college_event_platform.entity.Registration;
import college_event_platform.entity.User;
import college_event_platform.exception.ForbiddenException;
import college_event_platform.exception.ResourceNotFoundException;
import college_event_platform.repository.CollegeRepository;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.RegistrationRepository;
import college_event_platform.repository.UserRepository;
import college_event_platform.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class EventService {

    private static final Set<String> VALID_STATUSES = Set.of(
            "DRAFT", "PUBLISHED", "UPCOMING", "CLOSED", "CANCELLED"
    );

    private final EventRepository eventRepository;
    private final CollegeRepository collegeRepository;
    private final RegistrationRepository registrationRepository;
    private final UserRepository userRepository;

    public EventService(
            EventRepository eventRepository,
            CollegeRepository collegeRepository,
            RegistrationRepository registrationRepository,
            UserRepository userRepository) {
        this.eventRepository = eventRepository;
        this.collegeRepository = collegeRepository;
        this.registrationRepository = registrationRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<EventResponse> getEventsForViewer(
            AuthenticatedUser viewer,
            String search,
            String category,
            String status,
            Long collegeFilterId) {

        List<Event> rawEvents;
        if (viewer != null && (viewer.isStudent() || viewer.isOrganiser())) {
            if (viewer.getCollegeId() == null) {
                return List.of();
            }
            rawEvents = eventRepository.findByCollegeIdWithCollegeOrderByEventDateAsc(viewer.getCollegeId());
        } else if (collegeFilterId != null) {
            rawEvents = eventRepository.findByCollegeIdWithCollegeOrderByEventDateAsc(collegeFilterId);
        } else {
            rawEvents = eventRepository.findAllWithCollegeOrderByEventDateAsc();
        }

        boolean isAdmin = viewer != null && viewer.isAdmin();
        String normalizedSearch = search != null ? search.trim().toLowerCase() : "";
        String normalizedCategory = category != null ? category.trim().toLowerCase() : "";
        String normalizedStatus = status != null ? status.trim().toUpperCase() : "";

        List<Event> filtered = rawEvents.stream()
                .filter(event -> {
                    String st = event.getStatus() != null ? event.getStatus().toUpperCase() : "UPCOMING";
                    if (isAdmin) {
                        return !"DRAFT".equals(st);
                    }
                    return "PUBLISHED".equals(st) || "UPCOMING".equals(st);
                })
                .filter(event -> normalizedStatus.isEmpty()
                        || "ALL".equals(normalizedStatus)
                        || normalizedStatus.equalsIgnoreCase(event.getStatus()))
                .filter(event -> normalizedCategory.isEmpty()
                        || "all".equals(normalizedCategory)
                        || (event.getCategory() != null
                        && normalizedCategory.equalsIgnoreCase(event.getCategory())))
                .filter(event -> normalizedSearch.isEmpty()
                        || containsIgnoreCase(event.getTitle(), normalizedSearch)
                        || containsIgnoreCase(event.getDescription(), normalizedSearch)
                        || containsIgnoreCase(event.getVenue(), normalizedSearch))
                .toList();

        return toResponses(filtered, viewer);
    }

    @Transactional(readOnly = true)
    public EventResponse getEventDetails(Long eventId, AuthenticatedUser viewer) {
        Event event = eventRepository.findByIdWithCollege(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));

        boolean isAdmin = viewer != null && viewer.isAdmin();
        boolean isOwner = viewer != null && event.getOrganiserId() != null
                && event.getOrganiserId().equals(viewer.getId());

        if ("DRAFT".equalsIgnoreCase(event.getStatus()) && !isAdmin && !isOwner) {
            throw new ForbiddenException("This event is not published yet.");
        }

        if (viewer != null && (viewer.isStudent() || viewer.isOrganiser())) {
            Long eventCollegeId = event.getCollege() != null ? event.getCollege().getId() : null;
            if (eventCollegeId == null || !eventCollegeId.equals(viewer.getCollegeId())) {
                throw new ForbiddenException("You do not have access to events from another college.");
            }
        }

        return toResponses(List.of(event), viewer).get(0);
    }

    @Transactional(readOnly = true)
    public List<EventResponse> getOrganiserEvents(AuthenticatedUser actor) {
        ensureTeacherPasswordSetupComplete(actor);
        List<Event> events;
        if (actor.isAdmin()) {
            events = eventRepository.findAllWithCollegeOrderByEventDateAsc();
        } else {
            events = eventRepository.findByOrganiserIdWithCollegeOrderByEventDateAsc(actor.getId())
                    .stream()
                    .filter(event -> event.getCollege() != null
                            && event.getCollege().getId().equals(actor.getCollegeId()))
                    .toList();
        }
        return toResponses(events, actor);
    }

    @Transactional
    public EventResponse createEvent(EventRequest request, AuthenticatedUser actor) {
        ensureTeacherPasswordSetupComplete(actor);
        College college = resolveCollegeForCreate(request, actor);
        validateDates(request);

        String initialStatus = normalizeStatus(request.getStatus(), "PUBLISHED");
        if ("CANCELLED".equals(initialStatus) || "CLOSED".equals(initialStatus)) {
            throw new IllegalArgumentException("New events must start as DRAFT, PUBLISHED, or UPCOMING.");
        }

        Event event = new Event();
        applyEventFields(event, request);
        event.setStatus(initialStatus);
        event.setOrganiserId(actor.getId());
        event.setCollege(college);

        Event saved = eventRepository.save(event);
        return toResponses(List.of(saved), actor).get(0);
    }

    @Transactional
    public EventResponse updateEvent(Long eventId, EventRequest request, AuthenticatedUser actor) {
        Event event = eventRepository.findByIdWithCollege(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));
        verifyManagePermission(event, actor);
        validateDates(request);

        long activeCount = registrationRepository.countByEventIdAndStatusNotIgnoreCase(eventId, "CANCELLED");
        if (request.getCapacity() < activeCount) {
            throw new IllegalArgumentException(
                    "Capacity cannot be lower than current active registrations (" + activeCount + ")."
            );
        }

        applyEventFields(event, request);
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            event.setStatus(normalizeStatus(request.getStatus(), event.getStatus()));
        }

        Event saved = eventRepository.save(event);
        return toResponses(List.of(saved), actor).get(0);
    }

    @Transactional
    public EventResponse updateEventStatus(Long eventId, String requestedStatus, AuthenticatedUser actor) {
        Event event = eventRepository.findByIdWithCollege(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));
        verifyManagePermission(event, actor);

        String normalized = normalizeStatus(requestedStatus, event.getStatus());
        event.setStatus(normalized);

        Event saved = eventRepository.save(event);
        return toResponses(List.of(saved), actor).get(0);
    }

    public void verifyManagePermission(Event event, AuthenticatedUser actor) {
        if (actor == null) {
            throw new ForbiddenException("Authentication required.");
        }
        if (actor.isAdmin()) {
            return;
        }
        ensureTeacherPasswordSetupComplete(actor);
        if (!actor.isOrganiser()) {
            throw new ForbiddenException("Only organisers or admins can manage events.");
        }
        if (!event.getOrganiserId().equals(actor.getId())) {
            throw new ForbiddenException("You can only manage events that you created.");
        }
        Long eventCollegeId = event.getCollege() != null ? event.getCollege().getId() : null;
        if (actor.getCollegeId() == null || !actor.getCollegeId().equals(eventCollegeId)) {
            throw new ForbiddenException("You cannot manage events belonging to another college.");
        }
    }

    private void ensureTeacherPasswordSetupComplete(AuthenticatedUser actor) {
        if (actor != null && !actor.isAdmin() && actor.isOrganiser() && actor.isMustChangePassword()) {
            throw new ForbiddenException(
                    "Please change your temporary password on first login before accessing organiser features.");
        }
    }

    private College resolveCollegeForCreate(EventRequest request, AuthenticatedUser actor) {
        Long collegeId;
        if (actor.isAdmin()) {
            if (request.getCollegeId() == null) {
                throw new IllegalArgumentException("Please select a college for this event.");
            }
            collegeId = request.getCollegeId();
        } else {
            if (actor.getCollegeId() == null) {
                throw new ForbiddenException("Your organiser account is not assigned to a college.");
            }
            if (request.getCollegeId() != null && !request.getCollegeId().equals(actor.getCollegeId())) {
                throw new ForbiddenException("Organisers can only create events for their own college.");
            }
            collegeId = actor.getCollegeId();
        }

        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ResourceNotFoundException("College not found."));
        if (!college.isActive()) {
            throw new IllegalArgumentException("Cannot create events for an inactive college.");
        }
        return college;
    }

    private void applyEventFields(Event event, EventRequest request) {
        event.setTitle(request.getTitle().trim());
        event.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        event.setCategory(request.getCategory() != null && !request.getCategory().isBlank()
                ? request.getCategory().trim()
                : "General");
        event.setBannerUrl(sanitizeBannerUrl(request.getBannerUrl()));
        event.setVenue(request.getVenue().trim());
        event.setEventDate(request.getEventDate());
        event.setCapacity(request.getCapacity());
        event.setRegistrationDeadline(request.getRegistrationDeadline());
    }

    private String sanitizeBannerUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        String lower = trimmed.toLowerCase();
        if (!(lower.startsWith("https://") || lower.startsWith("http://") || trimmed.startsWith("/"))) {
            throw new IllegalArgumentException("Banner URL must start with https://, http://, or /.");
        }
        return trimmed;
    }

    private void validateDates(EventRequest request) {
        if (request.getRegistrationDeadline() != null
                && request.getEventDate() != null
                && request.getRegistrationDeadline().isAfter(request.getEventDate())) {
            throw new IllegalArgumentException("Registration deadline cannot be after the event date.");
        }
    }

    private String normalizeStatus(String status, String fallback) {
        if (status == null || status.isBlank()) {
            return fallback;
        }
        String upper = status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(upper)) {
            throw new IllegalArgumentException(
                    "Invalid event status. Allowed values: DRAFT, PUBLISHED, UPCOMING, CLOSED, CANCELLED."
            );
        }
        return upper;
    }

    private List<EventResponse> toResponses(List<Event> events, AuthenticatedUser viewer) {
        if (events.isEmpty()) {
            return List.of();
        }

        List<Long> eventIds = events.stream().map(Event::getId).toList();

        Map<Long, Long> activeCounts = new HashMap<>();
        List<Registration> activeRegs = registrationRepository
                .findByEventIdInAndStatusNotIgnoreCase(eventIds, "CANCELLED");
        for (Registration reg : activeRegs) {
            activeCounts.merge(reg.getEventId(), 1L, Long::sum);
        }

        Set<Long> organiserIds = events.stream()
                .map(Event::getOrganiserId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        Map<Long, String> organiserNames = userRepository.findAllById(organiserIds)
                .stream()
                .collect(Collectors.toMap(User::getId, User::getName));

        Map<Long, Registration> myRegistrations = new HashMap<>();
        if (viewer != null && viewer.isStudent()) {
            for (Registration reg : registrationRepository.findByUserIdAndEventIdIn(viewer.getId(), eventIds)) {
                myRegistrations.put(reg.getEventId(), reg);
            }
        }

        return events.stream().map(event -> {
            EventResponse dto = new EventResponse();
            dto.setId(event.getId());
            dto.setTitle(event.getTitle());
            dto.setDescription(event.getDescription());
            dto.setCategory(event.getCategory() != null ? event.getCategory() : "General");
            dto.setBannerUrl(event.getBannerUrl());
            dto.setVenue(event.getVenue());
            dto.setEventDate(event.getEventDate());
            dto.setRegistrationDeadline(event.getRegistrationDeadline());
            int cap = event.getCapacity() != null ? event.getCapacity() : 0;
            long count = activeCounts.getOrDefault(event.getId(), 0L);
            dto.setCapacity(cap);
            dto.setRegisteredCount(count);
            dto.setRemainingCapacity(Math.max(0L, cap - count));
            dto.setStatus(event.getStatus() != null ? event.getStatus() : "UPCOMING");
            dto.setOrganiserId(event.getOrganiserId());
            dto.setOrganiserName(organiserNames.getOrDefault(event.getOrganiserId(), "Campus Organiser"));

            if (event.getCollege() != null) {
                dto.setCollegeId(event.getCollege().getId());
                dto.setCollegeName(event.getCollege().getName());
            }

            Registration myReg = myRegistrations.get(event.getId());
            if (myReg != null) {
                dto.setMyRegistrationId(myReg.getId());
                dto.setMyRegistrationStatus(myReg.getStatus());
                dto.setAlreadyRegistered(!"CANCELLED".equalsIgnoreCase(myReg.getStatus()));
            }
            return dto;
        }).toList();
    }

    private boolean containsIgnoreCase(String value, String needle) {
        return value != null && value.toLowerCase().contains(needle);
    }
}
