$ErrorActionPreference = 'Stop'

$backendRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$envPath = Join-Path $backendRoot '.env'

if (Test-Path -LiteralPath $envPath) {
  throw 'backend/.env already exists. Refusing to overwrite existing configuration.'
}

$dbUser = Read-Host 'MySQL username'
if ([string]::IsNullOrWhiteSpace($dbUser) -or $dbUser.Contains("`r") -or $dbUser.Contains("`n")) {
  throw 'A valid MySQL username is required.'
}

$securePassword = Read-Host 'MySQL password (input is hidden)' -AsSecureString
$passwordPointer = [IntPtr]::Zero
$password = $null
$jwtBytes = New-Object byte[] 48
$random = [System.Security.Cryptography.RandomNumberGenerator]::Create()

try {
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  if ([string]::IsNullOrEmpty($password) -or $password.Contains("`r") -or $password.Contains("`n")) {
    throw 'A non-empty single-line MySQL password is required.'
  }

  $random.GetBytes($jwtBytes)
  $jwtSecret = [Convert]::ToBase64String($jwtBytes)
  $userValue = ConvertTo-Json -InputObject $dbUser -Compress
  $passwordValue = ConvertTo-Json -InputObject $password -Compress
  $jwtValue = ConvertTo-Json -InputObject $jwtSecret -Compress
  $content = @(
    'PORT=3000'
    'NODE_ENV=development'
    'DB_HOST=127.0.0.1'
    'DB_PORT=3306'
    'DB_NAME=powergrid_db'
    "DB_USER=$userValue"
    "DB_PASSWORD=$passwordValue"
    "JWT_SECRET=$jwtValue"
    'JWT_EXPIRES_IN=8h'
    'CORS_ORIGIN=http://localhost:8080'
  )
  [System.IO.File]::WriteAllLines($envPath, $content, (New-Object System.Text.UTF8Encoding($false)))

  $acl = Get-Acl -LiteralPath $envPath
  $acl.SetAccessRuleProtection($true, $false)
  $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
    $identity,
    [System.Security.AccessControl.FileSystemRights]::FullControl,
    [System.Security.AccessControl.AccessControlType]::Allow
  )
  $acl.SetAccessRule($rule)
  Set-Acl -LiteralPath $envPath -AclObject $acl
  Write-Output 'backend/.env configured. Password and JWT secret were not displayed.'
}
finally {
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  if ($securePassword) { $securePassword.Dispose() }
  if ($password) { $password = $null }
  [Array]::Clear($jwtBytes, 0, $jwtBytes.Length)
  $random.Dispose()
}
