$root = 'C:\Users\Chetan Patil\Desktop\hrms-pro'
$exclude = @('node_modules','target','dist','build','.git')
$files = Get-ChildItem -Path $root -Recurse -File | Where-Object { $exclude -notcontains $_.Directory.Name -and ($_.FullName -notmatch ($exclude -join '|')) }
Select-String -Path $files.FullName -Pattern 'TODO|FIXME|XXX' -CaseSensitive:$false | ForEach-Object { "$($_.Path):$($_.LineNumber): $($_.Line.Trim())" }
