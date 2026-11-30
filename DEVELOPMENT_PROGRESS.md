# Development progress

1. Foundation. React/Vite, Spring Boot 3, Java 17, MySQL 8, and Flyway scaffolded. Verified MySQL connectivity and automatic migrations on startup.
2. Authentication. Implemented BCrypt registration, login, JWT sessions, protected APIs, and user isolation. Verified with two independent accounts.
3. Budgets. Implemented monthly setup, history, edits, fixed commitments, and payment tracking. Verified duplicate prevention and unchanged spendable balance when a reserved bill is paid.
4. Expenses. Implemented transaction entry and edits, deletion, filter/sort/pagination, request retries, and custom categories. Verified the API changes the balance on create, edit, and delete.
5. Budget engine. Implemented calendar-aware limits, reserve adjustments, and read-tracked financial alerts. Verified end-of-month and insufficient-balance cases.
6. Simulator. Added cash balance and daily limit comparison with explicit save confirmation. Verified previewing leaves expense history unchanged.
7. AI and swaps. Added the configurable provider, validated expense drafts, labeled rule fallback, estimated swap costs, and dismissals. Provider testing uses a local test endpoint. A live external provider requires a key.
8. Savings and analytics. Implemented budget-funded goal contributions, charts, monthly summaries, and historical comparisons. Verified contributions are only deducted once.
9. Verification and deployment preparation. Added Java tests, the API smoke test, Docker setup, and operating instructions.

## Verification results

- Nine Java tests passed, including a real HTTP call to a local OpenAI-compatible test endpoint and fallback behavior.
- Seventy-four HTTP checks passed through Nginx, the Java 17 API, and MySQL 8. Verified that 15 production SPA routes and their entry assets are served.
- The Docker Compose configuration validated. The image build stopped when the Cloud Docker store ran out of disk space. The compiled components were verified together outside Compose.
- The Cloud browser runtime was unavailable for visual and responsive interaction checks. No live LLM key was configured.
