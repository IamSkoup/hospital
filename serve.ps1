param([int]$Port=4618,[switch]$NoBrowser,[switch]$AsPagesSubdirectory)
$ErrorActionPreference = 'Stop'
if ($Port -lt 1024 -or $Port -gt 65535) { throw 'Choose a TCP port from 1024 to 65535.' }
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'dist')) + [IO.Path]::DirectorySeparatorChar
if (-not [IO.File]::Exists((Join-Path $root 'index.html'))) { throw 'dist/index.html is missing. Unzip the complete archive.' }
$prefix = if ($AsPagesSubdirectory) { '/kapani/games/hospital46/' } else { '/' }
$types = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json; charset=utf-8'; '.woff2'='font/woff2'; '.ogg'='audio/ogg'; '.png'='image/png';
  '.txt'='text/plain; charset=utf-8'; '.ico'='image/x-icon'; '.svg'='image/svg+xml'
}
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Port)
$listener.ExclusiveAddressUse = $true
function Send-Reply($stream,[string]$status,[string]$mime,[byte[]]$body,[bool]$head) {
  $header = "HTTP/1.1 $status`r`nContent-Type: $mime`r`nContent-Length: $($body.Length)`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`n`r`n"
  $bytes = [Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($bytes,0,$bytes.Length)
  if (-not $head -and $body.Length) { $stream.Write($body,0,$body.Length) }
}
try {
  $listener.Start()
  $url = "http://127.0.0.1:$Port$prefix"
  Write-Host "KapaniPride | Hospital 46"
  Write-Host "$url"
  Write-Host 'Keep this window open while playing. Close it to stop the local server.'
  if (-not $NoBrowser) { Start-Process $url }
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 1900
      $client.SendTimeout = 3000
      $stream = $client.GetStream()
      $reader = [IO.StreamReader]::new($stream,[Text.Encoding]::ASCII,$false,2048,$true)
      $request = $reader.ReadLine()
      if ($request -notmatch '^(GET|HEAD) (/[^ ]{0,1800}) HTTP/1\.[01]$') { continue }
      $head = $Matches[1] -eq 'HEAD'
      $path = [Uri]::UnescapeDataString(($Matches[2] -split '\?',2)[0])
      if (-not $path.StartsWith($prefix,[StringComparison]::Ordinal) -or $path -match '[:\\\x00-\x1f]') {
        Send-Reply $stream '404 Not Found' 'text/plain' ([byte[]]@()) $head
        continue
      }
      $relative = $path.Substring($prefix.Length)
      if (-not $relative) { $relative = 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $relative))
      if (-not $file.StartsWith($root,[StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) {
        Send-Reply $stream '404 Not Found' 'text/plain' ([byte[]]@()) $head
        continue
      }
      $type = $types[[IO.Path]::GetExtension($file)]
      if (-not $type) { $type = 'application/octet-stream' }
      Send-Reply $stream '200 OK' $type ([IO.File]::ReadAllBytes($file)) $head
    } catch [IO.IOException] {
      # Browsers may close a connection for an audio prefetch that was cancelled.
    } catch [System.ArgumentException] {
      # Ignore malformed requests.
    } finally { $client.Dispose() }
  }
} finally { $listener.Stop() }
