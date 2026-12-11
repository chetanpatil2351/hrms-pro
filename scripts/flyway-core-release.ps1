<#
.SYNOPSIS
    Builds the HRMS Pro Flyway core-only release package.

.DESCRIPTION
    Copies the approved core migration set from
    backend/src/main/resources/db/migration into
    backend/target/flyway-core-release, verifies every copied file with
    SHA-256, and writes manifest.csv.

    Included:
      - All historical migrations with version <= 32.9.2 currently present
      - Approved core migrations V36, V38, V39, V40, V42, V43, V44

    Excluded (deferred):
      - V33, V34, V34.1, V37, V41

    V35 is expected to be absent.

    Historical completeness:
      Verified against scripts/core-release-migrations.tsv, the repository
      SHA-256 inventory of the 46 approved core files (39 historical + 7 core).
      Packaging fails if a manifest row is missing, renamed, modified, or
      duplicated, or if an unexpected historical/core migration appears.

    Approved and deferred migrations are additionally validated against their
    exact expected filenames.

    This script performs file packaging only. It does NOT connect to any
    database, execute SQL, invoke Flyway/Maven/tests/Docker/application
    startup, or perform Git operations.

    Approval boundaries:
      Gate R1 - read-only source/history/catalog audit, plus migration
                execution ONLY on a disposable restored database clone for
                rehearsal. Clone rehearsal is not read-only, but it is never
                production. Gate R1 authorizes no production database access
                or execution.
      Gate R2 - the only gate that authorizes production V27.1 recovery,
                after successful clone rehearsal and backup verification.

    This packaging script performs no database access and does not advance
    either approval gate.

.NOTES
    Requires Windows PowerShell 5.1 or PowerShell 7+.
#>

