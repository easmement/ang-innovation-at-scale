package com.jvodev.jazzkb.graph;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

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
import com.jvodev.jazzkb.graph.GraphDto.Edge;
import com.jvodev.jazzkb.graph.GraphDto.Graph;
import com.jvodev.jazzkb.graph.GraphDto.Node;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Graph building with incomplete data: missing optional fields, and link rows that point at ids
 * which do not exist (the API accepts these when foreign keys are off, e.g. in another database).
 * Id 99 is never a real row.
 */
class GraphServiceEdgeCaseTest {

    private static final long MISSING = 99L;

    private Graph graph;

    @BeforeEach
    void buildGraph() {
        // m1 has no dates; m2 is living; m3 has both dates.
        Musician m1 = musician(1, "No Dates", null, null);
        Musician m2 = musician(2, "Living", "1950-01-01", null);
        Musician m3 = musician(3, "Late", "1930-01-01", "2000-02-02");

        Band noYears = band(1, "No Years", null, null);
        Band openEnded = band(2, "Open Ended", 1960, null);
        Band unknownStart = band(3, "   ", null, 1970); // a blank name adds no "played with" reason
        unknownStart.setStyle("bebop");

        Album bare = album(1, null, null, null, null);
        Album uncreditedLeader = album(2, "Label", "1999-05-05", MISSING, 1L);
        Album missingLeader = album(3, "Label", "2001", null, MISSING);
        Album creditedLeader = album(4, null, "1980", 2L, 2L);

        Venue festival = venue(1, Venue.Kind.FESTIVAL, null);
        Venue club = venue(2, Venue.Kind.VENUE, "Paris");

        List<BandMember> members = List.of(
                member(noYears, 1, null, null),
                member(noYears, 2, 1950, 1955),
                member(noYears, 3, 1960, 1965),   // after m2 left: no link through this band
                member(openEnded, 1, 1970, 1975),
                member(openEnded, 2, 1960, 1965), // before m1 joined: no link
                member(openEnded, 3, null, null), // unknown years overlap everyone
                member(openEnded, MISSING, 1960, 1961),
                member(unknownStart, 1, null, null),
                member(unknownStart, 2, null, null),
                memberOf(MISSING, 1, 1960, 1961));

        List<AlbumCredit> credits = List.of(
                credit(4, 2, "piano"),
                credit(4, 3, "   "),
                credit(4, MISSING, "drums"),
                credit(4, 2, "organ"),            // same musician twice on one album
                credit(MISSING, 1, "bass"));

        Performance withBand = performance(1, 1, "2000-01-01", 1L);
        Performance noBand = performance(2, 2, "2001", null);
        Performance missingVenue = performance(3, MISSING, "2002", null);
        Performance missingBand = performance(4, 2, "2003", MISSING);

        List<PerformanceMusician> lineups = List.of(
                lineup(1, 1), lineup(1, 2), lineup(1, MISSING),
                lineup(3, 1),
                lineup(MISSING, 1));

        graph = service(List.of(m1, m2, m3), List.of(noYears, openEnded, unknownStart),
                List.of(bare, uncreditedLeader, missingLeader, creditedLeader), List.of(festival, club),
                members, credits, List.of(withBand, noBand, missingVenue, missingBand), lineups).build();
    }

    @Test
    void subtitlesHandleMissingValues() {
        assertThat(node("musician:1").subtitle()).isEqualTo("piano · ?–");
        assertThat(node("musician:2").subtitle()).isEqualTo("piano · 1950–");
        assertThat(node("musician:3").subtitle()).isEqualTo("piano · 1930–2000");
        assertThat(node("band:1").subtitle()).isNull();
        assertThat(node("band:2").subtitle()).isEqualTo("1960–");
        assertThat(node("band:3").subtitle()).isEqualTo("bebop · ?–1970");
        assertThat(node("album:1").subtitle()).isNull();
        assertThat(node("album:2").subtitle()).isEqualTo("Label · 1999");
        assertThat(node("venue:1").subtitle()).isEqualTo("Festival");
        assertThat(node("venue:2").subtitle()).isEqualTo("Venue · Paris");
    }

    @Test
    void performanceAtAMissingVenueIsListedWithoutAVenueName() {
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> performances = (List<Map<String, Object>>) node("musician:1").properties().get("performances");
        assertThat(performances).extracting(p -> p.get("date")).containsExactly("2000-01-01", "2002");
        assertThat(performances.get(1)).doesNotContainKey("venue");
    }

    @Test
    void linksToMissingRowsAreSkipped() {
        assertThat(graph.edges()).allSatisfy(e -> {
            assertThat(e.source()).doesNotEndWith(":" + MISSING);
            assertThat(e.target()).doesNotEndWith(":" + MISSING);
        });
        assertThat(graph.edges()).noneMatch(e -> e.target().equals("venue:2") && e.source().startsWith("band:"));
    }

    @Test
    void albumLeaderLinksOnlyWhenNotAlreadyCredited() {
        assertThat(edge("musician:1", "album:2", "RECORDED_ON").labels()).containsExactly("leader");
        assertThat(edge("musician:2", "album:4", "RECORDED_ON").labels())
                .containsExactly("leader · organ", "leader · piano");
        // A blank instrument adds no label.
        assertThat(edge("musician:3", "album:4", "RECORDED_ON").labels()).isEmpty();
        assertThat(graph.edges()).noneMatch(e -> e.target().equals("album:3"));
    }

