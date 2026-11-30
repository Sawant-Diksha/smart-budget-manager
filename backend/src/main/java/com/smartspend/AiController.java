package com.smartspend;

import static com.smartspend.AuthController.id;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class AiController {
    record Text(@NotBlank @Size(max=500) String text) {}
    record SwapQuery(@Size(max=100) String item, boolean explain) {}
    record Month(@Pattern(regexp="[1-9][0-9]{3}-(0[1-9]|1[0-2])") String month) {}

    private final AiService ai;
    AiController(AiService ai) { this.ai = ai; }

    @PostMapping({"/ai/parse-expense", "/expenses/parse"})
    AiService.Draft parse(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Text input) { return ai.parse(id(jwt), input.text()); }
    @PostMapping("/ai/healthy-alternatives")
    AiService.Alternatives alternatives(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SwapQuery query) {
        return ai.alternatives(id(jwt), query.item(), query.explain());
    }
    @DeleteMapping("/ai/healthy-alternatives/{ruleId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void dismiss(@AuthenticationPrincipal Jwt jwt, @PathVariable long ruleId) { ai.dismiss(id(jwt), ruleId); }
    @PostMapping("/ai/financial-insights")
    AiService.Insights insights(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Month month) { return ai.insights(id(jwt), month.month()); }
}
