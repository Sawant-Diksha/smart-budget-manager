package com.smartspend;

import static com.smartspend.BudgetMath.*;
import static com.smartspend.FinanceDto.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
class MoneyService {
    private final Store store;
    private final JdbcClient jdbc;
    private final Clock clock;

    MoneyService(Store store, JdbcClient jdbc, Clock clock) {
        this.store = store;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    LocalDate today() { return LocalDate.now(clock); }

    YearMonth period(String text) {
        if (text == null || text.isBlank()) return YearMonth.from(today());
        if (!Pattern.matches("[1-9][0-9]{3}-(0[1-9]|1[0-2])", text)) throw ApiError.invalid("Use a month in YYYY-MM format.");
        return YearMonth.parse(text);
    }

    Budget budget(long user, YearMonth month) {
        return store.first(Budget.class, "r.userId=?1 and r.period=?2", user, month.toString())
            .orElseThrow(() -> new ApiError(org.springframework.http.HttpStatus.NOT_FOUND, "Create a budget for " + month + " first."));
    }

    BudgetView createBudget(long user, BudgetInput input) {
        Budget row = new Budget();
        row.userId = user;
        row.period = input.period();
        applyBudget(row, input);
        store.add(row);
        if (input.fixedExpenses() != null) {
            for (FixedInput item : input.fixedExpenses()) saveFixed(row, item.name(), item.amount(), item.dueDate());
        }
        return view(row);
    }

    BudgetView updateBudget(long user, long id, BudgetInput input) {
        Budget row = store.owned(Budget.class, id, user);
        store.lock(row);
        if (!row.period.equals(input.period())) throw ApiError.invalid("Create a separate budget to use a different month.");
        if (input.fixedExpenses() != null && !input.fixedExpenses().isEmpty()) throw ApiError.invalid("Use fixed-expense management to add commitments.");
        applyBudget(row, input);
        return view(row);
    }

    private void applyBudget(Budget row, BudgetInput input) {
        if (input.buffer().compareTo(input.income()) > 0) throw ApiError.invalid("Emergency buffer cannot exceed income.");
        row.income = input.income();
        row.buffer = input.buffer();
        row.minimum = input.minimum();
    }

    BudgetView current(long user) { return view(budget(user, period(null))); }

    List<BudgetView> history(long user) {
        return store.list(Budget.class, "r.userId=?1 order by r.period desc", user).stream().map(this::view).toList();
    }

    private BudgetView view(Budget row) { return new BudgetView(row.id, row.period, row.income, row.buffer, row.minimum); }

    FixedView createFixed(long user, FixedCreate input) {
        Budget row = store.owned(Budget.class, input.budgetId(), user);
        store.lock(row);
        return fixedView(saveFixed(row, input.name(), input.amount(), input.dueDate()));
    }

    private Fixed saveFixed(Budget budget, String name, BigDecimal amount, LocalDate due) {
        if (!YearMonth.from(due).toString().equals(budget.period)) throw ApiError.invalid("Due date must fall within the budget month.");
        Fixed row = new Fixed();
        row.budgetId = budget.id;
        row.name = name.strip();
        row.amount = amount;
        row.dueDate = due;
        store.add(row);
        return row;
    }

    private List<Fixed> fixed(Budget budget) {
        return store.list(Fixed.class, "r.budgetId=?1 order by r.dueDate, r.id", budget.id);
    }

    List<FixedView> fixed(long user, String month) {
        return fixed(budget(user, period(month))).stream().map(this::fixedView).toList();
    }

    private FixedView fixedView(Fixed row) { return new FixedView(row.id, row.name, row.amount, row.dueDate, row.paidAt); }

    FixedView pay(long user, long id) {
        Fixed row = ownedFixed(user, id);
        if (row.paidAt == null) {
            YearMonth month = YearMonth.from(row.dueDate);
            if (!month.equals(YearMonth.from(today()))) throw ApiError.invalid("Record payments in the current budget month.");
            row.paidAt = today();
        }
        return fixedView(row);
    }

    void deleteFixed(long user, long id) {
        Fixed row = ownedFixed(user, id);
        if (row.paidAt != null) throw ApiError.conflict("Paid commitments are retained for reporting.");
        store.remove(row);
    }

    private Fixed ownedFixed(long user, long id) {
        Fixed row = store.first(Fixed.class, "r.id=?1", id).orElseThrow(ApiError::missing);
        store.lock(store.owned(Budget.class, row.budgetId, user));
        store.lock(row);
        return row;
    }

    List<CategoryView> categories(long user) {
        return store.list(Category.class, "r.userId=?1 order by r.isDefault desc, r.name", user)
            .stream().map(this::categoryView).toList();
    }

    CategoryView createCategory(long user, CategoryInput input) {
        Category row = new Category();
        row.userId = user;
        row.name = input.name().strip();
        row.isWant = input.want();
        store.add(row);
        return categoryView(row);
    }

    private CategoryView categoryView(Category row) { return new CategoryView(row.id, row.name, row.isWant, row.isDefault); }

    ExpenseView saveExpense(long user, Long id, ExpenseInput input) {
        if (input.expenseDate().isAfter(today())) throw ApiError.invalid("Use today or an earlier expense date.");
        Category category = store.owned(Category.class, input.categoryId(), user);
        Budget budget = budget(user, YearMonth.from(input.expenseDate()));
        Expense row = id == null ? new Expense() : store.owned(Expense.class, id, user);
        if (id != null && row.budgetId != budget.id) throw ApiError.invalid("An expense cannot be moved to another budget month.");
        // The user lock makes idempotent retries consistent even when they target different months.
        if (id == null && input.requestId() != null && !input.requestId().isBlank()) {
            store.lock(store.first(Account.class, "r.id=?1", user).orElseThrow(ApiError::missing));
        }
        store.lock(budget);
        if (id != null) store.lock(row);
        if (id == null && input.requestId() != null && !input.requestId().isBlank()) {
            var existing = store.first(Expense.class, "r.userId=?1 and r.requestId=?2", user, input.requestId());
            if (existing.isPresent()) {
                Expense previous = existing.get();
                String source = input.source() == null ? "MANUAL" : input.source();
                String notes = input.notes() == null ? "" : input.notes().strip();
                if (previous.categoryId != category.id || previous.amount.compareTo(input.amount()) != 0
                    || !previous.expenseDate.equals(input.expenseDate()) || !previous.name.equals(input.name().strip())
                    || !previous.paymentMethod.equals(input.paymentMethod()) || !previous.source.equals(source)
                    || !previous.notes.equals(notes)) {
                    throw ApiError.conflict("This request ID has already been used for a different expense.");
                }
                return expense(user, previous.id);
            }
            row.requestId = input.requestId();
        }
        row.userId = user;
        row.budgetId = budget.id;
        row.categoryId = category.id;
        row.name = input.name().strip();
        row.amount = input.amount();
        row.expenseDate = input.expenseDate();
        row.paymentMethod = input.paymentMethod();
        if (id == null) row.source = input.source() == null ? "MANUAL" : input.source();
        row.notes = input.notes() == null ? "" : input.notes().strip();
        if (id == null) store.add(row);
        return expenseView(row, category.name);
    }

    ExpenseView expense(long user, long id) {
        Expense item = store.owned(Expense.class, id, user);
        return expenseView(item, store.owned(Category.class, item.categoryId, user).name);
    }

    void deleteExpense(long user, long id) {
        Expense item = store.owned(Expense.class, id, user);
        store.lock(store.owned(Budget.class, item.budgetId, user));
        store.lock(item);
        store.remove(item);
    }

    private ExpenseView expenseView(Expense item, String category) {
        return new ExpenseView(item.id, item.name, item.categoryId, category, item.amount, item.expenseDate,
            item.paymentMethod, item.source, item.notes);
    }

    ExpensePage expenses(long user, LocalDate from, LocalDate to, Long category, BigDecimal min,
                         BigDecimal max, String method, int page, int size, String sort) {
        if (page < 0 || size < 1 || size > 100 || (from != null && to != null && from.isAfter(to))
            || (min != null && min.signum() < 0) || (max != null && max.signum() < 0)
            || (min != null && max != null && min.compareTo(max) > 0)) throw ApiError.invalid("Check the expense filters.");
        if (method != null && !method.matches("CASH|UPI|CARD|BANK|OTHER")) throw ApiError.invalid("Unknown payment method.");
        String order = switch (sort) {
            case "newest" -> "e.expense_date desc, e.id desc";
            case "oldest" -> "e.expense_date, e.id";
            case "highest" -> "e.amount desc, e.id desc";
            case "lowest" -> "e.amount, e.id desc";
            default -> throw ApiError.invalid("Unknown expense sort.");
        };
        StringBuilder filters = new StringBuilder(" from expenses e join categories c on c.id=e.category_id where e.user_id=:user");
        Map<String, Object> params = new HashMap<>();
        params.put("user", user);
        addFilter(filters, params, "expense_date", ">=", "fromDate", from);
        addFilter(filters, params, "expense_date", "<=", "toDate", to);
        addFilter(filters, params, "category_id", "=", "category", category);
        addFilter(filters, params, "amount", ">=", "minimum", min);
        addFilter(filters, params, "amount", "<=", "maximum", max);
        addFilter(filters, params, "payment_method", "=", "method", method);
        long total = jdbc.sql("select count(*)" + filters).params(params).query(Long.class).single();
        var items = jdbc.sql("select e.*, c.name as category" + filters + " order by " + order + " limit :size offset :offset")
            .params(params).param("size", size).param("offset", (long) page * size)
            .query((rs, index) -> new ExpenseView(rs.getLong("id"), rs.getString("name"), rs.getLong("category_id"),
                rs.getString("category"), rs.getBigDecimal("amount"), rs.getObject("expense_date", LocalDate.class),
                rs.getString("payment_method"), rs.getString("source"), rs.getString("notes"))).list();
        return new ExpensePage(items, total, page, size);
    }

    private void addFilter(StringBuilder sql, Map<String, Object> params, String column, String op, String key, Object value) {
        if (value != null) {
            sql.append(" and e.").append(column).append(op).append(':').append(key);
            params.put(key, value);
        }
    }

    private List<Expense> monthExpenses(Budget budget) {
        return store.list(Expense.class, "r.budgetId=?1 and r.userId=?2 order by r.expenseDate desc,r.id desc", budget.id, budget.userId);
    }

    private static <T> BigDecimal sum(List<T> rows, Function<T, BigDecimal> amount) {
        return rows.stream().map(amount).reduce(ZERO, BigDecimal::add);
    }

    private BigDecimal savingsForBudget(Budget budget) {
        return sum(store.list(Contribution.class, "r.budgetId=?1", budget.id), c -> c.amount);
    }

    Snapshot dashboard(long user, String month) {
        Budget budget = budget(user, period(month));
        store.lock(budget);
        return snapshot(budget, monthExpenses(budget));
    }

    private Snapshot snapshot(Budget budget, List<Expense> expenses) {
        var fixed = fixed(budget);
        BigDecimal fixedTotal = sum(fixed, row -> row.amount);
        BigDecimal paid = sum(fixed.stream().filter(row -> row.paidAt != null).toList(), row -> row.amount);
        BigDecimal spent = sum(expenses, row -> row.amount);
        BigDecimal saved = savingsForBudget(budget);
        BigDecimal balance = budget.income.subtract(paid).subtract(spent).subtract(saved);
        BigDecimal unpaid = fixedTotal.subtract(paid);
        BigDecimal spendable = balance.subtract(budget.buffer).subtract(unpaid);
        BigDecimal spentToday = sum(expenses.stream().filter(e -> e.expenseDate.equals(today())).toList(), e -> e.amount);
        var limits = limits(YearMonth.parse(budget.period), today(), spendable, spentToday);
        BigDecimal utilization = spent.add(paid).add(saved).multiply(HUNDRED)
            .divide(budget.income, 2, java.math.RoundingMode.HALF_UP);
        var names = categoryMap(budget.userId);
        var recent = expenses.stream().limit(5).map(e -> expenseView(e, names.get(e.categoryId).name())).toList();
        return new Snapshot(view(budget), fixedTotal, unpaid, spent, balance, spendable, saved, spentToday,
            limits.today(), limits.allowance(), limits.average(), limits.tomorrow(), limits.days(), utilization, recent);
    }

    Simulation simulate(long user, BigDecimal amount) {
        var snapshot = dashboard(user, null);
        BigDecimal spendableAfter = snapshot.spendable().subtract(amount);
        BigDecimal after = divide(nonnegative(spendableAfter), snapshot.remainingDays());
        BigDecimal todayAfter = nonnegative(snapshot.todayLimit().subtract(amount));
        String outcome = "Safe";
        if (spendableAfter.signum() < 0 || after.compareTo(snapshot.budget().minimum()) < 0) outcome = "Not Recommended";
        else if (after.compareTo(snapshot.dailyAverage().multiply(new BigDecimal("0.80"))) < 0
                 || amount.compareTo(snapshot.todayLimit()) > 0) outcome = "Risky";
        String message = switch (outcome) {
            case "Not Recommended" -> "This purchase could leave too little for your daily minimum or reserved commitments.";
            case "Risky" -> "This purchase would reduce the amount available for the rest of this month.";
            default -> "This purchase fits within your current budget.";
        };
        boolean bufferAtRisk = snapshot.budget().buffer().signum() > 0 && spendableAfter.signum() < 0;
        return new Simulation(snapshot.balance(), snapshot.balance().subtract(amount), snapshot.dailyAverage(), after,
            todayAfter, bufferAtRisk, outcome, message);
    }

    private Map<Long, CategoryView> categoryMap(long user) {
        return categories(user).stream().collect(Collectors.toMap(CategoryView::id, Function.identity()));
    }

    List<DataPoint> breakdown(long user, String month, boolean weekly) {
        var budget = budget(user, period(month));
        return breakdown(categoryMap(user), slice(monthExpenses(budget), YearMonth.parse(budget.period), weekly));
    }

    private List<DataPoint> breakdown(Map<Long, CategoryView> categories, List<Expense> expenses) {
        Map<String, BigDecimal> groups = new TreeMap<>();
        expenses.forEach(e -> groups.merge(categories.get(e.categoryId).name(), e.amount, BigDecimal::add));
        return groups.entrySet().stream().map(e -> new DataPoint(e.getKey(), e.getValue()))
            .sorted(Comparator.comparing(DataPoint::amount).reversed()).toList();
    }

    private LocalDate weekEnd(YearMonth month) { return month.equals(period(null)) ? today() : month.atEndOfMonth(); }

    private List<Expense> slice(List<Expense> expenses, YearMonth month, boolean weekly) {
        if (!weekly) return expenses;
        LocalDate end = weekEnd(month);
        return expenses.stream().filter(e -> !e.expenseDate.isBefore(end.minusDays(6)) && !e.expenseDate.isAfter(end)).toList();
    }

    List<DataPoint> trends(long user, String value, boolean weekly) {
        YearMonth month = period(value);
        var expenses = slice(monthExpenses(budget(user, month)), month, weekly);
        Map<LocalDate, BigDecimal> totals = new HashMap<>();
        expenses.forEach(e -> totals.merge(e.expenseDate, e.amount, BigDecimal::add));
        LocalDate end = weekly ? weekEnd(month) : month.atEndOfMonth();
        LocalDate start = weekly && end.minusDays(6).isAfter(month.atDay(1)) ? end.minusDays(6) : month.atDay(1);
        return start.datesUntil(end.plusDays(1)).map(day -> new DataPoint(day.toString(), totals.getOrDefault(day, ZERO))).toList();
    }

    List<Notice> notices(long user) {
        var maybeBudget = store.first(Budget.class, "r.userId=?1 and r.period=?2", user, period(null).toString());
        if (maybeBudget.isEmpty()) return List.of();
        Budget budget = maybeBudget.get();
        store.lock(budget);
        var expenses = monthExpenses(budget);
        var snapshot = snapshot(budget, expenses);
        Map<String, String> alerts = new LinkedHashMap<>();
        if (snapshot.spentToday().compareTo(snapshot.todayAllowance()) > 0) {
            alerts.put("DAILY_OVER_" + today(), "You exceeded today's recommended amount. Your future daily limit has been adjusted.");
        } else if (atThreshold(snapshot.spentToday(), snapshot.todayAllowance())) {
            alerts.put("DAILY_80_" + today(), "You have used at least 80% of today's recommended amount.");
        }
        var week = slice(expenses, period(null), true);
        BigDecimal weeklySpent = sum(week, e -> e.amount);
        long elapsedWeek = Math.min(today().getDayOfMonth(), 7);
        BigDecimal dailyStart = divide(nonnegative(snapshot.spendable().add(weeklySpent)), snapshot.remainingDays() + elapsedWeek - 1);
        if (atThreshold(weeklySpent, dailyStart.multiply(BigDecimal.valueOf(elapsedWeek)))) {
            alerts.put("WEEK_80_" + today().with(java.time.DayOfWeek.MONDAY), "Your spending over the last seven days reached 80% of its recommended amount.");
        }
        if (snapshot.spendable().signum() < 0 || snapshot.dailyAverage().compareTo(budget.minimum) < 0) {
            alerts.put("LOW_BALANCE", "Your available balance may be too low to cover your remaining daily minimum.");
        }
        if (budget.buffer.signum() > 0 && snapshot.balance().subtract(snapshot.fixedUnpaid()).compareTo(budget.buffer) < 0) {
            alerts.put("BUFFER", "Your current balance may draw on your emergency buffer after fixed bills.");
        }
        if (today().getDayOfMonth() >= 7 && divide(snapshot.spent(), today().getDayOfMonth()).compareTo(snapshot.dailyAverage()) > 0) {
            alerts.put("MONTH_RISK", "Your average spending so far is higher than the daily amount available for the rest of the month.");
        }
        jdbc.sql("update notifications set active=false where user_id=? and budget_id=? and active=true")
            .params(user, budget.id).update();
        alerts.forEach((code, message) -> jdbc.sql("""
            insert into notifications(user_id,budget_id,code,message,is_read,active) values (?,?,?,?,false,true)
            on duplicate key update active=true
            """).params(user, budget.id, code, message).update());
        return jdbc.sql("select id,code,message,is_read from notifications where user_id=? and budget_id=? and active=true order by id desc")
            .params(user, budget.id).query((rs, idx) -> new Notice(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBoolean(4))).list();
    }

    private boolean atThreshold(BigDecimal spent, BigDecimal limit) {
        return spent.signum() > 0 && spent.compareTo(limit.multiply(new BigDecimal("0.80"))) >= 0;
    }

    void markRead(long user, long id) {
        if (jdbc.sql("update notifications set is_read=true where id=? and user_id=?").params(id, user).update() == 0) {
            throw ApiError.missing();
        }
    }

    GoalView saveGoal(long user, Long id, GoalInput input) {
        Goal row = id == null ? new Goal() : store.owned(Goal.class, id, user);
        if (id != null) store.lock(row);
        row.userId = user;
        row.name = input.name().strip();
        row.target = input.target();
        row.targetDate = input.targetDate();
        row.priority = input.priority();
        if (id == null) store.add(row);
        return goalView(row);
    }

    List<GoalView> goals(long user) {
        return store.list(Goal.class, "r.userId=?1 order by r.targetDate", user).stream().map(this::goalView).toList();
    }

    GoalView contribute(long user, long id, BigDecimal amount) {
        Goal goal = store.owned(Goal.class, id, user);
        store.lock(goal);
        Budget budget = budget(user, period(null));
        store.lock(budget);
        if (amount.compareTo(goalView(goal).remaining()) > 0) throw ApiError.invalid("Contribution exceeds the remaining goal amount.");
        if (amount.compareTo(snapshot(budget, monthExpenses(budget)).spendable()) > 0) {
            throw ApiError.conflict("Contribution exceeds your available spending balance.");
        }
        Contribution row = new Contribution();
        row.goalId = id;
        row.budgetId = budget.id;
        row.amount = amount;
        row.contributionDate = today();
        store.add(row);
        return goalView(goal);
    }

    private GoalView goalView(Goal row) {
        BigDecimal saved = sum(store.list(Contribution.class, "r.goalId=?1", row.id), c -> c.amount);
        BigDecimal remaining = nonnegative(row.target.subtract(saved));
        long months = java.time.temporal.ChronoUnit.MONTHS.between(period(null), YearMonth.from(row.targetDate)) + 1;
        BigDecimal percent = saved.multiply(HUNDRED).divide(row.target, 2, java.math.RoundingMode.HALF_UP).min(HUNDRED);
        return new GoalView(row.id, row.name, row.target, row.targetDate, row.priority, saved, remaining, percent,
            divide(remaining, Math.max(months, 1)), remaining.signum() == 0 ? "COMPLETE" : "IN_PROGRESS");
    }

    MonthlyReport report(long user, String value) {
        YearMonth month = period(value);
        Budget budget = budget(user, month);
        var expenses = monthExpenses(budget);
        var snapshot = snapshot(budget, expenses);
        var categories = categoryMap(user);
        var breakdown = breakdown(categories, expenses);
        LocalDate end = today().isBefore(month.atEndOfMonth()) ? today() : month.atEndOfMonth();
        long elapsed = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(month.atDay(1), end) + 1);
        long wantDays = expenses.stream().filter(e -> !e.expenseDate.isAfter(end) && categories.get(e.categoryId).want())
            .map(e -> e.expenseDate).distinct().count();
        BigDecimal paid = snapshot.fixedTotal().subtract(snapshot.fixedUnpaid());
        return new MonthlyReport(budget.period, budget.income, snapshot.fixedTotal(), paid, snapshot.spent(), snapshot.saved(),
            snapshot.balance(), breakdown.isEmpty() ? null : breakdown.get(0).label(),
            divide(snapshot.spent().add(paid), elapsed), (int) (elapsed - wantDays), breakdown);
    }

    List<MonthlyReport> comparisons(long user, String value) {
        YearMonth end = period(value);
        return history(user).stream().map(BudgetView::period).filter(p -> !YearMonth.parse(p).isAfter(end)).limit(6)
            .map(p -> report(user, p)).toList();
    }
}
