package com.jvodev.jazzkb.graph;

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
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds the card-and-link network shown by the frontend: one node per musician, band,
 * album and venue, and one edge per relationship between them. Musician-to-musician
 * "played with" edges are derived from shared bands (with overlapping years), albums
 * and performances.
 */
@Service
public class GraphService {

    private final MusicianRepository musicians;
    private final BandRepository bands;
    private final AlbumRepository albums;
    private final VenueRepository venues;
    private final BandMemberRepository bandMembers;
    private final AlbumCreditRepository albumCredits;
    private final PerformanceRepository performances;
    private final PerformanceMusicianRepository performanceMusicians;

    public GraphService(MusicianRepository musicians, BandRepository bands, AlbumRepository albums,
                        VenueRepository venues, BandMemberRepository bandMembers,
                        AlbumCreditRepository albumCredits, PerformanceRepository performances,
                        PerformanceMusicianRepository performanceMusicians) {
        this.musicians = musicians;
        this.bands = bands;
        this.albums = albums;
        this.venues = venues;
        this.bandMembers = bandMembers;
        this.albumCredits = albumCredits;
        this.performances = performances;
        this.performanceMusicians = performanceMusicians;
    }

    @Transactional(readOnly = true)
    public Graph build() {
        Map<Long, Musician> musicianById = byId(musicians.findAll(), Musician::getId);
        Map<Long, Band> bandById = byId(bands.findAll(), Band::getId);
        Map<Long, Album> albumById = byId(albums.findAll(), Album::getId);
        Map<Long, Venue> venueById = byId(venues.findAll(), Venue::getId);
        Map<Long, Performance> performanceById = byId(
                performances.findAll().stream()
                        .sorted(Comparator.comparing(Performance::getPerformanceDate))
                        .toList(),
                Performance::getId);
        List<BandMember> memberships = bandMembers.findAll();
        List<AlbumCredit> credits = albumCredits.findAll();
        List<PerformanceMusician> lineups = performanceMusicians.findAll();

        // Performance dates per musician and per venue, shown on the cards.
        Map<Long, List<Map<String, Object>>> musicianPerformances = new LinkedHashMap<>();
        Map<Long, Set<Long>> lineupByPerformance = new LinkedHashMap<>();
        for (PerformanceMusician pm : lineups) {
            lineupByPerformance.computeIfAbsent(pm.getPerformanceId(), k -> new LinkedHashSet<>())
                    .add(pm.getMusicianId());
        }
        for (Performance p : performanceById.values()) {
            for (Long musicianId : lineupByPerformance.getOrDefault(p.getId(), Set.of())) {
                Venue venue = venueById.get(p.getVenueId());
                musicianPerformances.computeIfAbsent(musicianId, k -> new ArrayList<>())
                        .add(performanceSummary(p, venue == null ? null : venue.getName()));
            }
        }

        List<Node> nodes = new ArrayList<>();
        musicianById.values().forEach(m -> nodes.add(musicianNode(m,
                musicianPerformances.getOrDefault(m.getId(), List.of()))));
        bandById.values().forEach(b -> nodes.add(bandNode(b)));
        albumById.values().forEach(a -> nodes.add(albumNode(a)));
        venueById.values().forEach(v -> nodes.add(venueNode(v, performanceById.values().stream()
                .filter(p -> Objects.equals(p.getVenueId(), v.getId()))
                .map(p -> performanceSummary(p, null))
                .toList())));

        EdgeCollector edges = new EdgeCollector();

        for (BandMember bm : memberships) {
            if (!musicianById.containsKey(bm.getMusicianId()) || !bandById.containsKey(bm.getBandId())) continue;
            edges.add(Node.id("musician", bm.getMusicianId()), Node.id("band", bm.getBandId()), "MEMBER_OF",
                    joinNonBlank(" · ", years(bm.getStartYear(), bm.getEndYear()), bm.getRole()));
        }

        for (AlbumCredit c : credits) {
            if (!musicianById.containsKey(c.getMusicianId()) || !albumById.containsKey(c.getAlbumId())) continue;
            Album album = albumById.get(c.getAlbumId());
            boolean leader = Objects.equals(album.getLeaderMusicianId(), c.getMusicianId());
            edges.add(Node.id("musician", c.getMusicianId()), Node.id("album", c.getAlbumId()), "RECORDED_ON",
                    joinNonBlank(" · ", leader ? "leader" : null, c.getInstrument()));
        }
        for (Album a : albumById.values()) {
            if (a.getBandId() != null && bandById.containsKey(a.getBandId())) {
                edges.add(Node.id("band", a.getBandId()), Node.id("album", a.getId()), "RELEASED", null);
            }
            boolean leaderCredited = credits.stream().anyMatch(c ->
                    Objects.equals(c.getAlbumId(), a.getId()) && Objects.equals(c.getMusicianId(), a.getLeaderMusicianId()));
            if (a.getLeaderMusicianId() != null && !leaderCredited && musicianById.containsKey(a.getLeaderMusicianId())) {
                edges.add(Node.id("musician", a.getLeaderMusicianId()), Node.id("album", a.getId()),
                        "RECORDED_ON", "leader");
            }
        }

        for (Performance p : performanceById.values()) {
            if (!venueById.containsKey(p.getVenueId())) continue;
            String venueNode = Node.id("venue", p.getVenueId());
            if (p.getBandId() != null && bandById.containsKey(p.getBandId())) {
                edges.add(Node.id("band", p.getBandId()), venueNode, "PERFORMED_AT", p.getPerformanceDate());
            }
            for (Long musicianId : lineupByPerformance.getOrDefault(p.getId(), Set.of())) {
                if (musicianById.containsKey(musicianId)) {
                    edges.add(Node.id("musician", musicianId), venueNode, "PERFORMED_AT", p.getPerformanceDate());
                }
            }
        }

        addPlayedWithEdges(edges, musicianById, bandById, albumById, venueById, performanceById,
                memberships, credits, lineupByPerformance);

        return new Graph(nodes, edges.toList());
    }

