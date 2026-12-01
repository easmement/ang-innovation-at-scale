package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

/** A dated performance at a festival or venue, optionally by a named band. */
@Entity
public class Performance extends BaseEntity {

    private Long venueId;
    /** ISO date or partial date (YYYY-MM) for residencies. */
    private String performanceDate;
    private String title;
    private Long bandId;
    private String notes;

    public Long getVenueId() { return venueId; }
    public void setVenueId(Long venueId) { this.venueId = venueId; }
    public String getPerformanceDate() { return performanceDate; }
    public void setPerformanceDate(String performanceDate) { this.performanceDate = performanceDate; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Long getBandId() { return bandId; }
    public void setBandId(Long bandId) { this.bandId = bandId; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
