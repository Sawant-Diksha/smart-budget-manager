package com.smartspend;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@MappedSuperclass
abstract class Row {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
}

@Entity @Table(name = "users")
class Account extends Row {
    String fullName;
    String email;
    String password;
}

@Entity @Table(name = "monthly_budgets")
class Budget extends Row {
    long userId;
    @Column(columnDefinition = "char(7)") String period;
    BigDecimal income;
    BigDecimal buffer;
    BigDecimal minimum;
}

@Entity @Table(name = "fixed_expenses")
class Fixed extends Row {
    long budgetId;
    String name;
    BigDecimal amount;
    LocalDate dueDate;
    LocalDate paidAt;
}

@Entity @Table(name = "categories")
class Category extends Row {
    long userId;
    String name;
    boolean isWant;
    boolean isDefault;
}

@Entity @Table(name = "expenses")
class Expense extends Row {
    long userId;
    long budgetId;
    long categoryId;
    String name;
    BigDecimal amount;
    LocalDate expenseDate;
    String paymentMethod;
    String source;
    String notes;
    String requestId;
}

@Entity @Table(name = "savings_goals")
class Goal extends Row {
    long userId;
    String name;
    BigDecimal target;
    LocalDate targetDate;
    String priority;
}

@Entity @Table(name = "savings_contributions")
class Contribution extends Row {
    long goalId;
    long budgetId;
    BigDecimal amount;
    LocalDate contributionDate;
}
