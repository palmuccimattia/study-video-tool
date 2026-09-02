# Study Video Tool — build di un video da uno storyboard (Windows).
# Uso:  ./build.ps1                      (usa content/example.json)
#       ./build.ps1 content/cap01.json   (altro storyboard)
#       ./build.ps1 content/cap01.json im_nicola   (voce maschile)
param(
  [string]$Storyboard = "content/example.json",
  [string]$Voice = "if_sara",
  [string]$Out = ""
)
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$Id = [System.IO.Path]::GetFileNameWithoutExtension($Storyboard)
if ([string]::IsNullOrEmpty($Out)) { $Out = "out/$Id.mp4" }

Write-Host "==> 1/3  Genero audio + timeline (Kokoro) — output diretto su $Id..." -ForegroundColor Cyan
& "$root/venv/Scripts/python.exe" "$root/scripts/gen_audio.py" `
  "$root/$Storyboard" `
  "$root/remotion/public/$Id.wav" `
  "$root/content/$Id.timeline.json" `
  $Voice
if ($LASTEXITCODE -ne 0) { throw "Generazione audio fallita" }

Write-Host "==> 2/3  Pubblico timeline+visuals su remotion/public/..." -ForegroundColor Cyan
Copy-Item "$root/content/$Id.timeline.json" "$root/remotion/public/$Id.timeline.json" -Force
$Visuals = "content/$Id.visuals.json"
if (Test-Path "$root/$Visuals") {
  Copy-Item "$root/$Visuals" "$root/remotion/public/$Id.visuals.json" -Force
}

Write-Host "==> 3/3  Renderizzo il video (Remotion)..." -ForegroundColor Cyan
Push-Location "$root/remotion"
try {
  npx remotion render Lezione "$root/$Out" --props="{`"id`":`"$Id`"}" --overwrite
  if ($LASTEXITCODE -ne 0) { throw "Render fallito" }
} finally {
  Pop-Location
}
Write-Host "==> Fatto: $root/$Out" -ForegroundColor Green
