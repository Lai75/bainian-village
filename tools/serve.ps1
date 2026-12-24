# Bainian Village 2.0 - Zero-Dependency Local Server (Static + Realtime Sync + JSON Persistence)
# Usage: powershell -ExecutionPolicy Bypass -File tools\serve.ps1
param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot),
  [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath($Root)
$DataDir = Join-Path $Root "data"
if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir -Force | Out-Null }
$DbFile = Join-Path $DataDir "village.json"

$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.mjs'  = 'text/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.svg'  = 'image/svg+xml'
  '.ico'  = 'image/x-icon'
  '.glb'  = 'model/gltf-binary'
}

$rooms = @{}
if (Test-Path $DbFile) {
  try {
    $raw = [IO.File]::ReadAllText($DbFile, [Text.Encoding]::UTF8)
    $parsed = $raw | ConvertFrom-Json
    if ($parsed -and $parsed.rooms) {
      foreach ($prop in $parsed.rooms.PSObject.Properties) {
        $hMap = @{}
        if ($prop.Value.houses) {
          foreach ($hp in $prop.Value.houses.PSObject.Properties) {
            $hMap[$hp.Name] = $hp.Value
          }
        }
        $rooms[$prop.Name] = @{
          houses  = $hMap
          players = @{}
          events  = New-Object System.Collections.ArrayList
          seq     = 1
        }
      }
    }
  } catch {
    Write-Warning "Could not parse existing village.json, starting fresh."
  }
}

function Get-Room([string]$roomId) {
  if ([string]::IsNullOrWhiteSpace($roomId)) { $roomId = "2027" }
  if (-not $rooms.ContainsKey($roomId)) {
    $rooms[$roomId] = @{
      houses  = @{}
      players = @{}
      events  = New-Object System.Collections.ArrayList
      seq     = 1
    }
  }
  return $rooms[$roomId]
}

$script:dirty = $false
$script:lastSave = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()

function Save-Db([bool]$force = $false) {
  $now = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
  if (-not $force -and (-not $script:dirty -or ($now - $script:lastSave -lt 2500))) { return }
  try {
    $outRooms = @{}
    foreach ($k in $rooms.Keys) {
      $outRooms[$k] = @{ houses = $rooms[$k].houses }
    }
    $json = @{ updatedAt = $now; rooms = $outRooms } | ConvertTo-Json -Depth 16 -Compress
    [IO.File]::WriteAllText($DbFile, $json, (New-Object System.Text.UTF8Encoding($false)))
    $script:dirty = $false
    $script:lastSave = $now
  } catch {}
}

