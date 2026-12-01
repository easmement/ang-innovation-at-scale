package com.jvodev.jazzkb.web;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Full create / read / list / update / delete round trip for every collection, sending and
 * checking every field so the JSON mapping of each entity is exercised both ways.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CrudApiTest {

    @DynamicPropertySource
    static void freshDatabase(DynamicPropertyRegistry registry) throws IOException {
        Path db = Files.createTempFile("jazz-kb-api-test", ".db");
        db.toFile().deleteOnExit();
        registry.add("spring.datasource.url", () -> "jdbc:sqlite:" + db + "?foreign_keys=on");
    }

    @Autowired
    MockMvc mvc;

    /** One sample row per collection; link rows point at seed rows with id 1. */
    static Stream<Arguments> collections() {
        return Stream.of(
                Arguments.of("musicians", fields(
                        "name", "Sonny Rollins", "primaryInstrument", "tenor saxophone",
                        "otherInstruments", "soprano saxophone", "birthDate", "1930-09-07",
                        "deathDate", "2099-01-01", "birthPlace", "New York City, USA", "bio", "Test musician."),
                        "name", "Updated name"),
                Arguments.of("bands", fields(
                        "name", "Test Band", "formedYear", 1960, "disbandedYear", 1965,
                        "style", "hard bop", "origin", "Detroit, USA", "description", "Test band."),
                        "name", "Updated band"),
                Arguments.of("albums", fields(
                        "title", "Test Album", "releaseDate", "1961-02-03", "recorded", "1960 — New York",
                        "label", "Blue Note", "bandId", 1, "leaderMusicianId", 1, "description", "Test album."),
                        "title", "Updated album"),
                Arguments.of("venues", fields(
                        "name", "Test Club", "kind", "VENUE", "city", "Chicago", "country", "USA",
                        "foundedYear", 1950, "description", "Test venue."),
                        "kind", "FESTIVAL"),
                Arguments.of("performances", fields(
                        "venueId", 1, "performanceDate", "1962-07-04", "title", "Test set",
                        "bandId", 1, "notes", "Test notes."),
                        "title", "Updated set"),
                Arguments.of("band-members", fields(
                        "bandId", 1, "musicianId", 1, "role", "guest", "startYear", 1958, "endYear", 1959),
                        "role", "sub"),
                Arguments.of("album-credits", fields(
                        "albumId", 1, "musicianId", 1, "instrument", "flugelhorn"),
                        "instrument", "cornet"),
                Arguments.of("performance-musicians", fields(
                        "performanceId", 1, "musicianId", 1, "instrument", "trumpet"),
                        "instrument", "flugelhorn"));
    }

    @ParameterizedTest(name = "/api/{0}")
    @MethodSource("collections")
    void crudRoundTrip(String collection, Map<String, Object> body, String changedField, Object changedValue)
            throws Exception {
        String base = "/api/" + collection;

        // Create: the server assigns the id, even if the client sends one.
        Map<String, Object> withId = new LinkedHashMap<>(body);
        withId.put("id", 999_999);
        String created = expectFields(mvc.perform(post(base).contentType(MediaType.APPLICATION_JSON).content(toJson(withId)))
                .andExpect(status().isCreated()), body)
                .andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(created, "$.id");
        String item = base + "/" + id;

        expectFields(mvc.perform(get(item)).andExpect(status().isOk()), body).andExpect(jsonPath("$.id").value(id));
        mvc.perform(get(base)).andExpect(status().isOk()).andExpect(jsonPath("$[*].id", hasItem(id)));

        Map<String, Object> updated = new LinkedHashMap<>(body);
        updated.put(changedField, changedValue);
        expectFields(mvc.perform(put(item).contentType(MediaType.APPLICATION_JSON).content(toJson(updated)))
                .andExpect(status().isOk()), updated).andExpect(jsonPath("$.id").value(id));

        mvc.perform(delete(item)).andExpect(status().isNoContent());
        mvc.perform(get(item)).andExpect(status().isNotFound());
        mvc.perform(put(item).contentType(MediaType.APPLICATION_JSON).content(toJson(body)))
                .andExpect(status().isNotFound());
        mvc.perform(delete(item)).andExpect(status().isNotFound());
    }

    @ParameterizedTest(name = "/api/{0}")
    @MethodSource("collections")
    void listIncludesSeedData(String collection) throws Exception {
        mvc.perform(get("/api/" + collection))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(1)));
    }

    private static ResultActions expectFields(ResultActions actions, Map<String, Object> expected) throws Exception {
        for (Map.Entry<String, Object> field : expected.entrySet()) {
            actions.andExpect(jsonPath("$." + field.getKey()).value(field.getValue()));
        }
        return actions;
    }

    private static Map<String, Object> fields(Object... keyValues) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < keyValues.length; i += 2) {
            map.put((String) keyValues[i], keyValues[i + 1]);
        }
        return map;
    }

    private static String toJson(Map<String, Object> map) {
        return map.entrySet().stream()
                .map(e -> "\"" + e.getKey() + "\":" + (e.getValue() instanceof String s ? "\"" + s + "\"" : e.getValue()))
                .collect(Collectors.joining(",", "{", "}"));
    }
}
