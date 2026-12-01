package com.jvodev.jazzkb.graph;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "spring.datasource.url=jdbc:sqlite:target/graph-controller-test.db?foreign_keys=on")
@AutoConfigureMockMvc
class GraphControllerTest {

    @Autowired
    MockMvc mvc;

    @Test
    void graphReturnsCardsAndLinks() throws Exception {
        mvc.perform(get("/api/graph"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes[?(@.id == 'musician:1')].label").value("Miles Davis"))
                .andExpect(jsonPath("$.nodes[?(@.id == 'venue:1')].subtitle").value("Festival · Newport, Rhode Island"))
                .andExpect(jsonPath("$.edges[?(@.id == 'musician:1->band:1:MEMBER_OF')].labels[0]")
                        .value("1958–1959 · leader, trumpet"));
    }

    @Test
    void corsAllowsTheFrontendOrigin() throws Exception {
        mvc.perform(options("/api/graph")
                        .header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:4200"));
    }
}
