package college_event_platform.service;

import college_event_platform.dto.ChangePasswordRequest;
import college_event_platform.dto.CreateAdminRequest;
import college_event_platform.dto.CreateOrganiserRequest;
import college_event_platform.dto.RegisterRequest;
import college_event_platform.dto.UpdateProfileRequest;
import college_event_platform.dto.UserResponse;
import college_event_platform.entity.College;
import college_event_platform.entity.User;
import college_event_platform.exception.ConflictException;
import college_event_platform.exception.ForbiddenException;
import college_event_platform.exception.ResourceNotFoundException;
import college_event_platform.repository.CollegeRepository;
import college_event_platform.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final CollegeRepository collegeRepository;

    public UserService(
            UserRepository userRepository,
            CollegeRepository collegeRepository) {
        this.userRepository = userRepository;
        this.collegeRepository = collegeRepository;
    }

    @Transactional
    public User registerStudent(RegisterRequest request) {

        if (request.getRole() != null
                && !request.getRole().isBlank()
                && !"STUDENT".equalsIgnoreCase(request.getRole().trim())) {
            throw new ForbiddenException(
                    "Only student accounts can be registered publicly. Teacher organiser accounts must be provisioned by an administrator."
            );
        }

        if (request.getName() == null ||
                request.getName().isBlank() ||
                request.getEmail() == null ||
                request.getEmail().isBlank() ||
                request.getPassword() == null ||
                request.getPassword().length() < 8 ||
                request.getCollegeCode() == null ||
                request.getCollegeCode().isBlank()) {

            throw new IllegalArgumentException(
                    "Enter a valid name, email, password (at least 8 characters), and college code."
            );
        }

        String email = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("This email is already registered.");
        }

        College college = collegeRepository
                .findByCollegeCodeIgnoreCase(request.getCollegeCode().trim())
                .orElseThrow(() -> new IllegalArgumentException(
                        "Invalid college code."
                ));

        if (!college.isActive()) {
            throw new IllegalArgumentException(
                    "This college is currently inactive."
            );
        }

        User user = new User();
        user.setName(request.getName().trim());
        user.setEmail(email);
        user.setPassword(hashPassword(request.getPassword()));
        user.setRole("STUDENT");
        user.setActive(true);
        user.setMustChangePassword(false);
        user.setCollege(college);

        return userRepository.save(user);
    }

    public User login(String email, String password) {

        if (email == null || email.isBlank() ||
                password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Email and password are required.");
        }

        User user = userRepository
                .findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));

        if (!user.isAccountActive()) {
            throw new IllegalArgumentException("Your account is currently deactivated.");
        }

        if (!verifyPassword(password, user.getPassword())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }

        return user;
    }

    public UserResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        user.setName(request.getName().trim());

        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getCurrentPassword() == null || request.getCurrentPassword().isBlank()) {
                throw new IllegalArgumentException("Current password is required to set a new password.");
            }
            if (!verifyPassword(request.getCurrentPassword(), user.getPassword())) {
                throw new IllegalArgumentException("Current password is incorrect.");
            }
            if (request.getNewPassword().length() < 8) {
                throw new IllegalArgumentException("New password must be at least 8 characters.");
            }
            user.setPassword(hashPassword(request.getNewPassword()));
            user.setMustChangePassword(false);
        }

        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (!verifyPassword(request.getCurrentPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect.");
        }
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("New password and confirmation do not match.");
        }
        if (request.getNewPassword().length() < 8) {
            throw new IllegalArgumentException("New password must be at least 8 characters.");
        }
        if (verifyPassword(request.getNewPassword(), user.getPassword())) {
            throw new IllegalArgumentException("New password must be different from your current password.");
        }

        user.setPassword(hashPassword(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

    @Transactional
    public UserResponse createOrganiser(CreateOrganiserRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("This email is already registered.");
        }

        College college = collegeRepository.findById(request.getCollegeId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected college was not found."));
        if (!college.isActive()) {
            throw new IllegalArgumentException("Cannot assign a teacher to an inactive college.");
        }

        User teacher = new User();
        teacher.setName(request.getName().trim());
        teacher.setEmail(email);
        teacher.setPassword(hashPassword(request.getPassword()));
        teacher.setRole("TEACHER");
        teacher.setDepartment(request.getDepartment() != null && !request.getDepartment().isBlank()
                ? request.getDepartment().trim()
                : null);
        teacher.setActive(true);
        teacher.setMustChangePassword(true);
        teacher.setCollege(college);

        return UserResponse.from(userRepository.save(teacher));
    }

    @Transactional
    public User createAdminIfNotExists(String name, String email, String rawPassword) {
        String normalizedEmail = email.trim().toLowerCase();
        var existingOpt = userRepository.findByEmail(normalizedEmail);
        if (existingOpt.isPresent()) {
            User existing = existingOpt.get();
            if (!"ADMIN".equalsIgnoreCase(existing.getRole())) {
                throw new IllegalStateException(
                        "Cannot bootstrap ADMIN using " + normalizedEmail + " because that email already belongs to a "
                                + existing.getRole() + " account.");
            }
            return existing;
        }
        User admin = new User();
        admin.setName(name != null && !name.isBlank() ? name.trim() : "Platform Admin");
        admin.setEmail(normalizedEmail);
        admin.setPassword(hashPassword(rawPassword));
        admin.setRole("ADMIN");
        admin.setActive(true);
        admin.setMustChangePassword(false);
        return userRepository.save(admin);
    }

    public List<UserResponse> listOrganisers() {
        return userRepository.findByRoleInOrderByCreatedAtDesc(List.of("TEACHER", "ORGANISER"))
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional
    public UserResponse setUserActive(Long targetUserId, boolean active, Long actingAdminId) {
        if (targetUserId.equals(actingAdminId) && !active) {
            throw new IllegalArgumentException("You cannot deactivate your own admin account.");
        }
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        user.setActive(active);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse assignOrganiserCollege(Long organiserId, Long collegeId) {
        User user = userRepository.findById(organiserId)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher organiser not found."));
        String role = user.getRole() != null ? user.getRole().toUpperCase() : "";
        if (!"TEACHER".equals(role) && !"ORGANISER".equals(role)) {
            throw new IllegalArgumentException("Only teacher organiser accounts can be assigned to a college here.");
        }
        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ResourceNotFoundException("Selected college was not found."));
        if (!college.isActive()) {
            throw new IllegalArgumentException("Cannot assign a teacher to an inactive college.");
        }
        user.setCollege(college);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse createAdminByAdmin(CreateAdminRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new ConflictException("This email is already registered.");
        }
        User admin = new User();
        admin.setName(request.getName().trim());
        admin.setEmail(normalizedEmail);
        admin.setPassword(hashPassword(request.getPassword()));
        admin.setRole("ADMIN");
        admin.setActive(true);
        admin.setMustChangePassword(false);
        return UserResponse.from(userRepository.save(admin));
    }

    public List<UserResponse> listAdmins() {
        return userRepository.findByRoleIgnoreCaseOrderByCreatedAtDesc("ADMIN")
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    public String hashPassword(String password) {

        try {
            byte[] salt = new byte[16];
            SecureRandom random = new SecureRandom();
            random.nextBytes(salt);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(),
                    salt,
                    210000,
                    256
            );

            byte[] hash = SecretKeyFactory
                    .getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec)
                    .getEncoded();

            spec.clearPassword();

            return "PBKDF2$210000$"
                    + Base64.getEncoder().encodeToString(salt)
                    + "$"
                    + Base64.getEncoder().encodeToString(hash);

        } catch (Exception e) {
            throw new IllegalStateException("Unable to secure the password.", e);
        }
    }

    private boolean verifyPassword(String password, String storedPassword) {

        try {
            String[] parts = storedPassword.split("\\$");

            if (parts.length != 4 || !parts[0].equals("PBKDF2")) {
                return false;
            }

            int iterations = Integer.parseInt(parts[1]);
            byte[] salt = Base64.getDecoder().decode(parts[2]);
            byte[] expectedHash = Base64.getDecoder().decode(parts[3]);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(),
                    salt,
                    iterations,
                    expectedHash.length * 8
            );

            byte[] actualHash = SecretKeyFactory
                    .getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec)
                    .getEncoded();

            spec.clearPassword();

            if (actualHash.length != expectedHash.length) {
                return false;
            }

            int difference = 0;
            for (int i = 0; i < actualHash.length; i++) {
                difference |= actualHash[i] ^ expectedHash[i];
            }
            return difference == 0;

        } catch (Exception e) {
            return false;
        }
    }
}
