package com.jvodev.jazzkb.graph;

import com.jvodev.jazzkb.graph.GraphDto.Graph;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class GraphController {

    private final GraphService graphService;

    public GraphController(GraphService graphService) {
        this.graphService = graphService;
    }

    /** Every card and link line, in one call, for the network view. */
    @GetMapping("/api/graph")
    public Graph graph() {
        return graphService.build();
    }
}