    @Test
    void bandMatesLinkOnlyWhenTheirYearsOverlap() {
        assertThat(edge("musician:1", "musician:2", "PLAYED_WITH").labels())
                .containsExactly("No Years", "Venue 1 2000-01-01");
        assertThat(edge("musician:1", "musician:3", "PLAYED_WITH").labels()).containsExactly("No Years", "Open Ended");
        assertThat(edge("musician:2", "musician:3", "PLAYED_WITH").labels()).containsExactly("Album 4", "Open Ended");
        assertThat(graph.edges()).noneMatch(e -> e.source().equals(e.target()));
    }

    @Test
    void bandAndMusicianPerformancesLinkToTheVenue() {
        assertThat(edge("band:1", "venue:1", "PERFORMED_AT").labels()).containsExactly("2000-01-01");
        assertThat(edge("musician:2", "venue:1", "PERFORMED_AT").labels()).containsExactly("2000-01-01");
    }

    private Node node(String id) {
        return graph.nodes().stream().filter(n -> n.id().equals(id)).findFirst().orElseThrow();
    }

    private Edge edge(String source, String target, String type) {
        Optional<Edge> edge = graph.edges().stream()
                .filter(e -> e.source().equals(source) && e.target().equals(target) && e.type().equals(type))
                .findFirst();
        assertThat(edge).as("%s -> %s %s", source, target, type).isPresent();
        return edge.get();
    }

    // ---- builders ----

    private static GraphService service(List<Musician> musicians, List<Band> bands, List<Album> albums,
                                        List<Venue> venues, List<BandMember> members, List<AlbumCredit> credits,
                                        List<Performance> performances, List<PerformanceMusician> lineups) {
        MusicianRepository musicianRepo = mock(MusicianRepository.class);
        BandRepository bandRepo = mock(BandRepository.class);
        AlbumRepository albumRepo = mock(AlbumRepository.class);
        VenueRepository venueRepo = mock(VenueRepository.class);
        BandMemberRepository memberRepo = mock(BandMemberRepository.class);
        AlbumCreditRepository creditRepo = mock(AlbumCreditRepository.class);
        PerformanceRepository performanceRepo = mock(PerformanceRepository.class);
        PerformanceMusicianRepository lineupRepo = mock(PerformanceMusicianRepository.class);
        when(musicianRepo.findAll()).thenReturn(musicians);
        when(bandRepo.findAll()).thenReturn(bands);
        when(albumRepo.findAll()).thenReturn(albums);
        when(venueRepo.findAll()).thenReturn(venues);
        when(memberRepo.findAll()).thenReturn(members);
        when(creditRepo.findAll()).thenReturn(credits);
        when(performanceRepo.findAll()).thenReturn(performances);
        when(lineupRepo.findAll()).thenReturn(lineups);
        return new GraphService(musicianRepo, bandRepo, albumRepo, venueRepo, memberRepo, creditRepo,
                performanceRepo, lineupRepo);
    }

    private static Musician musician(long id, String name, String born, String died) {
        Musician m = new Musician();
        m.setId(id);
        m.setName(name);
        m.setPrimaryInstrument("piano");
        m.setBirthDate(born);
        m.setDeathDate(died);
        return m;
    }

    private static Band band(long id, String name, Integer formed, Integer disbanded) {
        Band b = new Band();
        b.setId(id);
        b.setName(name);
        b.setFormedYear(formed);
        b.setDisbandedYear(disbanded);
        return b;
    }

    private static Album album(long id, String label, String released, Long bandId, Long leaderId) {
        Album a = new Album();
        a.setId(id);
        a.setTitle("Album " + id);
        a.setLabel(label);
        a.setReleaseDate(released);
        a.setBandId(bandId);
        a.setLeaderMusicianId(leaderId);
        return a;
    }

    private static Venue venue(long id, Venue.Kind kind, String city) {
        Venue v = new Venue();
        v.setId(id);
        v.setName("Venue " + id);
        v.setKind(kind);
        v.setCity(city);
        return v;
    }

    private static BandMember member(Band band, long musicianId, Integer start, Integer end) {
        return memberOf(band.getId(), musicianId, start, end);
    }

    private static BandMember memberOf(long bandId, long musicianId, Integer start, Integer end) {
        BandMember bm = new BandMember();
        bm.setBandId(bandId);
        bm.setMusicianId(musicianId);
        bm.setStartYear(start);
        bm.setEndYear(end);
        return bm;
    }

    private static AlbumCredit credit(long albumId, long musicianId, String instrument) {
        AlbumCredit c = new AlbumCredit();
        c.setAlbumId(albumId);
        c.setMusicianId(musicianId);
        c.setInstrument(instrument);
        return c;
    }

    private static Performance performance(long id, long venueId, String date, Long bandId) {
        Performance p = new Performance();
        p.setId(id);
        p.setVenueId(venueId);
        p.setPerformanceDate(date);
        p.setBandId(bandId);
        return p;
    }

    private static PerformanceMusician lineup(long performanceId, long musicianId) {
        PerformanceMusician pm = new PerformanceMusician();
        pm.setPerformanceId(performanceId);
        pm.setMusicianId(musicianId);
        return pm;
    }
}
