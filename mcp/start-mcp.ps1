# Generic stdio MCP launcher. Secrets come from mcp/.env.
# PowerShell itself writes nothing to stdout; stdout is reserved for MCP.
. (Join-Path $PSScriptRoot "load-env.ps1")
& node (Join-Path $PSScriptRoot "src\index.js")
exit $LASTEXITCODE
