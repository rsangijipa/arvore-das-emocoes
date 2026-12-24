; Mesmo ajuste de Configuracoes > Tela > Elementos graficos > "Alto desempenho":
; em notebook com duas placas o Windows abre o programa direto na dedicada.
!define GPU_KEY "Software\Microsoft\DirectX\UserGpuPreferences"

!macro customInstall
  WriteRegStr HKCU "${GPU_KEY}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "GpuPreference=2;"
!macroend

!macro customUnInstall
  DeleteRegValue HKCU "${GPU_KEY}" "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
!macroend