function Write-HttpResponse($stream, [int]$code, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  if ($null -eq $bodyBytes) { $bodyBytes = [byte[]]@() }
  $header = "HTTP/1.1 $code $statusText`r`n" +
            "Content-Type: $contentType`r`n" +
            "Content-Length: $($bodyBytes.Length)`r`n" +
            "Access-Control-Allow-Origin: *`r`n" +
            "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`n" +
            "Access-Control-Allow-Headers: Content-Type`r`n" +
            "Connection: close`r`n`r`n"
  $hBytes = [Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($hBytes, 0, $hBytes.Length)
  if ($bodyBytes.Length -gt 0) {
    $stream.Write($bodyBytes, 0, $bodyBytes.Length)
  }
  $stream.Flush()
}

function Write-JsonResponse($stream, $obj, [int]$code = 200) {
  $json = $obj | ConvertTo-Json -Depth 16 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  Write-HttpResponse $stream $code "OK" "application/json; charset=utf-8" $bytes
}

function Parse-Query([string]$qStr) {
  $res = @{}
  if ([string]::IsNullOrWhiteSpace($qStr)) { return $res }
  foreach ($part in $qStr.TrimStart('?').Split('&')) {
    if ([string]::IsNullOrWhiteSpace($part)) { continue }
    $kv = $part.Split('=', 2)
    $k = [Uri]::UnescapeDataString($kv[0])
    $v = if ($kv.Length -gt 1) { [Uri]::UnescapeDataString($kv[1]) } else { "" }
    $res[$k] = $v
  }
  return $res
}

function Read-HttpRequest($stream) {
  $stream.ReadTimeout = 5000
  $ms = New-Object IO.MemoryStream
  $buf = New-Object byte[] 8192
  $headerEnd = -1

  while ($headerEnd -lt 0) {
    $read = $stream.Read($buf, 0, $buf.Length)
    if ($read -le 0) { break }
    $ms.Write($buf, 0, $read)
    $arr = $ms.ToArray()
    for ($i = 0; $i -le $arr.Length - 4; $i++) {
      if ($arr[$i] -eq 13 -and $arr[$i+1] -eq 10 -and $arr[$i+2] -eq 13 -and $arr[$i+3] -eq 10) {
        $headerEnd = $i + 4
        break
      }
    }
    if ($ms.Length -gt 65536 -and $headerEnd -lt 0) { return $null }
  }
  if ($headerEnd -lt 0) { return $null }

  $allBytes = $ms.ToArray()
  $headerText = [Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd - 4)
  $lines = $headerText -split "`r`n"
  $reqLine = $lines[0] -split ' '
  if ($reqLine.Length -lt 2) { return $null }
  $method = $reqLine[0]
  $rawTarget = $reqLine[1]

  $contentLen = 0
  for ($j = 1; $j -lt $lines.Length; $j++) {
    if ($lines[$j] -match '^Content-Length:\s*(\d+)') {
      $contentLen = [int]$Matches[1]
    }
  }

  $bodyHave = $allBytes.Length - $headerEnd
  while ($bodyHave -lt $contentLen) {
    $read = $stream.Read($buf, 0, [Math]::Min($buf.Length, $contentLen - $bodyHave))
    if ($read -le 0) { break }
    $ms.Write($buf, 0, $read)
    $bodyHave += $read
  }

  $finalBytes = $ms.ToArray()
  $bodyText = ""
  if ($contentLen -gt 0 -and $finalBytes.Length -ge ($headerEnd + $contentLen)) {
    $bodyText = [Text.Encoding]::UTF8.GetString($finalBytes, $headerEnd, $contentLen)
  }

  $pathPart = $rawTarget
  $queryPart = ""
  $qIdx = $rawTarget.IndexOf('?')
  if ($qIdx -ge 0) {
    $pathPart = $rawTarget.Substring(0, $qIdx)
    $queryPart = $rawTarget.Substring($qIdx + 1)
  }

  return @{
    Method = $method
    Path   = [Uri]::UnescapeDataString($pathPart.TrimStart('/'))
    Query  = Parse-Query $queryPart
    Body   = $bodyText
  }
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
Write-Host "Bainian Village 2.0 Server running at http://localhost:$Port/"
Write-Host "Persistent village data: $DbFile"

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $req = Read-HttpRequest $stream
      if ($null -eq $req) { $client.Close(); continue }

      if ($req.Method -eq 'OPTIONS') {
        Write-HttpResponse $stream 204 "No Content" "text/plain" ([byte[]]@())
        $client.Close()
        continue
      }

      $urlPath = $req.Path
      $roomId = if ($req.Query.ContainsKey('room') -and $req.Query['room']) { $req.Query['room'] } else { "2027" }
      $nowMs = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()

      if ($urlPath -eq 'api/ping') {
        Write-JsonResponse $stream @{ ok = $true; mode = 'local-server'; room = $roomId; ts = $nowMs }
      }
      elseif ($urlPath -eq 'api/state') {
        $rm = Get-Room $roomId
        $activePlayers = @()
        foreach ($pk in @($rm.players.Keys)) {
          $pv = $rm.players[$pk]
          if ($nowMs - [long]$pv.serverTs -le 7500) { $activePlayers += $pv }
          else { $rm.players.Remove($pk) }
        }
        Write-JsonResponse $stream @{
          ok      = $true
          seq     = $rm.seq
          houses  = @($rm.houses.Values)
          players = $activePlayers
        }
      }
      elseif ($urlPath -eq 'api/sync' -and $req.Method -eq 'POST') {
        $rm = Get-Room $roomId
        $body = if ($req.Body) { $req.Body | ConvertFrom-Json } else { $null }
        $since = if ($body -and $null -ne $body.since) { [int]$body.since } else { 0 }

        if ($body -and $body.player -and $body.player.id) {
          $p = $body.player
          $p | Add-Member -NotePropertyName "serverTs" -NotePropertyValue $nowMs -Force
          $rm.players[[string]$p.id] = $p
        }

        $activePlayers = @()
        foreach ($pk in @($rm.players.Keys)) {
          $pv = $rm.players[$pk]
          if ($nowMs - [long]$pv.serverTs -le 7500) { $activePlayers += $pv }
          else { $rm.players.Remove($pk) }
        }

        $evList = @()
        foreach ($ev in $rm.events) {
          if ([int]$ev._seq -gt $since) { $evList += $ev }
        }

        Save-Db $false
        Write-JsonResponse $stream @{
          ok      = $true
          seq     = $rm.seq
          players = $activePlayers
          houses  = @($rm.houses.Values)
          events  = $evList
        }
      }
      elseif ($urlPath -eq 'api/house' -and $req.Method -eq 'POST') {
        $rm = Get-Room $roomId
        $h = if ($req.Body) { $req.Body | ConvertFrom-Json } else { $null }
        if ($h -and $h.id) {
          $rm.houses[[string]$h.id] = $h
          $script:dirty = $true
          Save-Db $true
        }
        Write-JsonResponse $stream @{ ok = $true }
      }
      elseif ($urlPath -eq 'api/event' -and $req.Method -eq 'POST') {
        $rm = Get-Room $roomId
        $ev = if ($req.Body) { $req.Body | ConvertFrom-Json } else { $null }
        if ($ev) {
          $rm.seq = [int]$rm.seq + 1
          $ev | Add-Member -NotePropertyName "_seq" -NotePropertyValue $rm.seq -Force
          [void]$rm.events.Add($ev)
          while ($rm.events.Count -gt 120) { $rm.events.RemoveAt(0) }

          if ($ev.type -eq 'house_ix' -and $ev.targetId -and $rm.houses.ContainsKey([string]$ev.targetId)) {
            $th = $rm.houses[[string]$ev.targetId]
            if ($ev.ix -eq 'heat') {
              $amt = if ($ev.amount) { [int]$ev.amount } else { 5 }
              $th.heat = ([int]$th.heat) + $amt
            } elseif ($ev.ix -eq 'wish' -and $ev.wish) {
              $wList = @()
              if ($th.wishes) { $wList = @($th.wishes) }
              $wList += $ev.wish
              if ($wList.Count -gt 30) { $wList = $wList[($wList.Count - 30)..($wList.Count - 1)] }
              $th | Add-Member -NotePropertyName "wishes" -NotePropertyValue $wList -Force
              $th.heat = ([int]$th.heat) + 8
            } elseif ($ev.ix -eq 'hb' -and $ev.packet) {
              $pList = @()
              if ($th.packets) { $pList = @($th.packets) }
              $pList += $ev.packet
              if ($pList.Count -gt 20) { $pList = $pList[($pList.Count - 20)..($pList.Count - 1)] }
              $th | Add-Member -NotePropertyName "packets" -NotePropertyValue $pList -Force
              $th.heat = ([int]$th.heat) + 15
            }
            $th | Add-Member -NotePropertyName "updatedAt" -NotePropertyValue $nowMs -Force
            $script:dirty = $true
            Save-Db $false
          }
        }
        Write-JsonResponse $stream @{ ok = $true; seq = $rm.seq }
      }
      else {
        if ($urlPath -eq '') { $urlPath = 'index.html' }
        $f = [IO.Path]::GetFullPath((Join-Path $Root $urlPath))
        if ($f.StartsWith($Root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path $f -PathType Leaf)) {
          $b = [IO.File]::ReadAllBytes($f)
          $ext = [IO.Path]::GetExtension($f).ToLower()
          $ct = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { 'application/octet-stream' }
          Write-HttpResponse $stream 200 "OK" $ct $b
        } else {
          Write-HttpResponse $stream 404 "Not Found" "text/plain" ([Text.Encoding]::ASCII.GetBytes("Not Found"))
        }
      }
    } catch {
      try { Write-HttpResponse $stream 500 "Internal Server Error" "text/plain" ([Text.Encoding]::ASCII.GetBytes("Error")) } catch {}
    } finally {
      $client.Close()
    }
  }
} finally {
  Save-Db $true
  $listener.Stop()
}
