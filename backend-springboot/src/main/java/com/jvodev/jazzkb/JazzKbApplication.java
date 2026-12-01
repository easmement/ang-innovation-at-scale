package com.jvodev.jazzkb;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootApplication
// The repositories are declared as nested interfaces in Repositories.java.
@EnableJpaRepositories(considerNestedRepositories = true)
public class JazzKbApplication {

    public static void main(String[] args) {
        SpringApplication.run(JazzKbApplication.class, args);
    }
}
