# Test na prawdziwym Windows: sklep zastępczy na localhost, instalacja starej wersji Spawacza, aktualizacja, zły klucz.
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path; $out = Join-Path $root 'wyniki'; New-Item -ItemType Directory -Force $out | Out-Null
$log = Join-Path $out 'wynik.txt'; $script:zle = 0
function Napisz($t) { Write-Host $t; Add-Content $log $t -Encoding UTF8 }
function Sprawdz($nazwa, $ok, $info = '') { if ($ok) { Napisz "OK    $nazwa $info" } else { $script:zle++; Napisz "BLAD  $nazwa $info" } }
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Zdjecie($n) { $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height; $g = [System.Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.X, $b.Y, 0, 0, $i.Size); $i.Save((Join-Path $out "$n.png")); $g.Dispose(); $i.Dispose() }
$srv = Start-Process python -ArgumentList 'installer/programy/test-sklep.py' -PassThru -WindowStyle Hidden
Start-Sleep 2
$env:CCTVG_TEST_SITE = 'http://127.0.0.1:8765'; $env:CCTVG_TEST_ARGS = '/VERYSILENT /NORESTART'
$t = Join-Path $root 'installer/programy/test.exe'
function Auto($klucz) { $w = Join-Path $out 'auto.txt'; Remove-Item $w -ErrorAction SilentlyContinue; $p = Start-Process $t -ArgumentList '--auto','cctvg-spawacz',$klucz,"`"$w`"" -PassThru; if (-not $p.WaitForExit(60000)) { Zdjecie 'auto-zawieszony'; $p.Kill(); return 'ZAWIESZONY' }; Get-Content $w -Encoding UTF8 }
function Raport { $f = Join-Path $out 'raport.txt'; Start-Process $t -ArgumentList '--raport',"`"$f`"" -Wait; (Get-Content $f -Encoding UTF8 | Select-String 'cctvg-spawacz \|').Line }

Invoke-WebRequest "$env:CCTVG_TEST_SITE/ustaw?wersja=1.0.0" -UseBasicParsing | Out-Null
$r = Raport; Sprawdz 'przed instalacja: brak' ($r -match '\| Brak$') $r
$a = Auto 'DOBRYKLUCZ-1234'; Sprawdz 'instalacja 1.0.0 z kluczem' ($a -match '^Aktualny\|1\.0\.0') $a
$exe = Join-Path $env:LOCALAPPDATA 'Programs\CCTVG Spawacz CAD\CCTVG Spawacz CAD.exe'; Sprawdz 'plik programu na dysku' (Test-Path $exe)
Invoke-WebRequest "$env:CCTVG_TEST_SITE/ustaw?wersja=1.4.0" -UseBasicParsing | Out-Null
$r = Raport; Sprawdz 'sklep ma 1.4.0: widzi aktualizacje' ($r -match '\| Aktualizacja$') $r
$p = Start-Process $t -PassThru; Start-Sleep 5; Zdjecie 'okno-aktualizacja'; $p.Kill(); $p.WaitForExit()
$a = Auto 'DOBRYKLUCZ-1234'; Sprawdz 'aktualizacja do 1.4.0' ($a -match '^Aktualny\|1\.4\.0') $a
$h = (Get-Content (Join-Path (Split-Path $exe) 'index.html') -Raw -Encoding UTF8); Sprawdz 'program na dysku to 1.4.0' ($h -match 'Spawacz CAD 1\.4\.0')
$st = Get-Content (Join-Path $env:LOCALAPPDATA 'CCTVG\Programy\stan.json') -Raw; Sprawdz 'klucz zaszyfrowany' (-not ($st -match 'DOBRYKLUCZ'))
Sprawdz 'pobrane pliki posprzatane' (@(Get-ChildItem (Join-Path $env:LOCALAPPDATA 'CCTVG\Programy\Pobrane') -ErrorAction SilentlyContinue).Count -eq 0)

# zly klucz: ma wrocic pytanie o klucz z komunikatem sklepu
Invoke-WebRequest "$env:CCTVG_TEST_SITE/ustaw?wersja=1.5.0" -UseBasicParsing | Out-Null
$p = Start-Process $t -ArgumentList '--auto','cctvg-spawacz','ZLYKLUCZ-9999',"`"$(Join-Path $out 'zly.txt')`"" -PassThru; Start-Sleep 7; Zdjecie 'zly-klucz'; Sprawdz 'zly klucz: program pyta ponownie' (-not $p.HasExited); $p.Kill(); $p.WaitForExit()
# uszkodzony plik zamiast instalatora
Invoke-WebRequest "$env:CCTVG_TEST_SITE/ustaw?wersja=9.9.9" -UseBasicParsing | Out-Null
$a = Auto 'DOBRYKLUCZ-1234'; Sprawdz 'uszkodzony plik nie jest uruchamiany' ($a -match 'nie jest instalatorem') $a

# Spawacz CAD 1.4.0 naprawde sie otwiera
$p = Start-Process $exe -PassThru; Start-Sleep 9; Zdjecie 'spawacz-1.4.0'
$b = @(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'CCTVG\\Spawacz' }); Sprawdz 'Spawacz CAD otwiera okno' ($b.Count -gt 0)
$b | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

# prawdziwy instalator CCTVG Programy
Remove-Item Env:CCTVG_TEST_SITE
$s = Start-Process installer/programy/Output/CCTVG-Programy-Setup.exe -PassThru; Start-Sleep 5; Zdjecie 'instalator'; Get-Process | Where-Object { $_.Name -like 'CCTVG-Programy-Setup*' } | Stop-Process -Force
Start-Process installer/programy/Output/CCTVG-Programy-Setup.exe -ArgumentList '/VERYSILENT','/NORESTART' -Wait
$hub = Join-Path $env:LOCALAPPDATA 'Programs\CCTVG Programy\CCTVG Programy.exe'; Sprawdz 'CCTVG Programy zainstalowane' (Test-Path $hub)
$run = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -ErrorAction SilentlyContinue).'CCTVG Programy'; Sprawdz 'sprawdzanie przy starcie wlaczone' ($run -match '--sprawdz') $run
$f = Join-Path $out 'raport-prawdziwy-sklep.txt'; $q = Start-Process $hub -ArgumentList '--raport',"`"$f`"" -Wait -PassThru; Sprawdz 'prawdziwy sklep: 8 programow' ($q.ExitCode -eq 0); Get-Content $f -Encoding UTF8 | ForEach-Object { Napisz "      $_" }
$p = Start-Process $hub -PassThru; Start-Sleep 7; Zdjecie 'okno'; $p.Kill(); $p.WaitForExit()
Start-Process (Join-Path (Split-Path $hub) 'unins000.exe') -ArgumentList '/VERYSILENT' -Wait; Start-Sleep 3
Sprawdz 'odinstalowanie czysci pliki' (-not (Test-Path $hub)); Sprawdz 'Spawacz CAD zostaje' (Test-Path $exe)
Stop-Process -Id $srv.Id -Force
Napisz "Bledy: $script:zle"; if ($script:zle) { exit 1 }
