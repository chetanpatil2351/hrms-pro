$root = 'C:\Users\Chetan Patil\Desktop\hrms-pro\backend\src\main\java'
Get-ChildItem -Path $root -Recurse -File | Where-Object { $_.Name -match 'Dashboard|Expense|Advance|Report|Notification|Performance|Recruit|Candidate|Onboard|Subscription|Billing|ESS' } | ForEach-Object { $_.FullName }
