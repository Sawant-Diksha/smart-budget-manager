package com.smartspend;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class SmartSpend {
    public static void main(String[] args) {
        SpringApplication.run(SmartSpend.class, args);
    }

    @Bean Clock clock(@Value("${APP_TIME_ZONE:Asia/Kolkata}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
