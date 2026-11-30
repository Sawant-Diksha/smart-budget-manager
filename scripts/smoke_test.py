"""Creates disposable accounts and verifies API behavior against a running MySQL-backed instance."""
from decimal import Decimal
import json
import os
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from uuid import uuid4

BASE = os.environ.get("SMARTSPEND_API", "http://localhost:8080/api").rstrip("/")
TOKEN = None
checks = 0


def call(method, path, body=None, expected=200, token=None, anonymous=False):
    global checks
    headers = {"Content-Type": "application/json"}
    key = None if anonymous else (token or TOKEN)
    if key:
        headers["Authorization"] = "Bearer " + key
    request = Request(BASE + path, None if body is None else json.dumps(body).encode(), headers, method=method)
    try:
        with urlopen(request, timeout=25) as response:
            status, raw = response.status, response.read()
    except HTTPError as error:
        status, raw = error.code, error.read()
    assert status == expected, (method, path, status, raw.decode(errors="replace"))
    checks += 1
    return json.loads(raw, parse_float=Decimal) if raw else None


def register(label):
    password = "development-" + uuid4().hex
    address = f"{label}-{uuid4().hex}@example.test"
    account = call("POST", "/auth/register", {
        "email": address, "password": password, "confirmPassword": password, "fullName": label
    }, 201, anonymous=True)
    assert "password" not in account["user"]
    call("POST", "/auth/register", {
        "email": address, "password": password, "confirmPassword": password, "fullName": label
    }, 409, anonymous=True)
    signed_in = call("POST", "/auth/login", {"email": address, "password": password}, anonymous=True)
    assert signed_in["user"] == account["user"]
    return signed_in["token"]


call("GET", "/health", anonymous=True)
call("GET", "/expenses", expected=401, anonymous=True)
TOKEN = register("Student")
other = register("Other")
assert call("GET", "/auth/me")["fullName"] == "Student"
assert call("PUT", "/auth/me", {"fullName": "Budget Student"})["fullName"] == "Budget Student"
assert call("GET", "/auth/me", token=other)["fullName"] == "Other"
today = call("GET", "/calendar")["today"]
month = today[:7]
call("GET", "/dashboard/today", expected=404)
category = next(c for c in call("GET", "/categories") if c["name"] == "Food")
custom = call("POST", "/categories", {"name": "Hobbies", "want": True}, 201)
assert custom["want"]
budget_payload = {"period": month, "income": 6500, "buffer": 300, "minimum": 80,
                  "fixedExpenses": [{"name": "Rent", "amount": 2000, "dueDate": month + "-01"}]}
budget = call("POST", "/budgets", budget_payload, 201)
call("POST", "/budgets", budget_payload, 409)
assert call("GET", "/budgets/current")["id"] == budget["id"]
assert len(call("GET", "/budgets/history")) == 1
call("PUT", f"/budgets/{budget['id']}", {**budget_payload, "fixedExpenses": []}, token=other, expected=404)
call("PUT", f"/budgets/{budget['id']}", {**budget_payload, "fixedExpenses": []})
initial = call("GET", "/dashboard/today")
assert initial["spendable"] == 4200 and initial["balance"] == 6500
assert initial["remainingDays"] >= 1
bill = call("GET", "/fixed-expenses")[0]
call("PUT", f"/fixed-expenses/{bill['id']}/pay", token=other, expected=404)
call("PUT", f"/fixed-expenses/{bill['id']}/pay")
call("PUT", f"/fixed-expenses/{bill['id']}/pay")
assert call("GET", "/dashboard/summary")["spendable"] == 4200
extra = call("POST", "/fixed-expenses", {"budgetId": budget["id"], "name": "Phone", "amount": 200, "dueDate": today}, 201)
assert call("GET", "/dashboard/summary")["spendable"] == 4000
call("DELETE", f"/fixed-expenses/{extra['id']}", expected=204)
assert call("GET", "/dashboard/summary")["spendable"] == 4200

