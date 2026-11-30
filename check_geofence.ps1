$root = 'C:\Users\Chetan Patil\Desktop\hrms-pro\backend\src\main\java'
Get-ChildItem -Path $root -Recurse -File | Where-Object { $_.Name -match 'Geofence' } | ForEach-Object { $_.FullName }
