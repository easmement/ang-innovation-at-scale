package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class AlbumCredit extends BaseEntity {

    private Long albumId;
    private Long musicianId;
    private String instrument;

    public Long getAlbumId() { return albumId; }
    public void setAlbumId(Long albumId) { this.albumId = albumId; }
    public Long getMusicianId() { return musicianId; }
    public void setMusicianId(Long musicianId) { this.musicianId = musicianId; }
    public String getInstrument() { return instrument; }
    public void setInstrument(String instrument) { this.instrument = instrument; }
}
