package college_event_platform.dto;

import college_event_platform.entity.College;

public class CollegeResponse {
    private Long id;
    private String name;
    private String collegeCode;
    private String location;
    private boolean active;
    private long userCount;
    private long eventCount;

    public static CollegeResponse publicView(College college) {
        CollegeResponse dto = new CollegeResponse();
        dto.id = college.getId();
        dto.name = college.getName();
        dto.location = college.getLocation();
        dto.active = college.isActive();
        return dto;
    }

    public static CollegeResponse adminView(College college, long userCount, long eventCount) {
        CollegeResponse dto = publicView(college);
        dto.collegeCode = college.getCollegeCode();
        dto.userCount = userCount;
        dto.eventCount = eventCount;
        return dto;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getCollegeCode() {
        return collegeCode;
    }

    public String getLocation() {
        return location;
    }

    public boolean isActive() {
        return active;
    }

    public long getUserCount() {
        return userCount;
    }

    public long getEventCount() {
        return eventCount;
    }
}