    private void addPlayedWithEdges(EdgeCollector edges, Map<Long, Musician> musicianById,
                                    Map<Long, Band> bandById, Map<Long, Album> albumById,
                                    Map<Long, Venue> venueById, Map<Long, Performance> performanceById,
                                    List<BandMember> memberships, List<AlbumCredit> credits,
                                    Map<Long, Set<Long>> lineupByPerformance) {
        // Band-mates count only if their years in the band overlap.
        Map<Long, List<BandMember>> membersByBand = memberships.stream()
                .collect(Collectors.groupingBy(BandMember::getBandId, LinkedHashMap::new, Collectors.toList()));
        membersByBand.forEach((bandId, members) -> {
            Band band = bandById.get(bandId);
            if (band == null) return;
            for (int i = 0; i < members.size(); i++) {
                for (int j = i + 1; j < members.size(); j++) {
                    if (overlaps(members.get(i), members.get(j))) {
                        addPlayedWith(edges, musicianById, members.get(i).getMusicianId(),
                                members.get(j).getMusicianId(), band.getName());
                    }
                }
            }
        });

        Map<Long, List<Long>> musiciansByAlbum = credits.stream()
                .collect(Collectors.groupingBy(AlbumCredit::getAlbumId, LinkedHashMap::new,
                        Collectors.mapping(AlbumCredit::getMusicianId, Collectors.toList())));
        musiciansByAlbum.forEach((albumId, ids) -> {
            Album album = albumById.get(albumId);
            if (album != null) addPairs(edges, musicianById, ids, album.getTitle());
        });

        lineupByPerformance.forEach((performanceId, ids) -> {
            Performance p = performanceById.get(performanceId);
            if (p == null) return;
            Venue venue = venueById.get(p.getVenueId());
            String where = venue == null ? "" : venue.getName() + " ";
            addPairs(edges, musicianById, List.copyOf(ids), where + p.getPerformanceDate());
        });
    }

    private void addPairs(EdgeCollector edges, Map<Long, Musician> musicianById, List<Long> ids, String reason) {
        for (int i = 0; i < ids.size(); i++) {
            for (int j = i + 1; j < ids.size(); j++) {
                addPlayedWith(edges, musicianById, ids.get(i), ids.get(j), reason);
            }
        }
    }

    private void addPlayedWith(EdgeCollector edges, Map<Long, Musician> musicianById,
                               Long a, Long b, String reason) {
        if (Objects.equals(a, b) || !musicianById.containsKey(a) || !musicianById.containsKey(b)) return;
        // Undirected: always store the lower id as the source so each pair gets one edge.
        long lo = Math.min(a, b);
        long hi = Math.max(a, b);
        edges.add(Node.id("musician", lo), Node.id("musician", hi), "PLAYED_WITH", reason);
    }

