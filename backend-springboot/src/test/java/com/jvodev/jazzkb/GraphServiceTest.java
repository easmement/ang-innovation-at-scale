package com.jvodev.jazzkb;

import static org.assertj.core.api.Assertions.assertThat;

import com.jvodev.jazzkb.graph.GraphDto.Edge;
import com.jvodev.jazzkb.graph.GraphDto.Graph;
import com.jvodev.jazzkb.graph.GraphService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = "spring.datasource.url=jdbc:sqlite:target/test-jazz-kb.db?foreign_keys=on")
class GraphServiceTest {

    @Autowired
    GraphService graphService;

    @Test
    void seedDataProducesCardsOfEveryType() {
        Graph graph = graphService.build();

        assertThat(graph.nodes()).extracting("type")
                .contains("musician", "band", "album", "venue");
        assertThat(graph.nodes()).anySatisfy(n -> assertThat(n.label()).isEqualTo("Miles Davis"));
    }

    @Test
    void musiciansOnTheSameAlbumAreLinkedOnce() {
        Graph graph = graphService.build();

        // Miles Davis (1) and John Coltrane (2) share a band, albums and a performance.
        Edge playedWith = graph.edges().stream()
                .filter(e -> e.type().equals("PLAYED_WITH"))
                .filter(e -> e.source().equals("musician:1") && e.target().equals("musician:2"))
                .findFirst().orElseThrow();
        assertThat(playedWith.labels()).contains("Kind of Blue", "Miles Davis Sextet");
        assertThat(graph.edges()).filteredOn(e -> e.id().equals(playedWith.id())).hasSize(1);
    }

    @Test
    void bandMatesWithoutOverlappingYearsAreNotLinkedThroughTheBand() {
        Graph graph = graphService.build();

        // Benny Golson (26, 1958–59) and Freddie Hubbard (31, 1961–64) never overlapped in the Jazz Messengers.
        assertThat(graph.edges()).noneMatch(e -> e.type().equals("PLAYED_WITH")
                && e.source().equals("musician:26") && e.target().equals("musician:31"));
    }
}
