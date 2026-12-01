package com.jvodev.jazzkb.web;

import com.jvodev.jazzkb.domain.Album;
import com.jvodev.jazzkb.domain.AlbumCredit;
import com.jvodev.jazzkb.domain.Band;
import com.jvodev.jazzkb.domain.BandMember;
import com.jvodev.jazzkb.domain.Musician;
import com.jvodev.jazzkb.domain.Performance;
import com.jvodev.jazzkb.domain.PerformanceMusician;
import com.jvodev.jazzkb.domain.Repositories.AlbumCreditRepository;
import com.jvodev.jazzkb.domain.Repositories.AlbumRepository;
import com.jvodev.jazzkb.domain.Repositories.BandMemberRepository;
import com.jvodev.jazzkb.domain.Repositories.BandRepository;
import com.jvodev.jazzkb.domain.Repositories.MusicianRepository;
import com.jvodev.jazzkb.domain.Repositories.PerformanceMusicianRepository;
import com.jvodev.jazzkb.domain.Repositories.PerformanceRepository;
import com.jvodev.jazzkb.domain.Repositories.VenueRepository;
import com.jvodev.jazzkb.domain.Venue;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoints for each table, all sharing the CRUD behaviour in {@link CrudController}. */
public final class Controllers {

    private Controllers() {}

    @RestController
    @RequestMapping("/api/musicians")
    public static class MusicianController extends CrudController<Musician> {
        public MusicianController(MusicianRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/bands")
    public static class BandController extends CrudController<Band> {
        public BandController(BandRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/albums")
    public static class AlbumController extends CrudController<Album> {
        public AlbumController(AlbumRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/venues")
    public static class VenueController extends CrudController<Venue> {
        public VenueController(VenueRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/performances")
    public static class PerformanceController extends CrudController<Performance> {
        public PerformanceController(PerformanceRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/band-members")
    public static class BandMemberController extends CrudController<BandMember> {
        public BandMemberController(BandMemberRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/album-credits")
    public static class AlbumCreditController extends CrudController<AlbumCredit> {
        public AlbumCreditController(AlbumCreditRepository repository) { super(repository); }
    }

    @RestController
    @RequestMapping("/api/performance-musicians")
    public static class PerformanceMusicianController extends CrudController<PerformanceMusician> {
        public PerformanceMusicianController(PerformanceMusicianRepository repository) { super(repository); }
    }
}
