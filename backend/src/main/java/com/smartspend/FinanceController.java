package com.smartspend;

import static com.smartspend.AuthController.id;
import static com.smartspend.FinanceDto.*;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class FinanceController {
    private final MoneyService money;
    FinanceController(MoneyService money) { this.money = money; }

    @GetMapping("/calendar") Map<String, LocalDate> calendar() { return Map.of("today", money.today()); }
    @PostMapping("/budgets") @ResponseStatus(HttpStatus.CREATED)
    BudgetView budget(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BudgetInput input) { return money.createBudget(id(jwt), input); }
    @GetMapping("/budgets/current") BudgetView current(@AuthenticationPrincipal Jwt jwt) { return money.current(id(jwt)); }
    @GetMapping("/budgets/history") List<BudgetView> history(@AuthenticationPrincipal Jwt jwt) { return money.history(id(jwt)); }
    @PutMapping("/budgets/{budgetId}")
    BudgetView budget(@AuthenticationPrincipal Jwt jwt, @PathVariable long budgetId, @Valid @RequestBody BudgetInput input) {
        return money.updateBudget(id(jwt), budgetId, input);
    }

    @PostMapping("/fixed-expenses") @ResponseStatus(HttpStatus.CREATED)
    FixedView fixed(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody FixedCreate input) { return money.createFixed(id(jwt), input); }
    @GetMapping("/fixed-expenses")
    List<FixedView> fixed(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) String month) { return money.fixed(id(jwt), month); }
    @PutMapping("/fixed-expenses/{fixedId}/pay")
    FixedView pay(@AuthenticationPrincipal Jwt jwt, @PathVariable long fixedId) { return money.pay(id(jwt), fixedId); }
    @DeleteMapping("/fixed-expenses/{fixedId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteFixed(@AuthenticationPrincipal Jwt jwt, @PathVariable long fixedId) { money.deleteFixed(id(jwt), fixedId); }

    @GetMapping("/categories") List<CategoryView> categories(@AuthenticationPrincipal Jwt jwt) { return money.categories(id(jwt)); }
    @PostMapping("/categories") @ResponseStatus(HttpStatus.CREATED)
    CategoryView category(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CategoryInput input) {
        return money.createCategory(id(jwt), input);
    }

    @PostMapping("/expenses") @ResponseStatus(HttpStatus.CREATED)
    ExpenseView expense(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ExpenseInput input) {
        return money.saveExpense(id(jwt), null, input);
    }

    @GetMapping("/expenses")
    ExpensePage expenses(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) LocalDate from,
                         @RequestParam(required=false) LocalDate to, @RequestParam(required=false) Long category,
                         @RequestParam(required=false) BigDecimal min, @RequestParam(required=false) BigDecimal max,
                         @RequestParam(required=false) String method, @RequestParam(defaultValue="0") int page,
                         @RequestParam(defaultValue="10") int size, @RequestParam(defaultValue="newest") String sort) {
        return money.expenses(id(jwt), from, to, category, min, max, method, page, size, sort);
    }

    @GetMapping("/expenses/{expenseId}") ExpenseView expense(@AuthenticationPrincipal Jwt jwt, @PathVariable long expenseId) {
        return money.expense(id(jwt), expenseId);
    }
    @PutMapping("/expenses/{expenseId}") ExpenseView expense(@AuthenticationPrincipal Jwt jwt, @PathVariable long expenseId,
                                                            @Valid @RequestBody ExpenseInput input) {
        return money.saveExpense(id(jwt), expenseId, input);
    }
    @DeleteMapping("/expenses/{expenseId}") @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteExpense(@AuthenticationPrincipal Jwt jwt, @PathVariable long expenseId) { money.deleteExpense(id(jwt), expenseId); }

    @GetMapping({"/dashboard/today","/dashboard/summary"})
    Snapshot summary(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) String month) { return money.dashboard(id(jwt), month); }
    @GetMapping("/dashboard/category-breakdown")
    List<DataPoint> breakdown(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) String month,
                              @RequestParam(defaultValue="false") boolean weekly) { return money.breakdown(id(jwt), month, weekly); }
    @GetMapping("/dashboard/monthly-trends")
    List<DataPoint> trends(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) String month,
                           @RequestParam(defaultValue="false") boolean weekly) { return money.trends(id(jwt), month, weekly); }

    @PostMapping("/simulation") Simulation simulate(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Amount input) {
        return money.simulate(id(jwt), input.amount());
    }

    @GetMapping("/notifications") List<Notice> notices(@AuthenticationPrincipal Jwt jwt) { return money.notices(id(jwt)); }
    @PutMapping("/notifications/{noticeId}/read") @ResponseStatus(HttpStatus.NO_CONTENT)
    void read(@AuthenticationPrincipal Jwt jwt, @PathVariable long noticeId) { money.markRead(id(jwt), noticeId); }

    @GetMapping("/savings-goals") List<GoalView> goals(@AuthenticationPrincipal Jwt jwt) { return money.goals(id(jwt)); }
    @PostMapping("/savings-goals") @ResponseStatus(HttpStatus.CREATED)
    GoalView goal(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody GoalInput input) { return money.saveGoal(id(jwt), null, input); }
    @PutMapping("/savings-goals/{goalId}") GoalView goal(@AuthenticationPrincipal Jwt jwt, @PathVariable long goalId,
                                                      @Valid @RequestBody GoalInput input) {
        return money.saveGoal(id(jwt), goalId, input);
    }
    @PostMapping("/savings-goals/{goalId}/contributions") @ResponseStatus(HttpStatus.CREATED)
    GoalView contribution(@AuthenticationPrincipal Jwt jwt, @PathVariable long goalId, @Valid @RequestBody Amount input) {
        return money.contribute(id(jwt), goalId, input.amount());
    }

    @GetMapping("/reports/monthly") MonthlyReport report(@AuthenticationPrincipal Jwt jwt, @RequestParam(required=false) String month) {
        return money.report(id(jwt), month);
    }
    @GetMapping("/reports/monthly/comparison") List<MonthlyReport> comparison(@AuthenticationPrincipal Jwt jwt,
                                                                            @RequestParam(required=false) String month) {
        return money.comparisons(id(jwt), month);
    }
}