    private static boolean overlaps(BandMember x, BandMember y) {
        int xStart = x.getStartYear() == null ? Integer.MIN_VALUE : x.getStartYear();
        int xEnd = x.getEndYear() == null ? Integer.MAX_VALUE : x.getEndYear();
        int yStart = y.getStartYear() == null ? Integer.MIN_VALUE : y.getStartYear();
        int yEnd = y.getEndYear() == null ? Integer.MAX_VALUE : y.getEndYear();
        return xStart <= yEnd && yStart <= xEnd;
    }

    private static Node musicianNode(Musician m, List<Map<String, Object>> performanceDates) {
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("primaryInstrument", m.getPrimaryInstrument());
        props.put("otherInstruments", m.getOtherInstruments());
        props.put("birthDate", m.getBirthDate());
        props.put("deathDate", m.getDeathDate());
        props.put("birthPlace", m.getBirthPlace());
        props.put("bio", m.getBio());
        props.put("performances", performanceDates);
        String lifespan = (m.getBirthDate() == null ? "?" : m.getBirthDate().substring(0, 4))
                + "–" + (m.getDeathDate() == null ? "" : m.getDeathDate().substring(0, 4));
        return new Node(Node.id("musician", m.getId()), "musician", m.getName(),
                m.getPrimaryInstrument() + " · " + lifespan, props);
    }

    private static Node bandNode(Band b) {
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("formedYear", b.getFormedYear());
        props.put("disbandedYear", b.getDisbandedYear());
        props.put("style", b.getStyle());
        props.put("origin", b.getOrigin());
        props.put("description", b.getDescription());
        return new Node(Node.id("band", b.getId()), "band", b.getName(),
                joinNonBlank(" · ", b.getStyle(), years(b.getFormedYear(), b.getDisbandedYear())), props);
    }

    private static Node albumNode(Album a) {
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("releaseDate", a.getReleaseDate());
        props.put("recorded", a.getRecorded());
        props.put("label", a.getLabel());
        props.put("description", a.getDescription());
        return new Node(Node.id("album", a.getId()), "album", a.getTitle(),
                joinNonBlank(" · ", a.getLabel(), a.getReleaseDate() == null ? null : a.getReleaseDate().substring(0, 4)),
                props);
    }

    private static Node venueNode(Venue v, List<Map<String, Object>> performanceDates) {
        Map<String, Object> props = new LinkedHashMap<>();
        props.put("kind", v.getKind());
        props.put("city", v.getCity());
        props.put("country", v.getCountry());
        props.put("foundedYear", v.getFoundedYear());
        props.put("description", v.getDescription());
        props.put("performances", performanceDates);
        String kind = v.getKind() == Venue.Kind.FESTIVAL ? "Festival" : "Venue";
        return new Node(Node.id("venue", v.getId()), "venue", v.getName(),
                joinNonBlank(" · ", kind, v.getCity()), props);
    }

    private static Map<String, Object> performanceSummary(Performance p, String venueName) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("date", p.getPerformanceDate());
        summary.put("title", p.getTitle());
        if (venueName != null) summary.put("venue", venueName);
        return summary;
    }

    private static String years(Integer start, Integer end) {
        if (start == null && end == null) return null;
        return (start == null ? "?" : start.toString()) + "–" + (end == null ? "" : end.toString());
    }

    private static String joinNonBlank(String sep, String... parts) {
        String joined = java.util.Arrays.stream(parts)
                .filter(s -> s != null && !s.isBlank())
                .collect(Collectors.joining(sep));
        return joined.isEmpty() ? null : joined;
    }

    private static <T> Map<Long, T> byId(List<T> items, Function<T, Long> id) {
        Map<Long, T> map = new LinkedHashMap<>();
        items.forEach(item -> map.put(id.apply(item), item));
        return map;
    }

    /** Merges repeated source/target/type triples into one edge whose label lists every reason. */
    private static final class EdgeCollector {
        private final Map<String, Set<String>> labels = new LinkedHashMap<>();

        void add(String source, String target, String type, String label) {
            Set<String> set = labels.computeIfAbsent(source + "|" + target + "|" + type, k -> new TreeSet<>());
            if (label != null && !label.isBlank()) set.add(label);
        }

        List<Edge> toList() {
            List<Edge> list = new ArrayList<>();
            labels.forEach((key, reasons) -> {
                String[] parts = key.split("\\|");
                list.add(new Edge(parts[0] + "->" + parts[1] + ":" + parts[2], parts[0], parts[1], parts[2],
                        List.copyOf(reasons)));
            });
            return list;
        }
    }
}
