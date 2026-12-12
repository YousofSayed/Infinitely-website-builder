# One-click OpenCode launcher. Starts in the builder root so project MCP loads.
. (Join-Path $PSScriptRoot "load-env.ps1")
Set-Location (Split-Path -Parent $PSScriptRoot)
& opencode
exit $LASTEXITCODE
