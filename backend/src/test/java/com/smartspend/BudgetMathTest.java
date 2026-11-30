package com.smartspend;

import static org.assertj.core.api.Assertions.assertThat;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;

class BudgetMathTest {
    private final YearMonth month = YearMonth.of(2026, 11);

    @Test void initialAllowanceReservesBillsAndBuffer() {
        BigDecimal spendable = new BigDecimal("6500").subtract(new BigDecimal("2000")).subtract(new BigDecimal("300"));
        var result = BudgetMath.limits(month, month.atDay(1), spendable, BudgetMath.ZERO);
        assertThat(result.days()).isEqualTo(30);
        assertThat(result.today()).isEqualByComparingTo("140.00");
    }

    @Test void subtractsTodaysPurchasesFromTodaysAllowance() {
        var result = BudgetMath.limits(month, month.atDay(1), new BigDecimal("4190"), new BigDecimal("10"));
        assertThat(result.today()).isEqualByComparingTo("130.00");
        assertThat(result.tomorrow()).isEqualByComparingTo("144.48");
    }

    @Test void dividesHypotheticalAndLowBalancesOverCalendarDays() {
        assertThat(BudgetMath.limits(month, month.atDay(16), new BigDecimal("1900"), BudgetMath.ZERO)
            .average()).isEqualByComparingTo("126.67");
        assertThat(BudgetMath.limits(month, month.atDay(16), new BigDecimal("200"), BudgetMath.ZERO)
            .average()).isEqualByComparingTo("13.33");
    }

    @Test void finalDayAndExpiredBudgetHaveSafeLimits() {
        var finalDay = BudgetMath.limits(month, month.atEndOfMonth(), new BigDecimal("50"), BudgetMath.ZERO);
        assertThat(finalDay.days()).isEqualTo(1);
        assertThat(finalDay.today()).isEqualByComparingTo("50");
        assertThat(finalDay.tomorrow()).isZero();
        var expired = BudgetMath.limits(month, LocalDate.of(2026, 12, 1), new BigDecimal("50"), BudgetMath.ZERO);
        assertThat(expired.days()).isZero();
        assertThat(expired.today()).isZero();
    }

    @Test void exhaustedReservesClampSpendingToZero() {
        var result = BudgetMath.limits(month, month.atDay(16), new BigDecimal("-20"), new BigDecimal("80"));
        assertThat(result.today()).isZero();
        assertThat(result.average()).isZero();
        assertThat(result.tomorrow()).isZero();
    }
}
