$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
$node = (Get-Command node.exe -ErrorAction Stop).Source
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$env:Path = "$(Split-Path $node);$(Split-Path $npm);$env:Path"
& $node -e "console.log(process.version,process.platform,process.arch); if(+process.versions.node.split('.')[0]<24)process.exit(1)"
if ($LASTEXITCODE -ne 0) { throw "Install Node 24 x64 and reopen PowerShell." }
if (!(Test-Path -LiteralPath .env.local)) { Copy-Item -LiteralPath .env.ims.example -Destination .env.local }
& $npm config get registry --no-workspaces
if ($LASTEXITCODE -ne 0) { throw "Check npm.cmd and the registry." }
& $npm ci --include=optional
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed. Check npm output." }
& $node -e "require('@next/swc-win32-'+process.arch+'-msvc'); console.log('Native SWC loaded')"
if ($LASTEXITCODE -ne 0) { throw "Check Node architecture, Microsoft Visual C++ Redistributable and SWC installation." }
& $npm run dev
