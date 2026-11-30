package com.smartspend;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

final class BudgetMath {
    static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    static final BigDecimal HUNDRED = new BigDecimal("100");
    record Limits(BigDecimal allowance, BigDecimal today, BigDecimal average, BigDecimal tomorrow, int days) {}

    static BigDecimal nonnegative(BigDecimal amount) { return amount.max(ZERO); }
    static BigDecimal divide(BigDecimal amount, long days) {
        return days <= 0 ? ZERO : amount.divide(BigDecimal.valueOf(days), 2, RoundingMode.HALF_UP);
    }

    static Limits limits(YearMonth month, LocalDate date, BigDecimal spendable, BigDecimal spentToday) {
        if (date.isAfter(month.atEndOfMonth())) return new Limits(ZERO, ZERO, ZERO, ZERO, 0);
        LocalDate start = date.isBefore(month.atDay(1)) ? month.atDay(1) : date;
        int days = (int) ChronoUnit.DAYS.between(start, month.atEndOfMonth()) + 1;
        BigDecimal allowance = divide(nonnegative(spendable.add(spentToday)), days);
        BigDecimal today = nonnegative(allowance.subtract(spentToday)).min(nonnegative(spendable));
        return new Limits(allowance, today, divide(nonnegative(spendable), days),
            divide(nonnegative(spendable), days - 1), days);
    }
}
