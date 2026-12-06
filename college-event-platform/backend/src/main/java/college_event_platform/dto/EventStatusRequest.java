package college_event_platform.dto;

import jakarta.validation.constraints.NotBlank;

public class EventStatusRequest {

    @NotBlank(message = "Status is required.")
    private String status;

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