draft = call("POST", "/expenses/parse", {"text": "Bought chips for 10 rupees."})
assert draft["amount"] == 10 and draft["category"] == "Food" and draft["expenseName"].lower() == "chips"
for text in ["Chips", "Chips 10 or 20", "Bought 10 chips", "Paid -10 for chips", "Chips 1e2"]:
    assert call("POST", "/ai/parse-expense", {"text": text})["needsClarification"], text
assert call("GET", "/expenses")["total"] == 0
expense_input = {"name": "Chips", "amount": 10, "categoryId": category["id"], "expenseDate": today,
                 "paymentMethod": "CASH", "requestId": uuid4().hex}
expense = call("POST", "/expenses", expense_input, 201)
expense_path = f"/expenses/{expense['id']}"
assert call("POST", "/expenses", expense_input, 201)["id"] == expense["id"]
call("POST", "/expenses", {**expense_input, "amount": 11}, 409)
assert call("GET", "/dashboard/today")["spendable"] == 4190
for method in ["GET", "PUT", "DELETE"]:
    call(method, expense_path, expense_input if method == "PUT" else None, 404, token=other)
assert call("GET", "/expenses", token=other)["total"] == 0
assert call("GET", expense_path)["amount"] == 10
call("PUT", expense_path, {**expense_input, "amount": 25})
query = urlencode({"from": today, "to": today, "min": 20, "max": 30, "category": category["id"], "method": "CASH", "sort": "highest"})
assert call("GET", "/expenses?" + query)["items"][0]["amount"] == 25
assert call("GET", "/dashboard/category-breakdown")[0]["amount"] == 25
assert any(day["amount"] == 25 for day in call("GET", "/dashboard/monthly-trends?weekly=true"))
simulation = call("POST", "/simulation", {"amount": 800})
assert simulation["newBalance"] == simulation["currentBalance"] - 800
assert not simulation["emergencyBufferAtRisk"]
assert call("POST", "/simulation", {"amount": 6000})["emergencyBufferAtRisk"]
assert call("GET", "/expenses")["total"] == 1
swaps = call("POST", "/ai/healthy-alternatives", {"item": "chips", "explain": True})
assert swaps["suggestions"][0]["matchesPurchase"]
assert swaps["suggestions"][0]["budgetFit"]
rule_id = swaps["suggestions"][0]["id"]
call("DELETE", f"/ai/healthy-alternatives/{rule_id}", expected=204)
assert all(item["id"] != rule_id for item in call("POST", "/ai/healthy-alternatives", {})["suggestions"])

goal = call("POST", "/savings-goals", {"name": "Headphones", "target": 1000, "targetDate": today, "priority": "HIGH"}, 201)
call("POST", f"/savings-goals/{goal['id']}/contributions", {"amount": 100}, expected=404, token=other)
call("PUT", f"/savings-goals/{goal['id']}", {"name": "Headphones", "target": 1200, "targetDate": today, "priority": "HIGH"})
goal = call("POST", f"/savings-goals/{goal['id']}/contributions", {"amount": 100}, 201)
assert goal["saved"] == 100 and call("GET", "/savings-goals", token=other) == []
assert call("GET", "/dashboard/today")["spendable"] == 4075
report = call("GET", "/reports/monthly")
assert report["fixedPaid"] == 2000 and report["variableExpenses"] == 25 and report["savings"] == 100
assert call("GET", "/reports/monthly/comparison")[0]["period"] == month
assert any("Food" in fact for fact in call("POST", "/ai/financial-insights", {"month": month})["facts"])

call("PUT", expense_path, {**expense_input, "amount": 4200})
alerts = call("GET", "/notifications")
assert any(item["code"] == "BUFFER" for item in alerts)
call("PUT", f"/notifications/{alerts[0]['id']}/read", expected=404, token=other)
call("PUT", f"/notifications/{alerts[0]['id']}/read", expected=204)
assert any(item["id"] == alerts[0]["id"] and item["read"] for item in call("GET", "/notifications"))
call("DELETE", expense_path, expected=204)
assert call("GET", "/dashboard/today")["spendable"] == 4100
assert all(item["code"] != "BUFFER" for item in call("GET", "/notifications"))
print(f"Passed {checks} HTTP checks, including budget recalculation, AI draft review, and cross-user isolation.")
