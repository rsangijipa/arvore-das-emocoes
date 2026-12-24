# Instala, confere atalhos e registro, abre o programa e fotografa a tela.
# As maquinas do GitHub nao tem placa de video: isto prova que abre, nao que e rapido.
param([string]$Dist = (Join-Path $PSScriptRoot "../dist"))
$ErrorActionPreference = "Stop"

$dist = (Resolve-Path $Dist).Path
$out = New-Item -ItemType Directory -Force (Join-Path $dist "teste")
$name = "Árvore das Emoções"
$exe = "$env:LOCALAPPDATA\Programs\ArvoreDasEmocoes\ArvoreDasEmocoes.exe"
$log = "$env:APPDATA\$name\registro.txt"

function Assert($condition, $what) {
  if (-not $condition) { throw "FALHOU: $what" }
  Write-Host "ok: $what"
}

function Save-Screen($file) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $area = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bitmap = [System.Drawing.Bitmap]::new($area.Width, $area.Height)
  $canvas = [System.Drawing.Graphics]::FromImage($bitmap)
  $canvas.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $bitmap.Save((Join-Path $out $file))
  # cores distintas numa grade: ~26 na tela de carregamento, 80 ou mais na cena
  $colors = [System.Collections.Generic.HashSet[int]]::new()
  for ($x = 8; $x -lt $area.Width; $x += 16) {
    for ($y = 8; $y -lt $area.Height; $y += 16) {
      $pixel = $bitmap.GetPixel($x, $y)
      [void]$colors.Add(([int]($pixel.R -shr 4) -shl 8) + ([int]($pixel.G -shr 4) -shl 4) + ($pixel.B -shr 4))
    }
  }
  $canvas.Dispose()
  $bitmap.Dispose()
  return $colors.Count
}

$setup = Start-Process "$dist\Arvore-das-Emocoes-Instalador.exe" -ArgumentList "/S" -PassThru
Assert ($setup.WaitForExit(180000)) "instalador terminou em ate 3 minutos"
Assert ($setup.ExitCode -eq 0) "instalador saiu sem erro"
Assert (Test-Path $exe) "programa instalado"
Assert (Test-Path "$([Environment]::GetFolderPath('Desktop'))\$name.lnk") "atalho na area de trabalho"
Assert (Test-Path "$([Environment]::GetFolderPath('Programs'))\$name.lnk") "atalho no menu Iniciar"
$gpu = (Get-ItemProperty "HKCU:\Software\Microsoft\DirectX\UserGpuPreferences").$exe
Assert ($gpu -eq "GpuPreference=2;") "placa de alto desempenho pedida ao Windows"

$app = Start-Process $exe -PassThru
try {
  Start-Sleep 20
  Write-Host "20 s: $(Save-Screen "20s.png") cores"
  $app.Refresh()
  Assert (-not $app.HasExited) "programa continua aberto"
  Assert ($app.MainWindowHandle -ne 0) "janela visivel"
  Assert ((Get-Content $log -Raw) -match "pagina carregada") "pagina carregada"

  # sem placa de video a cena demora: espera a paisagem aparecer
  $colors = 0
  $clock = [Diagnostics.Stopwatch]::StartNew()
  while ($colors -lt 65 -and $clock.Elapsed.TotalSeconds -lt 300) {
    Start-Sleep 15
    $colors = Save-Screen "cena.png"
    Write-Host "$([int]$clock.Elapsed.TotalSeconds + 20) s: $colors cores"
  }
  $app.Refresh()
  Assert (-not $app.HasExited) "programa segue aberto com a cena"
  Assert ($colors -ge 65) "paisagem desenhada na tela"
} finally {
  if (Test-Path $log) {
    Write-Host "--- registro.txt"
    Get-Content $log | Tee-Object (Join-Path $out "registro.txt")
  }
  Get-Process ArvoreDasEmocoes -ErrorAction SilentlyContinue | Stop-Process -Force
}
