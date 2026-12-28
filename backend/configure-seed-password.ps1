$ErrorActionPreference = 'Stop'

$backendRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$envPath = Join-Path $backendRoot '.env'

if (-not (Test-Path -LiteralPath $envPath)) {
  throw 'backend/.env is missing. Configure the database first.'
}

$current = [System.IO.File]::ReadAllText($envPath)
if ($current -match '(?m)^SEED_DEMO_PASSWORD=') {
  throw 'SEED_DEMO_PASSWORD is already configured. Refusing to replace it.'
}

$securePassword = Read-Host 'Seed demo-account password (hidden; minimum 12 characters)' -AsSecureString
$passwordPointer = [IntPtr]::Zero
$password = $null

try {
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  if ($password.Length -lt 12 -or $password.Contains("`r") -or $password.Contains("`n")) {
    throw 'The seed password must contain at least 12 characters on one line.'
  }

  $escaped = ConvertTo-Json -InputObject $password -Compress
  $newline = [Environment]::NewLine
  $append = ''
  if (-not $current.EndsWith("`n") -and -not $current.EndsWith("`r")) { $append += $newline }
  $append += "SEED_DEMO_PASSWORD=$escaped$newline"
  [System.IO.File]::AppendAllText($envPath, $append, (New-Object System.Text.UTF8Encoding($false)))
  Write-Output 'Seed password configured locally. The password was not displayed.'
}
finally {
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  if ($securePassword) { $securePassword.Dispose() }
  if ($password) { $password = $null }
}
