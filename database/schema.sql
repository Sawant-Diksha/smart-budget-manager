CREATE TABLE users (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 full_name VARCHAR(100) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE,
 password VARCHAR(100) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE monthly_budgets (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 period CHAR(7) NOT NULL, income DECIMAL(14,2) NOT NULL,
 buffer DECIMAL(14,2) NOT NULL, minimum DECIMAL(14,2) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id), UNIQUE(user_id,period),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE fixed_expenses (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, budget_id BIGINT NOT NULL,
 name VARCHAR(100) NOT NULL, amount DECIMAL(14,2) NOT NULL, due_date DATE NOT NULL,
 paid_at DATE, FOREIGN KEY(budget_id) REFERENCES monthly_budgets(id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE categories (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 name VARCHAR(80) NOT NULL, is_want BOOLEAN NOT NULL, is_default BOOLEAN NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id), UNIQUE(user_id,name)
);
CREATE TABLE expenses (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 budget_id BIGINT NOT NULL, category_id BIGINT NOT NULL,
 name VARCHAR(100) NOT NULL, amount DECIMAL(14,2) NOT NULL,
 expense_date DATE NOT NULL, payment_method VARCHAR(24) NOT NULL,
 source VARCHAR(20) NOT NULL, notes VARCHAR(500) NOT NULL,
 request_id VARCHAR(64),
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(budget_id) REFERENCES monthly_budgets(id),
 FOREIGN KEY(category_id) REFERENCES categories(id), INDEX(user_id,expense_date), UNIQUE(user_id,request_id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE savings_goals (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 name VARCHAR(100) NOT NULL, target DECIMAL(14,2) NOT NULL,
 target_date DATE NOT NULL, priority VARCHAR(12) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE savings_contributions (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, goal_id BIGINT NOT NULL, budget_id BIGINT NOT NULL,
 amount DECIMAL(14,2) NOT NULL, contribution_date DATE NOT NULL,
 FOREIGN KEY(goal_id) REFERENCES savings_goals(id), FOREIGN KEY(budget_id) REFERENCES monthly_budgets(id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE swap_rules (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, keyword VARCHAR(80) NOT NULL,
 alternative VARCHAR(140) NOT NULL, estimate VARCHAR(100) NOT NULL, reason VARCHAR(255) NOT NULL,
 category VARCHAR(40) NOT NULL
);
INSERT INTO swap_rules(keyword,alternative,estimate,reason,category) VALUES
 ('chips','Roasted chana','₹5–15 per small portion','A savory snack with plant protein. Compare the price of a small portion locally.','Snack'),
 ('soda','Water or seasonal fruit','₹0–20 depending on option','Refill drinking water where available, or check local fruit prices.','Drink'),
 ('burger','Homemade vegetable sandwich','₹15–40 depending on ingredients','Use ingredients already on hand and compare total portion costs.','Meal'),
 ('biscuit','Homemade popcorn','₹5–20 per portion','Compare the cost per portion using plain kernels.','Snack');
CREATE TABLE dismissed_swaps (
 user_id BIGINT NOT NULL, rule_id BIGINT NOT NULL, PRIMARY KEY(user_id,rule_id),
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(rule_id) REFERENCES swap_rules(id)
);
CREATE TABLE notifications (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 budget_id BIGINT NOT NULL, code VARCHAR(80) NOT NULL, message VARCHAR(400) NOT NULL,
 is_read BOOLEAN NOT NULL, active BOOLEAN NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,budget_id,code), FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(budget_id) REFERENCES monthly_budgets(id)
);
CREATE TABLE ai_interaction_logs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL,
 request_type VARCHAR(40) NOT NULL, response_status VARCHAR(40) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id)
);
ALTER TABLE swap_rules
 ADD COLUMN estimate_min DECIMAL(14,2) NULL,
 ADD COLUMN estimate_max DECIMAL(14,2) NULL;
UPDATE swap_rules SET estimate_min=5, estimate_max=15 WHERE keyword='chips';
UPDATE swap_rules SET estimate_min=0, estimate_max=20 WHERE keyword='soda';
UPDATE swap_rules SET estimate_min=15, estimate_max=40 WHERE keyword='burger';
UPDATE swap_rules SET estimate_min=5, estimate_max=20 WHERE keyword='biscuit';
