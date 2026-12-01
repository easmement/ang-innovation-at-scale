package com.jvodev.jazzkb;

import static org.assertj.core.api.Assertions.assertThatCode;

import org.junit.jupiter.api.Test;

class JazzKbApplicationTest {

    @Test
    void mainStartsTheApplication() {
        // No web server, and a throwaway database, so this cannot clash with a running instance.
        assertThatCode(() -> JazzKbApplication.main(new String[] {
                "--spring.main.web-application-type=none",
                "--spring.datasource.url=jdbc:sqlite:target/main-test.db?foreign_keys=on",
        })).doesNotThrowAnyException();
    }
}
