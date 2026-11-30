package com.smartspend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;

class AiServiceTest {
    @Test void compatibleProviderUsesChatCompletionsAndServiceKeepsExplicitAmount() throws IOException {
        var requestBody = new AtomicReference<String>();
        var auth = new AtomicReference<String>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            auth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            var response = new ObjectMapper().writeValueAsBytes(java.util.Map.of(
                "choices", List.of(java.util.Map.of("message", java.util.Map.of("content",
                    """
                    {"expenseName":"Chips","amount":999,"description":"Bought chips","category":"Food","confidence":0.95}
                    """)))));
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            try (var out = exchange.getResponseBody()) { out.write(response); }
        });
        server.start();
        try {
            var provider = new OpenAiCompatibleProvider("http://127.0.0.1:" + server.getAddress().getPort() + "/v1",
                "test-provider-token", "test-model");
            var result = service(provider).parse(1, "Bought chips for 10 rupees");
            assertThat(result.provider()).isEqualTo("llm");
            assertThat(result.amount()).isEqualByComparingTo(new BigDecimal("10"));
            assertThat(result.categoryId()).isEqualTo(7L);
            assertThat(auth.get()).isEqualTo("Bearer test-provider-token");
            assertThat(requestBody.get()).contains("test-model", "Bought chips for 10 rupees");
        } finally {
            server.stop(0);
        }
    }

    @Test void providerFailureReturnsLabeledRuleDraft() {
        AiProvider failing = (instructions, text) -> { throw new IllegalStateException("test failure"); };
        var result = service(failing).parse(1, "Chips 10");
        assertThat(result.provider()).isEqualTo("rules");
        assertThat(result.category()).isEqualTo("Food");
        assertThat(result.amount()).isEqualByComparingTo("10");
    }

    @Test void unclearAmountsNeverReachTheProvider() {
        var provider = mock(AiProvider.class);
        var service = service(provider);
        for (String input : List.of("Chips", "Bought 10 chips", "Chips 10 or 20", "Chips -₹10")) {
            assertThat(service.parse(1, input).needsClarification()).as(input).isTrue();
        }
        verifyNoInteractions(provider);
    }

    @Test void uncertainCategoryRequiresUserSelection() {
        var service = service((instructions, text) -> Optional.of(
            """
            {"expenseName":"Chips","category":"Food","confidence":0.20}
            """));
        var result = service.parse(1, "Chips 10");
        assertThat(result.categoryId()).isNull();
        assertThat(result.message()).contains("Choose a category");
    }

    private AiService service(AiProvider provider) {
        var money = mock(MoneyService.class);
        when(money.today()).thenReturn(LocalDate.of(2026, 11, 30));
        when(money.categories(1)).thenReturn(List.of(new FinanceDto.CategoryView(7, "Food", false, true)));
        var jdbc = mock(JdbcClient.class, RETURNS_DEEP_STUBS);
        when(jdbc.sql(anyString()).params(any(), any(), any()).update()).thenReturn(1);
        return new AiService(provider, money, new ObjectMapper(), jdbc);
    }
}
