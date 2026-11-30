# API

Base path is `/api`. Send JSON with `Content-Type: application/json`. Private calls require `Authorization: Bearer <token>`. Responses contain the DTO directly. Errors return an appropriate HTTP status and include `message` for handled application errors. Created records return 201 and successful deletes return 204. Amounts use INR with at most two decimal places. Date format is YYYY-MM-DD. Month format is YYYY-MM.

| Method | Path | Input or behavior |
|---|---|---|
| GET | /health | Public health check |
| POST | /auth/register | `fullName, email, password, confirmPassword`. Returns token and user |
| POST | /auth/login | `email, password`. Returns token and user |
| GET | /auth/me | Signed-in name, email, and ID |
| PUT | /auth/me | Update `fullName` |
| GET | /calendar | Current date in configured time zone |
| POST | /budgets | `period, income, buffer, minimum, fixedExpenses?`. Each optional bill has `name, amount, dueDate` |
| GET | /budgets/current | Budget for the current calendar month |
| GET | /budgets/history | All owned budgets, newest first |
| PUT | /budgets/{id} | Update income, buffer, and minimum of the same period |
| POST | /fixed-expenses | `budgetId, name, amount, dueDate` |
| GET | /fixed-expenses | Optional `month` |
| PUT | /fixed-expenses/{id}/pay | Mark a current-month bill paid. Safe to repeat |
| DELETE | /fixed-expenses/{id} | Remove an unpaid bill |
| GET | /categories | Default and custom categories for the signed-in user |
| POST | /categories | `name, want`. Set `want` for discretionary spending |
| POST | /expenses | `name, amount, categoryId, expenseDate, paymentMethod, source?, notes?, requestId?` |
| GET | /expenses | `from, to, category, min, max, method, page, size, sort`, all optional. Zero-based page, up to 100 rows |
| GET | /expenses/{id} | Owned expense details |
| PUT | /expenses/{id} | Update purchase details within its original budget month |
| DELETE | /expenses/{id} | Delete entry and recalculate the budget |
| POST | /expenses/parse | Alias for `/ai/parse-expense` |
| GET | /dashboard/today | Current budget, safe limits, balance, and recent expenses |
| GET | /dashboard/summary | Snapshot with optional `month` |
| GET | /dashboard/category-breakdown | Optional `month` and `weekly` |
| GET | /dashboard/monthly-trends | Optional `month` and `weekly` |
| POST | /simulation | `amount`. Returns before/after estimates without saving |
| POST | /ai/parse-expense | `text`. Returns draft or request for clarification |
| POST | /ai/healthy-alternatives | `item?, explain?`. Rules plus optional AI explanation |
| DELETE | /ai/healthy-alternatives/{id} | Dismiss a food swap |
| POST | /ai/financial-insights | `month?`. Report facts plus optional AI explanation |
| POST | /savings-goals | `name, target, targetDate, priority` |
| GET | /savings-goals | Owned goals with current progress |
| PUT | /savings-goals/{id} | Same fields as create |
| POST | /savings-goals/{id}/contributions | `amount`. Funds the goal from available current-month money |
| GET | /notifications | Active warnings for the current budget |
| PUT | /notifications/{id}/read | Mark an owned alert as read |
| GET | /reports/monthly | Optional `month`. Summary of actual records |
| GET | /reports/monthly/comparison | Optional `month`. Up to six budget months through the chosen month |

Expense payment methods are `CASH`, `UPI`, `CARD`, `BANK`, and `OTHER`. Sources are `MANUAL`, `AI`, and `SIMULATION`. Expense sort values are `newest`, `oldest`, `highest`, and `lowest`. Goal priorities are `LOW`, `MEDIUM`, and `HIGH`. Parse responses identify `provider` as `llm` or `rules`. A draft with an uncertain category returns a null `categoryId` and asks the user to choose one. An ambiguous amount returns `needsClarification: true`.

In Postman, register or sign in and copy `token` to a variable. Set the collection's Bearer authorization to that variable. Call `/calendar` and use that date for a test budget and expense. Pass a unique `requestId` for each expense submission and reuse it when retrying the same request. For a simulation or parsed draft, save only after the user has confirmed the expense using `POST /expenses`.
