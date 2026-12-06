package college_event_platform.repository;

import college_event_platform.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByRoleIgnoreCaseOrderByCreatedAtDesc(String role);

    List<User> findByRoleInOrderByCreatedAtDesc(Collection<String> roles);

    List<User> findByCollegeIdAndRoleIgnoreCaseOrderByCreatedAtDesc(Long collegeId, String role);

    long countByRoleIgnoreCase(String role);

    long countByRoleIn(Collection<String> roles);

    long countByCollegeId(Long collegeId);
}
