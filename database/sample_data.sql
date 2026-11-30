-- Optional development-only data for an existing, newly registered account.
-- Set the email to a disposable account, then run on a fresh local database.
-- The rows below use the current date in Asia/Kolkata.
SET @demo_email = 'demo@example.test';
SET @demo_user = (SELECT id FROM users WHERE email=@demo_email);
SET @demo_today = DATE(UTC_TIMESTAMP() + INTERVAL 330 MINUTE);
SET @demo_period = DATE_FORMAT(@demo_today,'%Y-%m');
START TRANSACTION;
INSERT INTO monthly_budgets(user_id,period,income,buffer,minimum)
SELECT @demo_user,@demo_period,6500,300,80 WHERE @demo_user IS NOT NULL
AND NOT EXISTS (SELECT 1 FROM monthly_budgets WHERE user_id=@demo_user AND period=@demo_period);
SET @demo_budget = IF(ROW_COUNT()=1,LAST_INSERT_ID(),NULL);
INSERT INTO fixed_expenses(budget_id,name,amount,due_date,paid_at)
SELECT @demo_budget,'Rent',2000,STR_TO_DATE(CONCAT(@demo_period,'-01'),'%Y-%m-%d'),@demo_today
WHERE @demo_budget IS NOT NULL;
INSERT INTO expenses(user_id,budget_id,category_id,name,amount,expense_date,payment_method,source,notes)
SELECT @demo_user,@demo_budget,c.id,d.item,d.amount,
 GREATEST(STR_TO_DATE(CONCAT(@demo_period,'-01'),'%Y-%m-%d'),@demo_today - INTERVAL d.days_ago DAY),
 d.method,'MANUAL','Demo transaction'
FROM (
 SELECT 'Food' category,'Campus lunch' item,85 amount,1 days_ago,'UPI' method
 UNION ALL SELECT 'Education','Notebook',60,2,'CASH'
 UNION ALL SELECT 'Transportation','Metro fare',40,3,'UPI'
 UNION ALL SELECT 'Groceries','Vegetables',120,5,'UPI'
 UNION ALL SELECT 'Food','Chips',10,6,'CASH'
) d JOIN categories c ON c.user_id=@demo_user AND c.name=d.category
WHERE @demo_budget IS NOT NULL;
COMMIT;
