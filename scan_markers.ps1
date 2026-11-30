$root = 'C:\Users\Chetan Patil\Desktop\hrms-pro'
$excludePattern = 'node_modules|target|dist|build|\.git'
# Get all source files excluding specified directories
$files = Get-ChildItem -Path $root -Recurse -File | Where-Object { $_.FullName -notmatch $excludePattern }
foreach ($file in $files) {
    $matches = Select-String -Path $file.FullName -Pattern 'TODO|FIXME|XXX' -CaseSensitive:$false
    foreach ($m in $matches) {
        Write-Output "$($file.FullName):$($m.LineNumber): $($m.Line)"
    }
}

