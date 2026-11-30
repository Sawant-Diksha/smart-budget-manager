package com.smartspend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

final class FinanceDto {
    record FixedInput(@NotBlank @Size(max=100) String name,
        @NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal amount, @NotNull LocalDate dueDate) {}
    record BudgetInput(@NotBlank @Pattern(regexp="[1-9][0-9]{3}-(0[1-9]|1[0-2])") String period,
        @NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal income,
        @NotNull @PositiveOrZero @Digits(integer=12,fraction=2) BigDecimal buffer,
        @NotNull @PositiveOrZero @Digits(integer=12,fraction=2) BigDecimal minimum,
        @Size(max=50) List<@NotNull @Valid FixedInput> fixedExpenses) {}
    record BudgetView(long id, String period, BigDecimal income, BigDecimal buffer, BigDecimal minimum) {}
    record FixedCreate(@NotNull @Positive Long budgetId, @NotBlank @Size(max=100) String name,
        @NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal amount, @NotNull LocalDate dueDate) {}
    record FixedView(long id, String name, BigDecimal amount, LocalDate dueDate, LocalDate paidAt) {}
    record CategoryInput(@NotBlank @Size(max=80) String name, boolean want) {}
    record CategoryView(long id, String name, boolean want, boolean defaultCategory) {}
    record ExpenseInput(@NotBlank @Size(max=100) String name, @NotNull @Positive Long categoryId,
        @NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal amount, @NotNull LocalDate expenseDate,
        @NotBlank @Pattern(regexp="CASH|UPI|CARD|BANK|OTHER") String paymentMethod,
        @Pattern(regexp="MANUAL|AI|SIMULATION") String source, @Size(max=500) String notes,
        @Size(max=64) String requestId) {}
    record ExpenseView(long id, String name, long categoryId, String category, BigDecimal amount,
        LocalDate expenseDate, String paymentMethod, String source, String notes) {}
    record ExpensePage(List<ExpenseView> items, long total, int page, int size) {}
    record Amount(@NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal amount) {}
    record Snapshot(BudgetView budget, BigDecimal fixedTotal, BigDecimal fixedUnpaid, BigDecimal spent,
        BigDecimal balance, BigDecimal spendable, BigDecimal saved, BigDecimal spentToday, BigDecimal todayLimit,
        BigDecimal todayAllowance, BigDecimal dailyAverage, BigDecimal tomorrowLimit, int remainingDays,
        BigDecimal utilization, List<ExpenseView> recent) {}
    record Simulation(BigDecimal currentBalance, BigDecimal newBalance, BigDecimal currentDailyLimit,
        BigDecimal newDailyLimit, BigDecimal newTodayLimit, boolean emergencyBufferAtRisk, String outcome, String message) {}
    record Notice(long id, String code, String message, boolean read) {}
    record GoalInput(@NotBlank @Size(max=100) String name,
        @NotNull @Positive @Digits(integer=12,fraction=2) BigDecimal target, @NotNull LocalDate targetDate,
        @NotBlank @Pattern(regexp="LOW|MEDIUM|HIGH") String priority) {}
    record GoalView(long id, String name, BigDecimal target, LocalDate targetDate, String priority,
        BigDecimal saved, BigDecimal remaining, BigDecimal percent, BigDecimal monthlyContribution, String status) {}
    record DataPoint(String label, BigDecimal amount) {}
    record MonthlyReport(String period, BigDecimal income, BigDecimal fixedTotal, BigDecimal fixedPaid,
        BigDecimal variableExpenses, BigDecimal savings, BigDecimal remainingBalance, String topCategory,
        BigDecimal averageDailyExpenditure, int daysWithoutWants, List<DataPoint> categories) {}
}
