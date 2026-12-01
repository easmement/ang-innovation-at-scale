package com.jvodev.jazzkb.graph;

import java.util.List;
import java.util.Map;

/** JSON shapes returned by GET /api/graph. */
public final class GraphDto {

    private GraphDto() {}

    /**
     * A card in the UI.
     *
     * @param id         globally unique id, e.g. {@code musician:1}
     * @param type       musician | band | album | venue
     * @param label      card title
     * @param subtitle   one-line summary under the title
     * @param properties every other field, shown in the detail panel
     */
    public record Node(String id, String type, String label, String subtitle, Map<String, Object> properties) {
        static String id(String type, Long id) {
            return type + ":" + id;
        }
    }

    /**
     * A link line between two cards.
     *
     * @param type   MEMBER_OF | RECORDED_ON | RELEASED | PERFORMED_AT | PLAYED_WITH
     * @param labels details for the link, e.g. years in a band or the albums two musicians share
     */
    public record Edge(String id, String source, String target, String type, List<String> labels) {}

    public record Graph(List<Node> nodes, List<Edge> edges) {}
}
