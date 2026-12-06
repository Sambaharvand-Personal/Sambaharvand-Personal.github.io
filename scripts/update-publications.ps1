# Monthly refresh of the website's publication list from Google Scholar.
# Run by the Windows scheduled task "Website - Update publications".
# Pulls the latest site, re-reads Google Scholar, and pushes only if something changed.
# Log: %LOCALAPPDATA%\WebsitePublications\update.log

$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $env:LOCALAPPDATA "WebsitePublications"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir "update.log"

function Write-Log([string]$msg) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Out-File -FilePath $log -Append -Encoding utf8
}

try {
    Set-Location $repo
    Write-Log "Start"

    git pull --quiet --rebase 2>&1 | ForEach-Object { Write-Log "git: $_" }
    if ($LASTEXITCODE -ne 0) { throw "git pull failed" }

    $out = python -I scripts/update_scholar.py 2>&1
    $code = $LASTEXITCODE
    $out | ForEach-Object { Write-Log "scholar: $_" }
    if ($code -ne 0) { throw "update_scholar.py exited with $code (list left unchanged)" }

    git diff --quiet -- assets/data/publications.json
    if ($LASTEXITCODE -eq 0) {
        Write-Log "No changes. Done."
        exit 0
    }

    git add assets/data/publications.json
    git commit --quiet -m "Update publications from Google Scholar" 2>&1 | ForEach-Object { Write-Log "git: $_" }
    git push --quiet 2>&1 | ForEach-Object { Write-Log "git: $_" }
    if ($LASTEXITCODE -ne 0) { throw "git push failed" }
    Write-Log "Pushed updated publications. Done."
}
catch {
    Write-Log "ERROR: $_"
    exit 1
}
