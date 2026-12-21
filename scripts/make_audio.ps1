# Generate a local WAV pronunciation for every word in the vocabulary using the
# Windows SAPI voice engine (Microsoft Zira). Output: assets/audio/<key>.wav.
# After generation, compact_audio.py trims silence and downsamples to 16 kHz.
# Run: powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File scripts\make_audio.ps1
# NOTE: keep this file ASCII-only so PowerShell 5.1 parses it without a BOM.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$wordsFile = Join-Path $root 'yinji\words.js'
$outDir = Join-Path $root 'assets\audio'
$rawDir = Join-Path $root '.tmp\audio-raw'
$wordList = Join-Path $root '.tmp\word-list.tsv'

if (-not (Test-Path -LiteralPath $wordsFile)) {
  throw "Word list not found: $wordsFile"
}

# Let Node import words.js so escaped apostrophes (e.g. o'clock) stay intact.
New-Item -ItemType Directory -Path (Split-Path -Parent $wordList) -Force | Out-Null
& node (Join-Path $root 'scripts\export-words.mjs') $wordList
if ($LASTEXITCODE -ne 0) {
  throw 'Failed to export the word list from yinji/words.js'
}
$entries = @(Get-Content -LiteralPath $wordList -Encoding UTF8 | Where-Object { $_ } | ForEach-Object {
  $parts = $_ -split "`t", 2
  [pscustomobject]@{ Id = $parts[0]; Word = $parts[1] }
})
if ($entries.Count -eq 0) {
  throw 'No entries parsed from yinji/words.js'
}

# Keep in sync with toAudioKey() in yinji/audio.js: lowercase, collapse runs of
# non-alphanumerics into one hyphen, trim leading/trailing hyphens.
function Get-AudioKey([string]$word) {
  $key = $word.Trim().ToLowerInvariant()
  $key = [regex]::Replace($key, '[^a-z0-9]+', '-')
  return $key.Trim('-')
}

New-Item -ItemType Directory -Path $rawDir -Force | Out-Null
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

$voice = New-Object -ComObject SAPI.SpVoice
$voices = $voice.GetVoices()
$selected = $false
for ($i = 0; $i -lt $voices.Count; $i += 1) {
  $token = $voices.Item($i)
  $description = $token.GetDescription()
  if ($description -match 'Zira|English') {
    $voice.Voice = $token
    $selected = $true
    break
  }
}
if (-not $selected) {
  throw 'No English voice found (e.g. Microsoft Zira). Install an English voice pack first.'
}

$voice.Rate = -1
$voice.Volume = 100

$generated = 0
$failed = @()
foreach ($entry in $entries) {
  $word = $entry.Word
  $key = Get-AudioKey $word
  $path = Join-Path $rawDir ($key + '.wav')

  $ok = $false
  for ($attempt = 1; $attempt -le 3 -and -not $ok; $attempt += 1) {
    $stream = New-Object -ComObject SAPI.SpFileStream
    try {
      # 3 = SSFMCreateForWrite
      $stream.Open($path, 3, $false)
      $voice.AudioOutputStream = $stream
      [void]$voice.Speak($word)
      $stream.Close()
      $voice.AudioOutputStream = $null
      if ((Get-Item -LiteralPath $path).Length -gt 1000) {
        $ok = $true
      }
    } catch {
      try { $voice.AudioOutputStream = $null } catch { }
      try { $stream.Close() } catch { }
    } finally {
      if ($stream) {
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($stream)
      }
    }
  }

  if ($ok) {
    $generated += 1
  } else {
    $failed += $word
  }

  if ($generated % 500 -eq 0 -and $generated -gt 0) {
    Write-Output ("Generated {0}/{1}" -f $generated, $entries.Count)
  }
}

$voice.AudioOutputStream = $null
[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($voice)

Write-Output ("Speech generation: {0}/{1} ok, {2} failed" -f $generated, $entries.Count, $failed.Count)
if ($failed.Count -gt 0) {
  Write-Output ("Failed words: {0}" -f ($failed -join ', '))
}

$compactScript = Join-Path $root 'scripts\compact_audio.py'
Write-Output 'Compacting (trim silence + 16 kHz resample)...'
python $compactScript $rawDir $outDir
if ($LASTEXITCODE -ne 0) {
  throw 'Audio compaction failed.'
}

Remove-Item -LiteralPath $rawDir -Recurse -Force
Remove-Item -LiteralPath $wordList -Force
Write-Output ("Done: {0} pronunciation files written to {1}" -f $generated, $outDir)
