package college_event_platform.service;

import college_event_platform.dto.CollegeRequest;
import college_event_platform.dto.CollegeResponse;
import college_event_platform.entity.College;
import college_event_platform.exception.ConflictException;
import college_event_platform.exception.ResourceNotFoundException;
import college_event_platform.repository.CollegeRepository;
import college_event_platform.repository.EventRepository;
import college_event_platform.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Year;
import java.util.List;
import java.util.Set;

@Service
public class CollegeService {

    private static final Set<String> STOP_WORDS = Set.of("OF", "AND", "THE", "FOR", "IN", "AT");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final EventRepository eventRepository;

    public CollegeService(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            EventRepository eventRepository) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.eventRepository = eventRepository;
    }

    public List<CollegeResponse> getPublicActiveColleges() {
        return collegeRepository.findByActiveTrueOrderByNameAsc()
                .stream()
                .map(CollegeResponse::publicView)
                .toList();
    }

    public List<CollegeResponse> getAllCollegesForAdmin() {
        return collegeRepository.findAllByOrderByNameAsc()
                .stream()
                .map(college -> CollegeResponse.adminView(
                        college,
                        userRepository.countByCollegeId(college.getId()),
                        eventRepository.countByCollegeId(college.getId())
                ))
                .toList();
    }

    public String generateUniqueCollegeCode(String collegeName) {
        StringBuilder prefix = new StringBuilder();
        if (collegeName != null && !collegeName.isBlank()) {
            String[] words = collegeName.trim().toUpperCase().split("[^A-Z0-9]+");
            for (String word : words) {
                if (word.isEmpty() || STOP_WORDS.contains(word)) {
                    continue;
                }
                prefix.append(word.charAt(0));
                if (prefix.length() >= 6) {
                    break;
                }
            }
        }
        if (prefix.length() < 2) {
            prefix.setLength(0);
            prefix.append("COL");
        }

        String base = prefix.toString() + Year.now().getValue();
        if (!collegeRepository.existsByCollegeCodeIgnoreCase(base)) {
            return base;
        }

        for (int attempt = 0; attempt < 50; attempt++) {
            String candidate = base + "-" + (100 + RANDOM.nextInt(900));
            if (!collegeRepository.existsByCollegeCodeIgnoreCase(candidate)) {
                return candidate;
            }
        }

        return prefix + String.valueOf(System.currentTimeMillis() % 100000);
    }

    @Transactional
    public CollegeResponse createCollege(CollegeRequest request) {
        String code = request.getCollegeCode() != null && !request.getCollegeCode().isBlank()
                ? request.getCollegeCode().trim().toUpperCase()
                : generateUniqueCollegeCode(request.getName());

        if (collegeRepository.existsByCollegeCodeIgnoreCase(code)) {
            throw new ConflictException("A college with this code already exists.");
        }

        College college = new College();
        college.setName(request.getName().trim());
        college.setCollegeCode(code);
        college.setLocation(request.getLocation() != null ? request.getLocation().trim() : null);
        college.setActive(request.getActive() == null || Boolean.TRUE.equals(request.getActive()));

        College saved = collegeRepository.save(college);
        return CollegeResponse.adminView(saved, 0, 0);
    }

    @Transactional
    public CollegeResponse updateCollege(Long id, CollegeRequest request) {
        College college = collegeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("College not found."));

        String code = request.getCollegeCode() != null && !request.getCollegeCode().isBlank()
                ? request.getCollegeCode().trim().toUpperCase()
                : college.getCollegeCode();

        collegeRepository.findByCollegeCodeIgnoreCase(code)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException("Another college already uses this code.");
                });

        college.setName(request.getName().trim());
        college.setCollegeCode(code);
        college.setLocation(request.getLocation() != null ? request.getLocation().trim() : null);
        if (request.getActive() != null) {
            college.setActive(request.getActive());
        }

        College saved = collegeRepository.save(college);
        return CollegeResponse.adminView(
                saved,
                userRepository.countByCollegeId(saved.getId()),
                eventRepository.countByCollegeId(saved.getId())
        );
    }

    @Transactional
    public CollegeResponse setCollegeActive(Long id, boolean active) {
        College college = collegeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("College not found."));
        college.setActive(active);
        College saved = collegeRepository.save(college);
        return CollegeResponse.adminView(
                saved,
                userRepository.countByCollegeId(saved.getId()),
                eventRepository.countByCollegeId(saved.getId())
        );
    }
}
