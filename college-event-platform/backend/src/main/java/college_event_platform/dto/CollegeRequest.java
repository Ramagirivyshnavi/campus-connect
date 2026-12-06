package college_event_platform.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class CollegeRequest {

    @NotBlank(message = "College name is required.")
    @Size(max = 180, message = "College name must be 180 characters or fewer.")
    private String name;

    @Size(max = 40, message = "College code must be 40 characters or fewer.")
    @Pattern(
            regexp = "^$|^[A-Za-z0-9_-]{3,40}$",
            message = "College code must be 3-40 letters, numbers, hyphens, or underscores."
    )
    private String collegeCode;

    @Size(max = 180, message = "Location must be 180 characters or fewer.")
    private String location;

    private Boolean active = true;

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCollegeCode() {
        return collegeCode;
    }

    public void setCollegeCode(String collegeCode) {
        this.collegeCode = collegeCode;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }
}
