package college_event_platform.service;

import college_event_platform.dto.RegistrationResponse;
import college_event_platform.entity.Event;
import college_event_platform.entity.Registration;
import college_event_platform.entity.User;
import college_event_platform.exception.ConflictException;
import college_event_platform.exception.ForbiddenException;
import college_event_platform.exception.ResourceNotFoundException;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.RegistrationRepository;
import college_event_platform.repository.UserRepository;
import college_event_platform.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class RegistrationService {

    private final RegistrationRepository registrationRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final EventService eventService;

    public RegistrationService(
            RegistrationRepository registrationRepository,
            UserRepository userRepository,
            EventRepository eventRepository,
            EventService eventService) {
        this.registrationRepository = registrationRepository;
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
        this.eventService = eventService;
    }

    @Transactional
    public RegistrationResponse registerStudent(Long userId, Long eventId) {

        if (eventId == null) {
            throw new IllegalArgumentException("Event ID is required.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (!user.isAccountActive()) {
            throw new ForbiddenException("Your account is currently inactive.");
        }

        if (!"STUDENT".equalsIgnoreCase(user.getRole())) {
            throw new ForbiddenException("Only students can register for events.");
        }

        Event event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));

        if (event.getCollege() != null) {
            if (user.getCollege() == null
                    || !event.getCollege().getId().equals(user.getCollege().getId())) {
                throw new ForbiddenException("You can only register for events at your own college.");
            }
        }

        String eventStatus = event.getStatus() != null ? event.getStatus().toUpperCase() : "UPCOMING";
        if ("DRAFT".equals(eventStatus)) {
            throw new IllegalArgumentException("This event is not open for registration.");
        }
        if ("CANCELLED".equals(eventStatus)) {
            throw new IllegalArgumentException("This event has been cancelled.");
        }
        if ("CLOSED".equals(eventStatus)) {
            throw new IllegalArgumentException("Registration for this event is closed.");
        }

        LocalDateTime now = LocalDateTime.now();

        if (event.getRegistrationDeadline() != null
                && now.isAfter(event.getRegistrationDeadline())) {
            throw new IllegalArgumentException("Registration deadline has passed.");
        }

        if (event.getEventDate() != null && now.isAfter(event.getEventDate())) {
            throw new IllegalArgumentException("This event has already started or ended.");
        }

        Optional<Registration> existingOpt =
                registrationRepository.findByUserIdAndEventId(userId, eventId);

        if (existingOpt.isPresent()
                && !"CANCELLED".equalsIgnoreCase(existingOpt.get().getStatus())) {
            throw new ConflictException("You have already registered for this event.");
        }

        long registeredCount = registrationRepository
                .countByEventIdAndStatusNotIgnoreCase(eventId, "CANCELLED");

        if (event.getCapacity() == null || registeredCount >= event.getCapacity()) {
            throw new ConflictException("This event is full.");
        }

        Registration registration = existingOpt.orElseGet(Registration::new);
        registration.setUserId(userId);
        registration.setEventId(eventId);
        registration.setRegistrationDate(now);
        registration.setStatus("REGISTERED");

        Registration saved = registrationRepository.save(registration);
        return toResponse(saved, event, user, now);
    }

    @Transactional
    public RegistrationResponse cancelRegistration(Long registrationId, Long studentId) {
        Registration registration = registrationRepository.findById(registrationId)
                .orElseThrow(() -> new ResourceNotFoundException("Registration not found."));

        if (!registration.getUserId().equals(studentId)) {
            throw new ForbiddenException("You can only cancel your own registrations.");
        }

        if ("CANCELLED".equalsIgnoreCase(registration.getStatus())) {
            throw new IllegalArgumentException("This registration is already cancelled.");
        }

        Event event = eventRepository.findByIdWithCollege(registration.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));

        LocalDateTime now = LocalDateTime.now();
        if (!canCancelRegistration(registration, event, now)) {
            throw new IllegalArgumentException(
                    "Registrations cannot be cancelled after the event starts or when the event is cancelled."
            );
        }

        registration.setStatus("CANCELLED");
        Registration saved = registrationRepository.save(registration);

        User student = userRepository.findById(studentId).orElse(null);
        return toResponse(saved, event, student, now);
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getRegistrationsByUser(Long userId) {
        List<Registration> registrations = registrationRepository.findByUserIdOrderByRegistrationDateDesc(userId);
        if (registrations.isEmpty()) {
            return List.of();
        }

        Set<Long> eventIds = registrations.stream().map(Registration::getEventId).collect(Collectors.toSet());
        Map<Long, Event> eventMap = eventRepository.findAllById(eventIds).stream()
                .collect(Collectors.toMap(Event::getId, e -> e));
        User student = userRepository.findById(userId).orElse(null);
        LocalDateTime now = LocalDateTime.now();

        return registrations.stream()
                .map(reg -> toResponse(reg, eventMap.get(reg.getEventId()), student, now))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<RegistrationResponse> getRegistrationsByEvent(Long eventId, AuthenticatedUser actor) {
        Event event = eventRepository.findByIdWithCollege(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found."));
        eventService.verifyManagePermission(event, actor);

        List<Registration> registrations = registrationRepository.findByEventIdOrderByRegistrationDateDesc(eventId);
        if (registrations.isEmpty()) {
            return List.of();
        }

        Set<Long> userIds = registrations.stream().map(Registration::getUserId).collect(Collectors.toSet());
        Map<Long, User> userMap = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        LocalDateTime now = LocalDateTime.now();

        return registrations.stream()
                .map(reg -> toResponse(reg, event, userMap.get(reg.getUserId()), now))
                .toList();
    }

    private boolean canCancelRegistration(Registration registration, Event event, LocalDateTime now) {
        if (!"REGISTERED".equalsIgnoreCase(registration.getStatus())) {
            return false;
        }
        if (event == null) {
            return false;
        }
        if ("CANCELLED".equalsIgnoreCase(event.getStatus())) {
            return false;
        }
        return event.getEventDate() == null || now.isBefore(event.getEventDate());
    }

    private RegistrationResponse toResponse(
            Registration registration,
            Event event,
            User student,
            LocalDateTime now) {
        RegistrationResponse dto = new RegistrationResponse();
        dto.setId(registration.getId());
        dto.setEventId(registration.getEventId());
        dto.setUserId(registration.getUserId());
        dto.setRegistrationDate(registration.getRegistrationDate());
        dto.setStatus(registration.getStatus());
        dto.setCanCancel(canCancelRegistration(registration, event, now));

        if (event != null) {
            dto.setEventTitle(event.getTitle());
            dto.setEventCategory(event.getCategory() != null ? event.getCategory() : "General");
            dto.setEventVenue(event.getVenue());
            dto.setEventDate(event.getEventDate());
            dto.setRegistrationDeadline(event.getRegistrationDeadline());
            dto.setEventStatus(event.getStatus());
            if (event.getCollege() != null) {
                dto.setCollegeName(event.getCollege().getName());
            }
        }

        if (student != null) {
            dto.setStudentName(student.getName());
            dto.setStudentEmail(student.getEmail());
        }
        return dto;
    }
}
