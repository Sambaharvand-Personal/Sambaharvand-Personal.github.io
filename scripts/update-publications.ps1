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

    # Always push as the personal GitHub account, even if gh's active account is another one.
    # The token is passed to git through environment config, never on the command line or in the log.
    $token = (gh auth token --user Sambaharvand-Personal 2>$null)
    if (-not $token) { throw "Not signed in to GitHub as Sambaharvand-Personal (run: gh auth login)" }
    $basic = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("x-access-token:$token"))
    $env:GIT_CONFIG_COUNT = "1"
    $env:GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader"
    $env:GIT_CONFIG_VALUE_0 = "AUTHORIZATION: basic $basic"
    git push --quiet 2>&1 | ForEach-Object { Write-Log "git: $_" }
    $pushCode = $LASTEXITCODE
    Remove-Item Env:GIT_CONFIG_COUNT, Env:GIT_CONFIG_KEY_0, Env:GIT_CONFIG_VALUE_0
    if ($pushCode -ne 0) { throw "git push failed" }
    Write-Log "Pushed updated publications. Done."
}
catch {
    Write-Log "ERROR: $_"
    exit 1
}
