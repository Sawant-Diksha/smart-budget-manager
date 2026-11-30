package com.smartspend;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

interface AiProvider {
    Optional<String> complete(String instructions, String input);
}

@Component
class OpenAiCompatibleProvider implements AiProvider {
    private final String key;
    private final String model;
    private final RestClient client;

    OpenAiCompatibleProvider(@Value("${AI_BASE_URL:https://api.openai.com/v1}") String url,
                             @Value("${AI_API_KEY:}") String key,
                             @Value("${AI_MODEL:gpt-4o-mini}") String model) {
        this.key = key;
        this.model = model;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(12));
        client = RestClient.builder().baseUrl(url.replaceFirst("/+$", "")).requestFactory(factory).build();
    }

    public Optional<String> complete(String instructions, String input) {
        if (key.isBlank()) return Optional.empty();
        JsonNode response = client.post().uri("/chat/completions")
            .headers(h -> h.setBearerAuth(key)).body(Map.of("model", model, "max_tokens", 350,
                "messages", List.of(Map.of("role", "system", "content", instructions), Map.of("role", "user", "content", input))))
            .retrieve().body(JsonNode.class);
        if (response == null) return Optional.empty();
        String content = response.path("choices").path(0).path("message").path("content").asText("").strip();
        return Optional.of(content).filter(text -> !text.isBlank() && text.length() <= 2500);
    }
}
