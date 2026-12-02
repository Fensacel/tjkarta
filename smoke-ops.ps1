$ErrorActionPreference = 'Continue'
$base = 'http://localhost:3200'
$dir = Join-Path $PSScriptRoot '.smoke'
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function Write-Json($name, $json) {
  $path = Join-Path $dir $name
  Set-Content -Path $path -Value $json -Encoding ASCII
  return $path
}

function Show-Code($path, $cookieJar) {
  $out = Join-Path $dir 'body.json'
  if ($cookieJar) {
    $code = & curl.exe -s -o $out -w '%{http_code}' -b $cookieJar "$base$path"
  } else {
    $code = & curl.exe -s -o $out -w '%{http_code}' "$base$path"
  }
  "$path -> $code"
}

function Show-Body($path, $cookieJar) {
  if ($cookieJar) { & curl.exe -s -b $cookieJar "$base$path" } else { & curl.exe -s "$base$path" }
  ''
}

function Post-Json($path, $cookieJar, $payloadFile, $saveJar) {
  $out = Join-Path $dir 'body.json'
  $args = @('-s', '-o', $out, '-w', '%{http_code}', '-X', 'POST', "$base$path", '-H', 'content-type: application/json', '--data-binary', "@$payloadFile")
  if ($saveJar) { $args += @('-c', $saveJar) }
  if ($cookieJar) { $args += @('-b', $cookieJar) }
  $code = & curl.exe @args
  "$path -> $code"
}

$adminJar = Join-Path $dir 'admin-cookies.txt'
$driverJar = Join-Path $dir 'driver-cookies.txt'
$passengerJar = Join-Path $dir 'passenger-cookies.txt'

$adminLogin = Write-Json 'login-admin.json' '{"email":"admin@demo.tj","password":"DemoAdmin123"}'
$driverLogin = Write-Json 'login-driver.json' '{"email":"driver@demo.tj","password":"DemoDriver123"}'
$passengerLogin = Write-Json 'login-passenger.json' '{"email":"passenger@demo.tj","password":"DemoPassenger123"}'
$badLogin = Write-Json 'login-bad.json' '{"email":"admin@demo.tj","password":"wrong-password"}'
$shiftEnd = Write-Json 'shift-end.json' '{"action":"end","note":"Smoke test"}'
$shiftStart = Write-Json 'shift-start.json' '{"action":"start"}'
$statusOk = Write-Json 'status-inservice.json' '{"status":"IN_SERVICE","note":"Smoke test status","latitude":-6.2,"longitude":106.82,"publicVisible":true,"photoUrls":[]}'
$statusBad = Write-Json 'status-refuel.json' '{"status":"REFUELING","publicVisible":true,"photoUrls":[]}'
$location = Write-Json 'location.json' '{"latitude":-6.2,"longitude":106.82}'
$incident = Write-Json 'incident.json' '{"category":"HEAVY_TRAFFIC","description":"Smoke test kepadatan kendaraan di jalur lambat.","severity":"MEDIUM","occurredAt":"2026-11-30T02:00:00.000Z","latitude":-6.2,"longitude":106.82,"photoUrls":[]}'

'--- anonymous ---'
Show-Code '/api/admin/stats' $null
Show-Code '/api/public/incidents' $null
Show-Code '/api/public/fleet' $null

'--- admin ---'
Post-Json '/api/auth/login' $null $adminLogin $adminJar
Show-Body '/api/auth/session' $adminJar
foreach ($p in @('/api/admin/stats','/api/admin/fleet?page=1&perPage=5','/api/admin/fleet/map','/api/admin/incidents','/api/admin/drivers','/api/admin/buses','/api/admin/options','/api/admin/maintenance','/api/admin/audit','/api/notifications')) {
  Show-Code $p $adminJar
}
'stats body:'
Show-Body '/api/admin/stats' $adminJar
'fleet body (first 400 chars):'
$fleet = & curl.exe -s -b $adminJar "$base/api/admin/fleet?page=1&perPage=2"
$fleet.Substring(0, [Math]::Min(400, $fleet.Length))

'--- bad login ---'
Post-Json '/api/auth/login' $null $badLogin $null
Get-Content (Join-Path $dir 'body.json')

'--- driver ---'
Post-Json '/api/auth/login' $null $driverLogin $driverJar
foreach ($p in @('/api/driver/me','/api/driver/history','/api/driver/incidents','/api/admin/stats','/api/notifications')) {
  Show-Code $p $driverJar
}
'driver me:'
Show-Body '/api/driver/me' $driverJar

'--- driver actions ---'
Post-Json '/api/driver/shift' $driverJar $shiftEnd $null
Post-Json '/api/driver/shift' $driverJar $shiftStart $null
Post-Json '/api/driver/status' $driverJar $statusOk $null
Post-Json '/api/driver/status' $driverJar $statusBad $null
Get-Content (Join-Path $dir 'body.json')
Post-Json '/api/driver/location' $driverJar $location $null
Post-Json '/api/driver/incidents' $driverJar $incident $null

'--- passenger ---'
Post-Json '/api/auth/login' $null $passengerLogin $passengerJar
Show-Code '/api/driver/me' $passengerJar
Show-Code '/api/admin/fleet' $passengerJar

'--- page routes ---'
foreach ($p in @('/','/routes','/stops','/journey-planner','/fares','/settings','/login','/incidents','/fleet')) {
  $code = & curl.exe -s -o NUL -w '%{http_code}' "$base$p"
  "$p -> $code"
}
foreach ($p in @('/admin','/driver')) {
  $code = & curl.exe -s -o NUL -w '%{http_code} redirect=%{redirect_url}' "$base$p"
  "$p -> $code"
}