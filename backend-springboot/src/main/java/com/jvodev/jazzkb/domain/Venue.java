package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/** A jazz festival or a well-known venue. */
@Entity
public class Venue extends BaseEntity {

    public enum Kind { FESTIVAL, VENUE }

    private String name;
    @Enumerated(EnumType.STRING)
    private Kind kind;
    private String city;
    private String country;
    private Integer foundedYear;
    private String description;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Kind getKind() { return kind; }
    public void setKind(Kind kind) { this.kind = kind; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public Integer getFoundedYear() { return foundedYear; }
    public void setFoundedYear(Integer foundedYear) { this.foundedYear = foundedYear; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
