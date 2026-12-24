# Instala, confere atalhos e registro, abre o programa e fotografa a tela.
# As maquinas do GitHub nao tem placa de video: isto prova que abre, nao que e rapido.
$ErrorActionPreference = "Stop"

$dist = Join-Path $PSScriptRoot "../dist" | Resolve-Path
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
  $canvas.Dispose()
  $bitmap.Dispose()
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
  Save-Screen "20s.png"
  $app.Refresh()
  Assert (-not $app.HasExited) "programa continua aberto"
  Assert ($app.MainWindowHandle -ne 0) "janela visivel"
  Assert ((Get-Content $log -Raw) -match "pagina carregada") "pagina carregada"

  # sem placa de video a cena demora: a segunda foto mostra ate onde chegou
  Start-Sleep 100
  Save-Screen "120s.png"
  $app.Refresh()
  Assert (-not $app.HasExited) "programa aberto depois de 2 minutos"
} finally {
  if (Test-Path $log) {
    Write-Host "--- registro.txt"
    Get-Content $log | Tee-Object (Join-Path $out "registro.txt")
  }
  Get-Process ArvoreDasEmocoes -ErrorAction SilentlyContinue | Stop-Process -Force
}
