package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class BandMember extends BaseEntity {

    private Long bandId;
    private Long musicianId;
    private String role;
    private Integer startYear;
    private Integer endYear;

    public Long getBandId() { return bandId; }
    public void setBandId(Long bandId) { this.bandId = bandId; }
    public Long getMusicianId() { return musicianId; }
    public void setMusicianId(Long musicianId) { this.musicianId = musicianId; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public Integer getStartYear() { return startYear; }
    public void setStartYear(Integer startYear) { this.startYear = startYear; }
    public Integer getEndYear() { return endYear; }
    public void setEndYear(Integer endYear) { this.endYear = endYear; }
}
