# Relationships

Users own budgets, categories, savings goals, notices, and AI interaction metadata. Budgets are unique per user and month. Fixed expenses and variable expenses belong to a budget. A savings contribution links a goal to the budget funding it. Food swap rules are shared and dismissals belong to individual users.

`database/V1__schema.sql` is the initial Flyway migration. `database/schema.sql` contains the migrations for Workbench review. All money uses DECIMAL(14,2). User email, user/month, and user/category name are unique. Expense creation supports a user-scoped idempotency key. MySQL foreign keys support joins and maintain referential integrity. Service methods verify ownership for both the primary row and referenced records. The authenticated user ID comes from the signed token.

Default categories are materialized per account so they and custom categories share the same ownership model. Balances and goal progress are derived from recorded transactions and contributions. A notification tracks read and active status separately so recalculation retains read status across refreshes.
