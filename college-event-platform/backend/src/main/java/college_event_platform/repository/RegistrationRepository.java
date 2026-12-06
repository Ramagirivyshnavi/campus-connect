package college_event_platform.repository;

import college_event_platform.entity.Registration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RegistrationRepository extends JpaRepository<Registration, Long> {

    List<Registration> findByUserId(Long userId);

    List<Registration> findByUserIdOrderByRegistrationDateDesc(Long userId);

    List<Registration> findByEventId(Long eventId);

    List<Registration> findByEventIdOrderByRegistrationDateDesc(Long eventId);

    boolean existsByUserIdAndEventId(Long userId, Long eventId);

    Optional<Registration> findByUserIdAndEventId(Long userId, Long eventId);

    long countByEventIdAndStatusIgnoreCase(Long eventId, String status);

    long countByEventIdAndStatusNotIgnoreCase(Long eventId, String status);

    List<Registration> findByEventIdInAndStatusNotIgnoreCase(Collection<Long> eventIds, String status);

    List<Registration> findByUserIdAndEventIdIn(Long userId, Collection<Long> eventIds);
}
