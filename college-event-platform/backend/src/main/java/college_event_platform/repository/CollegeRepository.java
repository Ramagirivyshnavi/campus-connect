package college_event_platform.repository;

import college_event_platform.entity.College;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CollegeRepository extends JpaRepository<College, Long> {

    Optional<College> findByCollegeCode(String collegeCode);

    Optional<College> findByCollegeCodeIgnoreCase(String collegeCode);

    boolean existsByCollegeCodeIgnoreCase(String collegeCode);

    List<College> findByActiveTrueOrderByNameAsc();

    List<College> findAllByOrderByNameAsc();
}
