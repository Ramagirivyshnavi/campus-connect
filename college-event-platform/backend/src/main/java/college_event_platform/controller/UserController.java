package college_event_platform.controller;

import college_event_platform.dto.ChangePasswordRequest;
import college_event_platform.dto.LoginRequest;
import college_event_platform.dto.RegisterRequest;
import college_event_platform.dto.UpdateProfileRequest;
import college_event_platform.dto.UserResponse;
import college_event_platform.entity.User;
import college_event_platform.exception.ForbiddenException;
import college_event_platform.security.AuthenticatedUser;
import college_event_platform.security.JwtService;
import college_event_platform.security.TokenBlacklistService;
import college_event_platform.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;

    public UserController(
            UserService userService,
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> registerStudent(
            @Valid @RequestBody RegisterRequest request) {

        User user = userService.registerStudent(request);
        String token = jwtService.generateToken(user);

        Map<String, Object> response = buildAuthPayload("Student registered successfully", user, token);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest request) {

        try {
            User user = userService.login(request.getEmail(), request.getPassword());
            validatePortalAccess(request.getPortal(), user);
            String token = jwtService.generateToken(user);

            Map<String, Object> response = buildAuthPayload("Login successful", user, token);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            Map<String, Object> error = new LinkedHashMap<>();
            error.put("error", e.getMessage());
            error.put("message", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error);
        }
    }

    private void validatePortalAccess(String portal, User user) {
        if (portal == null || portal.isBlank()) {
            return;
        }
        String normalizedPortal = portal.trim().toUpperCase();
        String role = user.getRole() != null ? user.getRole().toUpperCase() : "";

        if ("TEACHER".equals(normalizedPortal) || "ORGANISER".equals(normalizedPortal)) {
            if (!"TEACHER".equals(role) && !"ORGANISER".equals(role)) {
                throw new ForbiddenException(
                        "Only authorised teacher accounts can sign in to the Teacher / Organiser portal.");
            }
        } else if ("ADMIN".equals(normalizedPortal)) {
            if (!"ADMIN".equals(role)) {
                throw new ForbiddenException(
                        "Administrator credentials are required for the Admin portal.");
            }
        } else if ("STUDENT".equals(normalizedPortal)) {
            if (!"STUDENT".equals(role)) {
                throw new ForbiddenException(
                        "Please use the Teacher / Organiser or Admin login option for your account.");
            }
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            jwtService.parseAndValidate(token).ifPresent(claims ->
                    tokenBlacklistService.revokeToken(claims.jti(), claims.expiresAt()));
        }
        return ResponseEntity.ok(Map.of("message", "Logged out successfully."));
    }

    @GetMapping("/me")
    public ResponseEntity<UserResponse> getProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userService.getProfile(currentUser.getId()));
    }

    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateProfile(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(userService.updateProfile(currentUser.getId(), request));
    }

    @PutMapping("/me/password")
    public ResponseEntity<Map<String, String>> changePassword(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(currentUser.getId(), request);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully."));
    }

    private Map<String, Object> buildAuthPayload(String message, User user, String token) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", message);
        response.put("token", token);
        response.put("id", user.getId());
        response.put("name", user.getName());
        response.put("email", user.getEmail());
        response.put("role", user.getRole());
        response.put("department", user.getDepartment());
        response.put("mustChangePassword", user.isPasswordChangeRequired());
        if (user.getCollege() != null) {
            response.put("collegeId", user.getCollege().getId());
            response.put("collegeName", user.getCollege().getName());
        }
        return response;
    }
}
