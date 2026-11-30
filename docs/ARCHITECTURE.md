# Architecture

React and Axios call Spring MVC DTO endpoints. Spring Security verifies JWTs. Services scope all reads and writes to the authenticated user. JPA handles persistence and Flyway applies the MySQL schema. A budget row lock serializes changes to the same budget. The backend computes balances from committed records using BigDecimal. AI runs behind an optional provider interface and produces reviewable drafts only.

Implementation proceeds from the foundation and schema through authentication, budgets, expenses, simulation, AI, savings, analytics, and release verification.

## Budget model

- Cash balance equals income minus paid fixed bills, variable expenses, and funded goal contributions.
- Spendable balance equals cash balance minus unpaid fixed commitments and the emergency buffer. A negative spendable balance indicates a shortfall.
- Today's allowance divides the opening spendable balance by calendar days remaining, including today. Today's available amount subtracts spending already recorded today and is capped by current spendable funds. The daily average spreads current funds across all remaining days for simulation. Tomorrow's estimate spreads them across the days after today, assuming no additional spending.
- On the final day the denominator is one. Expired months have zero remaining days and spending limits of zero. The current month changes automatically with the configured calendar and can be set up independently.
- Fixed expenses are maintained through their own payment workflow. A bill moves from unpaid reserve to paid cash outflow without changing spendable balance.
- Forecast-style alerts use recorded trends and configured minimums. Reports are computed on demand, including for completed months.
