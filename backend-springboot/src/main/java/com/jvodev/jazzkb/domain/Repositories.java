package com.jvodev.jazzkb.domain;

import org.springframework.data.jpa.repository.JpaRepository;

/** Spring Data repositories, one per table. */
public final class Repositories {

    private Repositories() {}

    public interface MusicianRepository extends JpaRepository<Musician, Long> {}
    public interface BandRepository extends JpaRepository<Band, Long> {}
    public interface AlbumRepository extends JpaRepository<Album, Long> {}
    public interface VenueRepository extends JpaRepository<Venue, Long> {}
    public interface BandMemberRepository extends JpaRepository<BandMember, Long> {}
    public interface AlbumCreditRepository extends JpaRepository<AlbumCredit, Long> {}
    public interface PerformanceRepository extends JpaRepository<Performance, Long> {}
    public interface PerformanceMusicianRepository extends JpaRepository<PerformanceMusician, Long> {}
}
