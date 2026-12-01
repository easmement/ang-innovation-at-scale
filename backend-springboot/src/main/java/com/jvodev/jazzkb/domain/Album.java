package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class Album extends BaseEntity {

    private String title;
    /** ISO date or partial date (YYYY-MM, YYYY). */
    private String releaseDate;
    /** Free text describing when/where it was recorded. */
    private String recorded;
    private String label;
    private Long bandId;
    private Long leaderMusicianId;
    private String description;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getReleaseDate() { return releaseDate; }
    public void setReleaseDate(String releaseDate) { this.releaseDate = releaseDate; }
    public String getRecorded() { return recorded; }
    public void setRecorded(String recorded) { this.recorded = recorded; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public Long getBandId() { return bandId; }
    public void setBandId(Long bandId) { this.bandId = bandId; }
    public Long getLeaderMusicianId() { return leaderMusicianId; }
    public void setLeaderMusicianId(Long leaderMusicianId) { this.leaderMusicianId = leaderMusicianId; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
