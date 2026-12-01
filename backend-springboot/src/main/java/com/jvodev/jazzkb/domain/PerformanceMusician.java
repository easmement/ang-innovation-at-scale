package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class PerformanceMusician extends BaseEntity {

    private Long performanceId;
    private Long musicianId;
    private String instrument;

    public Long getPerformanceId() { return performanceId; }
    public void setPerformanceId(Long performanceId) { this.performanceId = performanceId; }
    public Long getMusicianId() { return musicianId; }
    public void setMusicianId(Long musicianId) { this.musicianId = musicianId; }
    public String getInstrument() { return instrument; }
    public void setInstrument(String instrument) { this.instrument = instrument; }
}