[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$HistoricalCeiling = [long[]]@(32, 9, 2)
$ExpectedManifestPath = Join-Path $PSScriptRoot 'core-release-migrations.tsv'

# Version -> exact expected filename. Any version present under a different
# filename is a packaging failure.
$ApprovedCoreFilenames = [ordered]@{
    '36' = 'V36__performance_module.sql'
    '38' = 'V38__seed_free_trial_plan.sql'
    '39' = 'V39__harden_authentication_and_bootstrap_rls.sql'
    '40' = 'V40__create_login_attempts.sql'
    '42' = 'V42__create_reimbursements_module.sql'
    '43' = 'V43__add_salary_advance_repayment_constraints.sql'
    '44' = 'V44__harden_payroll_composite_fks.sql'
}

$DeferredFilenames = [ordered]@{
    '33' = 'V33__recruitment_audit_tenant_fk_hardening.sql'
    '34' = 'V34__recruitment_rls_rbac_hardening.sql'
    '34.1' = 'V34.1__drop_legacy_job_requisition_fk.sql'
    '37' = 'V37__add_recruitment_stage_and_history.sql'
    '41' = 'V41__rls_recruitment_and_performance.sql'
}

$RecruitmentBaseVersions = @('25', '26', '27', '27.1')

function Stop-Packaging {
    param([Parameter(Mandatory = $true)][string]$Message)
    throw "[flyway-core-release] $Message"
}

function ConvertTo-VersionInfo {
    param([Parameter(Mandatory = $true)][string]$RawVersion)

    if ($RawVersion -notmatch '^\d+(?:[._]\d+)*$') {
        Stop-Packaging "Invalid version notation '$RawVersion'."
    }

    $components = New-Object 'System.Collections.Generic.List[long]'
    foreach ($part in ($RawVersion -split '[._]')) {
        $value = 0L
        if (-not [long]::TryParse($part, [ref]$value)) {
            Stop-Packaging "Version component '$part' in '$RawVersion' is not a valid integer."
        }
        [void]$components.Add($value)
    }

    # Treat trailing zero components as equivalent (for example 32.9.0 = 32.9).
    while ($components.Count -gt 1 -and $components[$components.Count - 1] -eq 0) {
        $components.RemoveAt($components.Count - 1)
    }

    $normalizedParts = New-Object 'System.Collections.Generic.List[string]'
    foreach ($component in $components) {
        [void]$normalizedParts.Add($component.ToString())
    }

    return [pscustomobject]@{
        Version    = ($normalizedParts -join '.')
        Components = [long[]]$components.ToArray()
    }
}

function Compare-VersionComponents {
    param(
        [Parameter(Mandatory = $true)][long[]]$Left,
        [Parameter(Mandatory = $true)][long[]]$Right
    )

    $count = [Math]::Max($Left.Count, $Right.Count)
    for ($index = 0; $index -lt $count; $index++) {
        $leftValue = 0L
        $rightValue = 0L
        if ($index -lt $Left.Count) { $leftValue = $Left[$index] }
        if ($index -lt $Right.Count) { $rightValue = $Right[$index] }
        if ($leftValue -lt $rightValue) { return -1 }
        if ($leftValue -gt $rightValue) { return 1 }
    }
    return 0
}

function Get-RequiredMigration {
    param(
        [Parameter(Mandatory = $true)][string]$Version,
        [Parameter(Mandatory = $true)][string]$ExpectedFilename,
        [Parameter(Mandatory = $true)][string]$Kind,
        [Parameter(Mandatory = $true)]$Migrations
    )

    $versionMatches = @($Migrations | Where-Object { $_.Version -eq $Version })
    if ($versionMatches.Count -eq 0) {
        Stop-Packaging "$Kind migration V$Version is missing (expected '$ExpectedFilename')."
    }
    if ($versionMatches.Count -gt 1) {
        Stop-Packaging "$Kind migration V$Version appears $($versionMatches.Count) times; expected exactly one file named '$ExpectedFilename'."
    }

    $actualFilename = $versionMatches[0].Filename
    if (-not [string]::Equals($actualFilename, $ExpectedFilename, [System.StringComparison]::Ordinal)) {
        Stop-Packaging "$Kind migration V$Version has unexpected filename '$actualFilename'; expected '$ExpectedFilename'."
    }

    return $versionMatches[0]
}

function Get-ExpectedManifest {
    param([Parameter(Mandatory = $true)][string]$ManifestPath)

    if (-not (Test-Path -LiteralPath $ManifestPath -PathType Leaf)) {
        Stop-Packaging "Expected migration manifest was not found: '$ManifestPath'."
    }

    $rows = @(Import-Csv -LiteralPath $ManifestPath -Delimiter "`t")
    if ($rows.Count -eq 0) {
        Stop-Packaging "Expected migration manifest '$ManifestPath' is empty."
    }

    $expectedColumns = @('version', 'script', 'sha256', 'flyway_crc')
    $actualColumns = @($rows[0].PSObject.Properties.Name)
    foreach ($column in $expectedColumns) {
        if ($actualColumns -notcontains $column) {
            Stop-Packaging "Expected migration manifest '$ManifestPath' is missing column '$column'."
        }
    }

    $seenVersions = @{}
    $seenFilenames = @{}
    $entries = New-Object 'System.Collections.Generic.List[object]'

    foreach ($row in $rows) {
        $rawVersion = [string]$row.version
        $filename = [string]$row.script
        $sha256 = ([string]$row.sha256).ToLowerInvariant()

        if ([string]::IsNullOrWhiteSpace($rawVersion)) {
            Stop-Packaging "Expected migration manifest '$ManifestPath' contains an empty version."
        }
        if ([string]::IsNullOrWhiteSpace($filename)) {
            Stop-Packaging "Expected migration manifest V$rawVersion has an empty script name."
        }
        if ($sha256 -notmatch '^[0-9a-f]{64}$') {
            Stop-Packaging "Expected migration manifest V$rawVersion '$filename' has an invalid SHA-256."
        }
        if (-not $filename.EndsWith('.sql', [System.StringComparison]::OrdinalIgnoreCase)) {
            Stop-Packaging "Expected migration manifest V$rawVersion '$filename' is not a .sql file."
        }

        $versionInfo = ConvertTo-VersionInfo -RawVersion $rawVersion
        if ($seenVersions.ContainsKey($versionInfo.Version)) {
            Stop-Packaging "Expected migration manifest contains duplicate version V$($versionInfo.Version)."
        }
        if ($seenFilenames.ContainsKey($filename)) {
            Stop-Packaging "Expected migration manifest contains duplicate filename '$filename'."
        }

        $seenVersions[$versionInfo.Version] = $true
        $seenFilenames[$filename] = $true

        [void]$entries.Add([pscustomobject]@{
            Version    = $versionInfo.Version
            Components = $versionInfo.Components
            Filename   = $filename
            SHA256     = $sha256
        })
    }

    return $entries
}

function Assert-ManifestMatchesSource {
    param(
        [Parameter(Mandatory = $true)]$ManifestEntries,
        [Parameter(Mandatory = $true)]$Migrations,
        [Parameter(Mandatory = $true)][string]$ManifestPath
    )

    $manifestByVersion = @{}
    foreach ($entry in $ManifestEntries) {
        $manifestByVersion[$entry.Version] = $entry
    }

    foreach ($migration in $Migrations) {
        $isDeferred = $DeferredFilenames.Contains($migration.Version)
        $isExpected = $manifestByVersion.ContainsKey($migration.Version)

        if ($isDeferred) {
            if ($isExpected) {
                Stop-Packaging "Deferred migration V$($migration.Version) must not appear in '$ManifestPath'."
            }
            continue
        }

        if (-not $isExpected) {
            Stop-Packaging "Migration V$($migration.Version) ($($migration.Filename)) is not listed in '$ManifestPath'. Refusing an unverified historical or core migration."
        }

        $expectedEntry = $manifestByVersion[$migration.Version]
        if (-not [string]::Equals($migration.Filename, $expectedEntry.Filename, [System.StringComparison]::Ordinal)) {
            Stop-Packaging "Manifest V$($migration.Version) expects '$($expectedEntry.Filename)' but source has '$($migration.Filename)'."
        }

        $actualHash = (Get-FileHash -LiteralPath $migration.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        if (-not [string]::Equals($actualHash, $expectedEntry.SHA256, [System.StringComparison]::Ordinal)) {
            Stop-Packaging "Manifest checksum mismatch for V$($migration.Version) '$($migration.Filename)': source $actualHash, manifest $($expectedEntry.SHA256)."
        }
    }

    foreach ($entry in $ManifestEntries) {
        $versionMatches = @($Migrations | Where-Object { $_.Version -eq $entry.Version })
        if ($versionMatches.Count -ne 1) {
            Stop-Packaging "Manifest V$($entry.Version) '$($entry.Filename)' is missing from the source migration directory."
        }
    }
}

function Get-SafePathEntry {
    param([Parameter(Mandatory = $true)][string]$Path)

    $fullPath = [System.IO.Path]::GetFullPath($Path)
    $parentPath = [System.IO.Path]::GetDirectoryName($fullPath)
    $leafName = [System.IO.Path]::GetFileName($fullPath)

    if ([string]::IsNullOrWhiteSpace($parentPath) -or [string]::IsNullOrWhiteSpace($leafName)) {
        Stop-Packaging "Path safety check failed: '$fullPath' has no usable parent or leaf name."
    }

    if (-not (Test-Path -LiteralPath $parentPath)) {
        return [pscustomobject]@{
            Exists         = $false
            IsReparsePoint = $false
            IsDirectory    = $false
        }
    }
    if (-not (Test-Path -LiteralPath $parentPath -PathType Container)) {
        Stop-Packaging "Path safety check failed: parent path '$parentPath' is not a directory."
    }

    try {
        $entry = Get-ChildItem -LiteralPath $parentPath -Force -ErrorAction Stop |
            Where-Object { $_.Name -ieq $leafName } |
            Select-Object -First 1
    }
    catch {
        Stop-Packaging "Path safety check failed while inspecting '$fullPath': $($_.Exception.Message)"
    }

    if ($null -eq $entry) {
        return [pscustomobject]@{
            Exists         = $false
            IsReparsePoint = $false
            IsDirectory    = $false
        }
    }

    return [pscustomobject]@{
        Exists         = $true
        IsReparsePoint = (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
        IsDirectory    = [bool]$entry.PSIsContainer
    }
}

function Assert-SafeOutputPaths {
    param(
        [Parameter(Mandatory = $true)][string]$ProjectRootPath,
        [Parameter(Mandatory = $true)][string]$TargetPath,
        [Parameter(Mandatory = $true)][string]$OutputPath
    )

    $projectRootRoot = [System.IO.Path]::GetFullPath($ProjectRootPath)
    $targetRoot = [System.IO.Path]::GetFullPath($TargetPath)
    $outputRoot = [System.IO.Path]::GetFullPath($OutputPath)
    $backendRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRootRoot 'backend'))
    $expectedTargetRoot = [System.IO.Path]::GetFullPath((Join-Path $backendRoot 'target'))
    $separator = [System.IO.Path]::DirectorySeparatorChar

    if (-not [string]::Equals($targetRoot, $expectedTargetRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Packaging "Unsafe path: target '$targetRoot' is not the expected target '$expectedTargetRoot' beneath project root '$projectRootRoot'."
    }

    if (-not $outputRoot.StartsWith($targetRoot + $separator, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Packaging "Unsafe output path: '$outputRoot' is not contained within '$targetRoot'."
    }
    if (-not [string]::Equals([System.IO.Path]::GetDirectoryName($outputRoot), $targetRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Packaging "Unsafe output path: '$outputRoot' is not a direct child of '$targetRoot'."
    }
    if (-not [string]::Equals([System.IO.Path]::GetFileName($outputRoot), 'flyway-core-release', [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Packaging "Unsafe output path: '$outputRoot' does not use the dedicated output directory name."
    }

    # GetFullPath normalizes the lexical path only; it does not resolve reparse
    # points. Inspect each existing component from the project root down to the
    # output so a junction or symbolic link at these levels cannot redirect
    # deletion or writes outside the intended backend/target path.
    $ancestorChecks = @(
        [pscustomobject]@{ Label = 'project root'; Path = $projectRootRoot },
        [pscustomobject]@{ Label = 'backend directory'; Path = $backendRoot }
    )
    foreach ($ancestor in $ancestorChecks) {
        $ancestorEntry = Get-SafePathEntry -Path $ancestor.Path
        if (-not $ancestorEntry.Exists) {
            Stop-Packaging "Unsafe path: required $($ancestor.Label) '$($ancestor.Path)' does not exist."
        }
        if ($ancestorEntry.IsReparsePoint) {
            Stop-Packaging "Unsafe path: $($ancestor.Label) '$($ancestor.Path)' is a reparse point, symbolic link, or junction. Refusing to continue."
        }
        if (-not $ancestorEntry.IsDirectory) {
            Stop-Packaging "Unsafe path: $($ancestor.Label) '$($ancestor.Path)' exists but is not a directory."
        }
    }

    $targetEntry = Get-SafePathEntry -Path $targetRoot
    if ($targetEntry.Exists) {
        if ($targetEntry.IsReparsePoint) {
            Stop-Packaging "Unsafe path: backend/target '$targetRoot' is a reparse point, symbolic link, or junction. Refusing to continue."
        }
        if (-not $targetEntry.IsDirectory) {
            Stop-Packaging "Unsafe path: backend/target '$targetRoot' exists but is not a directory."
        }
    }

    $outputEntry = Get-SafePathEntry -Path $outputRoot
    if ($outputEntry.Exists) {
        if ($outputEntry.IsReparsePoint) {
            Stop-Packaging "Unsafe path: output directory '$outputRoot' is a reparse point, symbolic link, or junction. Refusing to delete, overwrite, or write through it."
        }
        if (-not $outputEntry.IsDirectory) {
            Stop-Packaging "Unsafe path: output directory '$outputRoot' exists but is not a directory."
        }
    }
}

try {
    # Resolve paths from the script location, never from the current directory.
    $scriptDirectory = $PSScriptRoot
    if ([string]::IsNullOrWhiteSpace($scriptDirectory)) {
        Stop-Packaging 'Cannot determine $PSScriptRoot. Run the script from its .ps1 file.'
    }

    $projectRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $scriptDirectory))
    $backendPom = Join-Path $projectRoot 'backend\pom.xml'
    $migrationDirectory = [System.IO.Path]::GetFullPath((Join-Path $projectRoot 'backend\src\main\resources\db\migration'))

    if (-not (Test-Path -LiteralPath $backendPom -PathType Leaf)) {
        Stop-Packaging "Project root validation failed: '$backendPom' was not found."
    }
    if (-not (Test-Path -LiteralPath $migrationDirectory -PathType Container)) {
        Stop-Packaging "Migration source directory was not found: '$migrationDirectory'."
    }

    $backendTargetDirectory = [System.IO.Path]::GetFullPath((Join-Path $projectRoot 'backend\target'))
    $outputDirectory = [System.IO.Path]::GetFullPath((Join-Path $backendTargetDirectory 'flyway-core-release'))

    if (-not ([string]::Equals([System.IO.Path]::GetFileName($outputDirectory), 'flyway-core-release', [System.StringComparison]::OrdinalIgnoreCase))) {
        Stop-Packaging "Output directory validation failed: unexpected leaf name '$outputDirectory'."
    }
    if (-not ([string]::Equals([System.IO.Path]::GetDirectoryName($outputDirectory), $backendTargetDirectory, [System.StringComparison]::OrdinalIgnoreCase))) {
        Stop-Packaging "Output directory validation failed: '$outputDirectory' is not directly under '$backendTargetDirectory'."
    }
    if ([string]::Equals($outputDirectory, $migrationDirectory, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Packaging 'Refusing to use the migration source directory as the output directory.'
    }

    # Fail closed before any later deletion, directory creation, or file copy if
    # any component from the project root through the output is a reparse point.
    Assert-SafeOutputPaths -ProjectRootPath $projectRoot -TargetPath $backendTargetDirectory -OutputPath $outputDirectory

    # Parse every .sql file in the migration source.
    $sourceFiles = @(Get-ChildItem -LiteralPath $migrationDirectory -File -Filter '*.sql')
    if ($sourceFiles.Count -eq 0) {
        Stop-Packaging "No .sql migrations were found in '$migrationDirectory'."
    }

    $migrations = New-Object 'System.Collections.Generic.List[object]'
    foreach ($sourceFile in $sourceFiles) {
        $nameMatch = [regex]::Match(
            $sourceFile.Name,
            '^V(?<version>\d+(?:[._]\d+)*)__(?<description>.+)\.sql$',
            [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
        )
        if (-not $nameMatch.Success) {
            Stop-Packaging "Unrecognized migration filename '$($sourceFile.Name)'. Expected V<version>__<description>.sql."
        }

        $versionInfo = ConvertTo-VersionInfo -RawVersion $nameMatch.Groups['version'].Value
        [void]$migrations.Add([pscustomobject]@{
            Version    = $versionInfo.Version
            Components = $versionInfo.Components
            Filename   = $sourceFile.Name
            FullName   = $sourceFile.FullName
        })
    }

    # Sort numerically; underscore and dot notation are equivalent separators.
    for ($index = 1; $index -lt $migrations.Count; $index++) {
        $current = $migrations[$index]
        $scan = $index - 1
        while ($scan -ge 0) {
            $comparison = Compare-VersionComponents -Left $migrations[$scan].Components -Right $current.Components
            if ($comparison -le 0) { break }
            $migrations[$scan + 1] = $migrations[$scan]
            $scan--
        }
        $migrations[$scan + 1] = $current
    }

    # Reject duplicate versions after normalization (for example V19_1 vs V19.1).
    $duplicateGroups = @($migrations | Group-Object -Property Version | Where-Object { $_.Count -gt 1 })
    if ($duplicateGroups.Count -gt 0) {
        $details = @()
        foreach ($group in $duplicateGroups) {
            $names = @($group.Group | ForEach-Object { $_.Filename })
            $details += "V$($group.Name) [$($names -join ', ')]"
        }
        Stop-Packaging "Duplicate migration version(s) detected after normalization: $($details -join '; ')."
    }

    # Deferred versions are excluded, but their source files must still exist
    # exactly once and with the exact expected filename.
    $deferredMigrations = New-Object 'System.Collections.Generic.List[object]'
    foreach ($deferredVersion in $DeferredFilenames.Keys) {
        $deferredParams = @{
            Version          = $deferredVersion
            ExpectedFilename = $DeferredFilenames[$deferredVersion]
            Kind             = 'Deferred'
            Migrations       = $migrations
        }
        $deferredMigration = Get-RequiredMigration @deferredParams
        [void]$deferredMigrations.Add($deferredMigration)
    }

    # Every approved core migration must exist exactly once with its exact
    # expected filename.
    foreach ($approvedVersion in $ApprovedCoreFilenames.Keys) {
        if ($DeferredFilenames.Contains($approvedVersion)) {
            Stop-Packaging "Configuration conflict: V$approvedVersion is both approved and deferred."
        }
        $approvedParams = @{
            Version          = $approvedVersion
            ExpectedFilename = $ApprovedCoreFilenames[$approvedVersion]
            Kind             = 'Approved core'
            Migrations       = $migrations
        }
        $null = Get-RequiredMigration @approvedParams
    }

    # Historical and core completeness is checked against the repository
    # SHA-256 inventory reconciled with the Gate R1 clone history.
    $manifestEntries = Get-ExpectedManifest -ManifestPath $ExpectedManifestPath
    Assert-ManifestMatchesSource -ManifestEntries $manifestEntries -Migrations $migrations -ManifestPath $ExpectedManifestPath

    # V35 is an intentional gap and must not reappear.
    $v35Migrations = @($migrations | Where-Object { $_.Version -eq '35' })
    if ($v35Migrations.Count -gt 0) {
        $names = @($v35Migrations | ForEach-Object { $_.Filename })
        Stop-Packaging "V35 must be absent, but source file(s) were found: $($names -join ', ')."
    }

    # Anything above 32.9.2 must be explicitly approved or explicitly deferred.
    $unexpectedMigrations = @($migrations | Where-Object {
        $aboveCeiling = (Compare-VersionComponents -Left $_.Components -Right $HistoricalCeiling) -gt 0
        $notApproved = -not $ApprovedCoreFilenames.Contains($_.Version)
        $notDeferred = -not $DeferredFilenames.Contains($_.Version)
        $aboveCeiling -and $notApproved -and $notDeferred
    })
    if ($unexpectedMigrations.Count -gt 0) {
        $details = @()
        foreach ($migration in $unexpectedMigrations) {
            $details += "V$($migration.Version) ($($migration.Filename))"
        }
        Stop-Packaging "Unexpected migration(s) above V32.9.2 outside the approved/deferred lists: $($details -join ', ')."
    }

    $includedMigrations = New-Object 'System.Collections.Generic.List[object]'
    foreach ($migration in $migrations) {
        if ($DeferredFilenames.Contains($migration.Version)) { continue }
        $isApprovedCore = $ApprovedCoreFilenames.Contains($migration.Version)
        $isHistorical = (Compare-VersionComponents -Left $migration.Components -Right $HistoricalCeiling) -le 0
        if ($isApprovedCore -or $isHistorical) {
            [void]$includedMigrations.Add($migration)
        }
    }

    if ($includedMigrations.Count -eq 0) {
        Stop-Packaging 'No migrations qualified for the core release package.'
    }

    $includedVersions = @($includedMigrations | ForEach-Object { $_.Version })
    $manifestVersions = @($manifestEntries | ForEach-Object { $_.Version })
    if ($includedVersions.Count -ne $manifestVersions.Count) {
        Stop-Packaging "Core release inclusion count $($includedVersions.Count) does not match manifest count $($manifestVersions.Count)."
    }
    foreach ($manifestVersion in $manifestVersions) {
        if ($includedVersions -notcontains $manifestVersion) {
            Stop-Packaging "Manifest migration V$manifestVersion was not included in the core release package."
        }
    }

    # Re-validate immediately before deleting or creating anything.
    Assert-SafeOutputPaths -ProjectRootPath $projectRoot -TargetPath $backendTargetDirectory -OutputPath $outputDirectory

    # Recreate only the dedicated package directory inside backend/target.
    if (Test-Path -LiteralPath $outputDirectory) {
        # The package directory is flat. Validate every direct entry before any
        # deletion, and never recurse: a nested link/junction or unexpected
        # subdirectory must not redirect deletion outside the output directory.
        $existingEntries = @(Get-ChildItem -LiteralPath $outputDirectory -Force -ErrorAction Stop)
        foreach ($entry in $existingEntries) {
            if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
                Stop-Packaging "Unsafe output directory content: '$($entry.FullName)' is a reparse point, symbolic link, or junction. Refusing to delete it."
            }
            if ($entry.PSIsContainer) {
                Stop-Packaging "Unsafe output directory content: '$($entry.FullName)' is a subdirectory. The package directory must be flat; refusing recursive deletion."
            }
        }
        foreach ($entry in $existingEntries) {
            Remove-Item -LiteralPath $entry.FullName -Force -ErrorAction Stop
        }
        Remove-Item -LiteralPath $outputDirectory -Force -ErrorAction Stop
    }
    [void][System.IO.Directory]::CreateDirectory($outputDirectory)

    # Re-validate after creation and before any file copy or manifest write.
    Assert-SafeOutputPaths -ProjectRootPath $projectRoot -TargetPath $backendTargetDirectory -OutputPath $outputDirectory

    $manifestPath = Join-Path $outputDirectory 'manifest.csv'
    $manifestRows = New-Object 'System.Collections.Generic.List[object]'

    foreach ($migration in $includedMigrations) {
        $destinationPath = Join-Path $outputDirectory $migration.Filename

        $isRecruitmentBase = $RecruitmentBaseVersions -contains $migration.Version
        if ($isRecruitmentBase) {
            $category = 'Recruitment-base (required prerequisite; expected applied)'
            $recruitmentFlag = 'Yes'
        } elseif ($ApprovedCoreFilenames.Contains($migration.Version)) {
            $category = 'Core'
            $recruitmentFlag = 'No'
        } else {
            $category = 'Historical'
            $recruitmentFlag = 'No'
        }

        $sourceHashBefore = (Get-FileHash -LiteralPath $migration.FullName -Algorithm SHA256).Hash
        Copy-Item -LiteralPath $migration.FullName -Destination $destinationPath -Force

        if (-not (Test-Path -LiteralPath $destinationPath -PathType Leaf)) {
            Stop-Packaging "Copy verification failed: '$destinationPath' was not created."
        }

        $destinationHash = (Get-FileHash -LiteralPath $destinationPath -Algorithm SHA256).Hash
        $sourceHashAfter = (Get-FileHash -LiteralPath $migration.FullName -Algorithm SHA256).Hash

        if (($sourceHashBefore -ne $destinationHash) -or ($sourceHashBefore -ne $sourceHashAfter)) {
            Stop-Packaging "SHA-256 verification failed for '$($migration.Filename)'. Source and copy do not match."
        }

        [void]$manifestRows.Add([pscustomobject][ordered]@{
            Version            = $migration.Version
            Filename           = $migration.Filename
            Category           = $category
            RecruitmentRelated = $recruitmentFlag
            SHA256             = $sourceHashBefore.ToLowerInvariant()
        })
    }

    $manifestRows | Export-Csv -LiteralPath $manifestPath -NoTypeInformation -Encoding UTF8

    if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
        Stop-Packaging "Manifest verification failed: '$manifestPath' was not created."
    }

    $manifestCheck = @(Import-Csv -LiteralPath $manifestPath)
    if ($manifestCheck.Count -ne $manifestRows.Count) {
        Stop-Packaging "Manifest verification failed: expected $($manifestRows.Count) rows, found $($manifestCheck.Count)."
    }

    $expectedColumns = @('Version', 'Filename', 'Category', 'RecruitmentRelated', 'SHA256')
    $actualColumns = @($manifestCheck[0].PSObject.Properties.Name)
    foreach ($column in $expectedColumns) {
        if ($actualColumns -notcontains $column) {
            Stop-Packaging "Manifest verification failed: missing column '$column'."
        }
    }

    Write-Host ''
    Write-Host 'Flyway core-only release package created (file operations only).' -ForegroundColor Green
    Write-Host "  Project root : $projectRoot"
    Write-Host "  Source       : $migrationDirectory"
    Write-Host "  Output       : $outputDirectory"
    Write-Host "  Manifest     : $manifestPath"
    Write-Host ''
    Write-Host "Included migrations ($($manifestRows.Count)):"
    foreach ($row in $manifestRows) {
        Write-Host ("  V{0,-9} {1,-58} {2}" -f $row.Version, $row.Filename, $row.Category)
    }
    Write-Host ''
    Write-Host "Deferred migrations (not copied) ($($deferredMigrations.Count)):"
    foreach ($migration in $deferredMigrations) {
        Write-Host ("  V{0,-9} {1}" -f $migration.Version, $migration.Filename)
    }
    Write-Host ''
    Write-Host 'V35: absent as expected.'
    Write-Host "Historical completeness: verified against $ExpectedManifestPath ($($manifestEntries.Count) files)." -ForegroundColor Green
    Write-Host "SHA-256 verification: $($manifestRows.Count) copied file(s) match their sources and the repository manifest."
    Write-Host 'No database connection, SQL execution, Flyway run, Maven build, test, Docker, or application startup was performed.'
    Write-Host 'Gate R1 / Gate R2 status is unchanged by this packaging script.'
}
catch {
    Write-Host ''
    Write-Host "PACKAGING FAILED: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
