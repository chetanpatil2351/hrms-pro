<#
.SYNOPSIS
    Builds and verifies the HRMS Pro core-only backend release artifact.

.DESCRIPTION
    Runs the Maven core-release profile, then builds the migration-only package
    with scripts/flyway-core-release.ps1 and verifies the executable JAR:

      - Recruitment Java classes are absent.
      - Deferred Recruitment migrations V33, V34, V34.1, V37 and V41 are absent.
      - All 46 migrations in the repository manifest are present and unmodified.
      - Flyway 11.13.3 and flyway-database-postgresql 11.13.3 are packaged.
      - The Spring Boot start class is com.hrmspro.HrmsBackendApplication.
      - Test classes and test-scoped libraries are absent.

    The default development build is not changed by this script. The Maven
    core-release profile is the only build variant used here.

    This script performs Maven packaging and file/archive verification only.
    It does NOT connect to any database, execute SQL, run Flyway migrations,
    start the application, build Docker images, or perform Git operations.

.NOTES
    Requires Windows PowerShell 5.1 or PowerShell 7+.
#>

[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ExpectedFlywayVersion = '11.13.3'
$DeferredMigrationNames = @(
    'V33__recruitment_audit_tenant_fk_hardening.sql',
    'V34__recruitment_rls_rbac_hardening.sql',
    'V34.1__drop_legacy_job_requisition_fk.sql',
    'V37__add_recruitment_stage_and_history.sql',
    'V41__rls_recruitment_and_performance.sql'
)

function Stop-Build {
    param([Parameter(Mandatory = $true)][string]$Message)
    throw "[build-core-release] $Message"
}

function Assert-SafeDirectory {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)][string]$Label
    )

    $fullPath = [System.IO.Path]::GetFullPath($Path)
    if (-not (Test-Path -LiteralPath $fullPath -PathType Container)) {
        Stop-Build "$Label directory was not found: '$fullPath'."
    }

    $entry = Get-Item -LiteralPath $fullPath -Force
    if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        Stop-Build "$Label directory '$fullPath' is a reparse point, symbolic link, or junction. Refusing to continue."
    }

    return $fullPath
}

function Get-ZipEntrySha256 {
    param([Parameter(Mandatory = $true)]$Entry)

    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = $null
    try {
        $stream = $Entry.Open()
        $bytes = $sha.ComputeHash($stream)
        return (-join ($bytes | ForEach-Object { $_.ToString('x2') }))
    }
    finally {
        if ($null -ne $stream) { $stream.Dispose() }
        $sha.Dispose()
    }
}

function Get-ZipEntryText {
    param([Parameter(Mandatory = $true)]$Entry)

    $reader = New-Object System.IO.StreamReader($Entry.Open())
    try {
        return $reader.ReadToEnd()
    }
    finally {
        $reader.Dispose()
    }
}

