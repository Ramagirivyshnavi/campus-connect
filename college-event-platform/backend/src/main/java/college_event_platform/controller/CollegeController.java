package college_event_platform.controller;

import college_event_platform.dto.CollegeRequest;
import college_event_platform.dto.CollegeResponse;
import college_event_platform.service.CollegeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/colleges")
public class CollegeController {

    private final CollegeService collegeService;

    public CollegeController(CollegeService collegeService) {
        this.collegeService = collegeService;
    }

    @GetMapping("/public")
    public List<CollegeResponse> getPublicColleges() {
        return collegeService.getPublicActiveColleges();
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<CollegeResponse> getAllColleges() {
        return collegeService.getAllCollegesForAdmin();
    }

    @GetMapping("/generate-code")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, String> generateCode(@RequestParam(required = false) String name) {
        return Map.of("collegeCode", collegeService.generateUniqueCollegeCode(name));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CollegeResponse> createCollege(@Valid @RequestBody CollegeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(collegeService.createCollege(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CollegeResponse> updateCollege(
            @PathVariable Long id,
            @Valid @RequestBody CollegeRequest request) {
        return ResponseEntity.ok(collegeService.updateCollege(id, request));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CollegeResponse> updateCollegeStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Boolean> body) {
        boolean active = body != null && Boolean.TRUE.equals(body.get("active"));
        return ResponseEntity.ok(collegeService.setCollegeActive(id, active));
    }
}
