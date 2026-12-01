package com.jvodev.jazzkb.domain;

import jakarta.persistence.Entity;

@Entity
public class Band extends BaseEntity {

    private String name;
    private Integer formedYear;
    private Integer disbandedYear;
    private String style;
    private String origin;
    private String description;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Integer getFormedYear() { return formedYear; }
    public void setFormedYear(Integer formedYear) { this.formedYear = formedYear; }
    public Integer getDisbandedYear() { return disbandedYear; }
    public void setDisbandedYear(Integer disbandedYear) { this.disbandedYear = disbandedYear; }
    public String getStyle() { return style; }
    public void setStyle(String style) { this.style = style; }
    public String getOrigin() { return origin; }
    public void setOrigin(String origin) { this.origin = origin; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
