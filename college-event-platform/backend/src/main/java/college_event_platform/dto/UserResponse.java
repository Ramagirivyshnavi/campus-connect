package college_event_platform.dto;

import college_event_platform.entity.College;
import college_event_platform.entity.User;

import java.time.LocalDateTime;

public class UserResponse {
    private Long id;
    private String name;
    private String email;
    private String role;
    private String department;
    private boolean active;
    private boolean mustChangePassword;
    private Long collegeId;
    private String collegeName;
    private LocalDateTime createdAt;

    public static UserResponse from(User user) {
        UserResponse dto = new UserResponse();
        dto.id = user.getId();
        dto.name = user.getName();
        dto.email = user.getEmail();
        dto.role = user.getRole();
        dto.department = user.getDepartment();
        dto.active = user.isAccountActive();
        dto.mustChangePassword = user.isPasswordChangeRequired();
        dto.createdAt = user.getCreatedAt();
        College college = user.getCollege();
        if (college != null) {
            dto.collegeId = college.getId();
            dto.collegeName = college.getName();
        }
        return dto;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }

    public String getDepartment() {
        return department;
    }

    public boolean isActive() {
        return active;
    }

    public boolean isMustChangePassword() {
        return mustChangePassword;
    }

    public Long getCollegeId() {
        return collegeId;
    }

    public String getCollegeName() {
        return collegeName;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
