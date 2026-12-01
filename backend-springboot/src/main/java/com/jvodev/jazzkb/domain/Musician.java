package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class Musician extends BaseEntity {

    private String name;
    private String primaryInstrument;
    private String otherInstruments;
    /** ISO date, e.g. 1926-05-26. */
    private String birthDate;
    /** ISO date, or null while the musician is living. */
    private String deathDate;
    private String birthPlace;
    private String bio;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPrimaryInstrument() { return primaryInstrument; }
    public void setPrimaryInstrument(String primaryInstrument) { this.primaryInstrument = primaryInstrument; }
    public String getOtherInstruments() { return otherInstruments; }
    public void setOtherInstruments(String otherInstruments) { this.otherInstruments = otherInstruments; }
    public String getBirthDate() { return birthDate; }
    public void setBirthDate(String birthDate) { this.birthDate = birthDate; }
    public String getDeathDate() { return deathDate; }
    public void setDeathDate(String deathDate) { this.deathDate = deathDate; }
    public String getBirthPlace() { return birthPlace; }
    public void setBirthPlace(String birthPlace) { this.birthPlace = birthPlace; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
}