try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem

    $scriptDirectory = $PSScriptRoot
    if ([string]::IsNullOrWhiteSpace($scriptDirectory)) {
        Stop-Build 'Cannot determine $PSScriptRoot. Run the script from its .ps1 file.'
    }

    $projectRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $scriptDirectory))
    $backendDirectory = Assert-SafeDirectory -Path (Join-Path $projectRoot 'backend') -Label 'Backend'
    $targetDirectory = [System.IO.Path]::GetFullPath((Join-Path $backendDirectory 'target'))

    $migrationScript = Join-Path $scriptDirectory 'flyway-core-release.ps1'
    $expectedManifest = Join-Path $scriptDirectory 'core-release-migrations.tsv'
    $backendPom = Join-Path $backendDirectory 'pom.xml'

    foreach ($requiredFile in @($migrationScript, $expectedManifest, $backendPom)) {
        if (-not (Test-Path -LiteralPath $requiredFile -PathType Leaf)) {
            Stop-Build "Required file was not found: '$requiredFile'."
        }
    }

    $targetEntry = Get-Item -LiteralPath $targetDirectory -Force -ErrorAction SilentlyContinue
    if ($null -ne $targetEntry) {
        if (($targetEntry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            Stop-Build "Backend target directory '$targetDirectory' is a reparse point, symbolic link, or junction. Refusing to continue."
        }
        if (-not $targetEntry.PSIsContainer) {
            Stop-Build "Backend target path '$targetDirectory' exists but is not a directory."
        }
    }

    $mavenWrapper = Join-Path $backendDirectory 'mvnw.cmd'
    if (-not (Test-Path -LiteralPath $mavenWrapper -PathType Leaf)) {
        Stop-Build "Maven wrapper was not found: '$mavenWrapper'."
    }

    Write-Host ''
    Write-Host 'Building core-release backend JAR with Maven profile core-release...' -ForegroundColor Cyan
    Push-Location $backendDirectory
    try {
        & $mavenWrapper -B -Pcore-release clean package
        $mavenExitCode = $LASTEXITCODE
    }
    finally {
        Pop-Location
    }

    if ($mavenExitCode -ne 0) {
        Stop-Build "Maven core-release build failed with exit code $mavenExitCode."
    }

    $coreJars = @(Get-ChildItem -LiteralPath $targetDirectory -File -Filter 'hrms-backend-core-*.jar' |
        Where-Object { $_.Extension -eq '.jar' })
    if ($coreJars.Count -ne 1) {
        $names = @($coreJars | ForEach-Object { $_.Name })
        Stop-Build "Expected exactly one core-release JAR in '$targetDirectory', found $($coreJars.Count): $($names -join ', ')."
    }
    $jarPath = $coreJars[0].FullName
    $jarHash = (Get-FileHash -LiteralPath $jarPath -Algorithm SHA256).Hash.ToLowerInvariant()
    $jarSize = (Get-Item -LiteralPath $jarPath).Length

    # Rebuild the migration-only package after Maven clean so both artifacts
    # describe the same source tree.
    $powershellExecutable = (Get-Process -Id $PID).Path
    if ([string]::IsNullOrWhiteSpace($powershellExecutable)) {
        $powershellExecutable = 'powershell.exe'
    }

    Write-Host ''
    Write-Host 'Building and verifying the migration-only package...' -ForegroundColor Cyan
    & $powershellExecutable -NoProfile -ExecutionPolicy Bypass -File $migrationScript
    $migrationExitCode = $LASTEXITCODE
    if ($migrationExitCode -ne 0) {
        Stop-Build "Migration packaging failed with exit code $migrationExitCode."
    }

    $migrationPackageDirectory = Join-Path $targetDirectory 'flyway-core-release'
    $migrationManifestPath = Join-Path $migrationPackageDirectory 'manifest.csv'
    if (-not (Test-Path -LiteralPath $migrationManifestPath -PathType Leaf)) {
        Stop-Build "Migration package manifest was not found: '$migrationManifestPath'."
    }

    $migrationManifest = @(Import-Csv -LiteralPath $migrationManifestPath)
    if ($migrationManifest.Count -eq 0) {
        Stop-Build 'Migration package manifest is empty.'
    }

    $expectedByFilename = @{}
    foreach ($row in $migrationManifest) {
        if ($expectedByFilename.ContainsKey($row.Filename)) {
            Stop-Build "Migration package manifest contains duplicate filename '$($row.Filename)'."
        }
        if ($DeferredMigrationNames -contains $row.Filename) {
            Stop-Build "Deferred migration '$($row.Filename)' appears in the migration package."
        }
        $expectedByFilename[$row.Filename] = $row
    }

    $zip = [System.IO.Compression.ZipFile]::OpenRead($jarPath)
    try {
        $migrationEntries = @($zip.Entries | Where-Object { $_.FullName -like 'BOOT-INF/classes/db/migration/*.sql' })
        $actualByFilename = @{}
        foreach ($entry in $migrationEntries) {
            $filename = [System.IO.Path]::GetFileName($entry.FullName)
            if ($actualByFilename.ContainsKey($filename)) {
                Stop-Build "JAR contains duplicate migration '$filename'."
            }
            $actualByFilename[$filename] = $entry
        }

        if ($migrationEntries.Count -ne $migrationManifest.Count) {
            Stop-Build "JAR migration count $($migrationEntries.Count) does not match the expected $($migrationManifest.Count)."
        }

        foreach ($row in $migrationManifest) {
            if (-not $actualByFilename.ContainsKey($row.Filename)) {
                Stop-Build "JAR is missing expected migration '$($row.Filename)'."
            }

            $entryHash = Get-ZipEntrySha256 -Entry $actualByFilename[$row.Filename]
            if (-not [string]::Equals($entryHash, ([string]$row.SHA256).ToLowerInvariant(), [System.StringComparison]::Ordinal)) {
                Stop-Build "JAR migration '$($row.Filename)' has SHA-256 $entryHash; expected $(([string]$row.SHA256).ToLowerInvariant())."
            }
        }

        foreach ($filename in $actualByFilename.Keys) {
            if (-not $expectedByFilename.ContainsKey($filename)) {
                Stop-Build "JAR contains unexpected migration '$filename'."
            }
        }

        foreach ($deferredName in $DeferredMigrationNames) {
            if ($actualByFilename.ContainsKey($deferredName)) {
                Stop-Build "JAR contains deferred migration '$deferredName'."
            }
        }

        $recruitmentEntries = @($zip.Entries | Where-Object {
            $_.FullName -like 'BOOT-INF/classes/com/hrmspro/modules/recruitment/*'
        })
        if ($recruitmentEntries.Count -gt 0) {
            $names = @($recruitmentEntries | ForEach-Object { $_.FullName })
            Stop-Build "JAR contains Recruitment class entries: $($names -join ', ')."
        }

        $testEntries = @($zip.Entries | Where-Object {
            $_.FullName -like 'BOOT-INF/test-classes/*' -or $_.FullName -like 'BOOT-INF/classes/*Test.class' -or $_.FullName -like 'BOOT-INF/classes/*Tests.class'
        })
        if ($testEntries.Count -gt 0) {
            $names = @($testEntries | ForEach-Object { $_.FullName })
            Stop-Build "JAR contains test class entries: $($names -join ', ')."
        }

        $flywayCoreEntries = @($zip.Entries | Where-Object { $_.FullName -like 'BOOT-INF/lib/flyway-core-*.jar' })
        $flywayPostgresEntries = @($zip.Entries | Where-Object { $_.FullName -like 'BOOT-INF/lib/flyway-database-postgresql-*.jar' })
        $expectedFlywayCore = "BOOT-INF/lib/flyway-core-$ExpectedFlywayVersion.jar"
        $expectedFlywayPostgres = "BOOT-INF/lib/flyway-database-postgresql-$ExpectedFlywayVersion.jar"

        if ($flywayCoreEntries.Count -ne 1 -or $flywayCoreEntries[0].FullName -ne $expectedFlywayCore) {
            $names = @($flywayCoreEntries | ForEach-Object { $_.FullName })
            Stop-Build "Expected '$expectedFlywayCore' exactly once, found: $($names -join ', ')."
        }
        if ($flywayPostgresEntries.Count -ne 1 -or $flywayPostgresEntries[0].FullName -ne $expectedFlywayPostgres) {
            $names = @($flywayPostgresEntries | ForEach-Object { $_.FullName })
            Stop-Build "Expected '$expectedFlywayPostgres' exactly once, found: $($names -join ', ')."
        }

        $applicationEntry = $zip.GetEntry('BOOT-INF/classes/com/hrmspro/HrmsBackendApplication.class')
        if ($null -eq $applicationEntry) {
            Stop-Build 'JAR is missing BOOT-INF/classes/com/hrmspro/HrmsBackendApplication.class.'
        }

        $manifestEntry = $zip.GetEntry('META-INF/MANIFEST.MF')
        if ($null -eq $manifestEntry) {
            Stop-Build 'JAR is missing META-INF/MANIFEST.MF.'
        }
        $manifestText = Get-ZipEntryText -Entry $manifestEntry
        if ($manifestText -notmatch 'Start-Class:\s*com\.hrmspro\.HrmsBackendApplication') {
            Stop-Build 'JAR manifest does not declare Start-Class: com.hrmspro.HrmsBackendApplication.'
        }
    }
    finally {
        $zip.Dispose()
    }

    $builtAtUtc = [DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ')
    $verificationPath = Join-Path $targetDirectory 'core-release-verification.txt'
    $verificationLines = @(
        'Core release verification: PASS',
        "BuiltAtUtc=$builtAtUtc",
        "Artifact=$jarPath",
        "ArtifactSha256=$jarHash",
        "ArtifactSizeBytes=$jarSize",
        'MavenProfile=core-release',
        "FlywayVersion=$ExpectedFlywayVersion",
        "MigrationCount=$($migrationManifest.Count)",
        "HistoricalManifest=$expectedManifest",
        "DeferredMigrationsAbsent=$($DeferredMigrationNames -join ',')",
        'RecruitmentClassesAbsent=true',
        'TestClassesAbsent=true',
        'StartClass=com.hrmspro.HrmsBackendApplication',
        'NoDatabaseConnection=true',
        'NoMigrationExecution=true',
        'NoApplicationStartup=true',
        'NoDockerBuild=true',
        'NoGitOperation=true'
    )
    Set-Content -LiteralPath $verificationPath -Value $verificationLines -Encoding UTF8

    $reportPath = Join-Path $targetDirectory 'core-release-manifest.csv'
    [pscustomobject][ordered]@{
        Artifact          = $jarPath
        ArtifactSha256    = $jarHash
        ArtifactSizeBytes = $jarSize
        BuiltAtUtc        = $builtAtUtc
        MavenProfile      = 'core-release'
        FlywayVersion     = $ExpectedFlywayVersion
        MigrationCount    = $migrationManifest.Count
        RecruitmentAbsent = $true
        DeferredAbsent    = $true
        VerificationFile  = $verificationPath
    } | Export-Csv -LiteralPath $reportPath -NoTypeInformation -Encoding UTF8

    Write-Host ''
    Write-Host 'Core-release build and JAR verification: PASS' -ForegroundColor Green
    Write-Host "  Artifact          : $jarPath"
    Write-Host "  SHA-256           : $jarHash"
    Write-Host "  Size              : $jarSize bytes"
    Write-Host "  Flyway            : $ExpectedFlywayVersion"
    Write-Host "  Migrations        : $($migrationManifest.Count)"
    Write-Host "  Verification      : $verificationPath"
    Write-Host "  Release manifest  : $reportPath"
    Write-Host ''
    Write-Host 'Recruitment classes: absent.'
    Write-Host "Deferred migrations: absent ($($DeferredMigrationNames -join ', '))."
    Write-Host 'No database connection, migration execution, application startup, Docker build, or Git operation was performed.'
}
catch {
    Write-Host ''
    Write-Host "CORE-RELEASE BUILD FAILED: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
