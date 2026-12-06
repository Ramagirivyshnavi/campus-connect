package college_event_platform.repository;

import college_event_platform.entity.Event;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EventRepository extends JpaRepository<Event, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT e FROM Event e WHERE e.id = :id")
    Optional<Event> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT e FROM Event e LEFT JOIN FETCH e.college ORDER BY e.eventDate ASC")
    List<Event> findAllWithCollegeOrderByEventDateAsc();

    @Query("SELECT e FROM Event e LEFT JOIN FETCH e.college WHERE e.college.id = :collegeId ORDER BY e.eventDate ASC")
    List<Event> findByCollegeIdWithCollegeOrderByEventDateAsc(@Param("collegeId") Long collegeId);

    @Query("SELECT e FROM Event e LEFT JOIN FETCH e.college WHERE e.organiserId = :organiserId ORDER BY e.eventDate ASC")
    List<Event> findByOrganiserIdWithCollegeOrderByEventDateAsc(@Param("organiserId") Long organiserId);

    @Query("SELECT e FROM Event e LEFT JOIN FETCH e.college WHERE e.id = :id")
    Optional<Event> findByIdWithCollege(@Param("id") Long id);

    List<Event> findByCollegeIsNull();

    long countByCollegeId(Long collegeId);
}
