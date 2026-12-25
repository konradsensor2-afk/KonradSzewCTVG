; CCTVG Spawacz CAD – DEMO (instalator samej wersji demonstracyjnej, działa bez internetu)
#define AppName "CCTVG Spawacz CAD – DEMO"
#define AppVersion "1.5.0"
#define Publisher "CCTVG Konrad Szewc"

[Setup]
AppId={{C3F81A6D-2E47-4B95-8D1C-7A0E6B4F2D53}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
DefaultDirName={localappdata}\Programs\CCTVG Spawacz CAD DEMO
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Spawacz-CAD-DEMO-Setup
SetupIconFile=CCTVG-Spawacz.ico
UninstallDisplayIcon={app}\CCTVG Spawacz CAD.exe
UninstallDisplayName={#AppName}
WizardStyle=modern
WizardImageFile=wizard-big.bmp,wizard-big-2x.bmp
WizardSmallImageFile=wizard-small.bmp,wizard-small-2x.bmp
WizardImageStretch=yes
WizardSizePercent=115
Compression=lzma2/max
SolidCompression=yes
VersionInfoCompany={#Publisher}
VersionInfoDescription={#AppName}
VersionInfoVersion={#AppVersion}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.InstallingLabel=Spawacz właśnie spawa [name] na Twoim komputerze. To potrwa tylko chwilę…
pl.WizardInstalling=Instalowanie – spawanie w toku
pl.WelcomeLabel2=Ten kreator zainstaluje wersję DEMO programu CCTVG Spawacz CAD.%n%nZobaczysz pokaz na żywo: rysowanie ramy z profili, widok 3D, obracanie rysunku, lista cięcia i rysunek ze zdjęcia szkicu. Możesz też sam porysować – zapis i eksport są w pełnej wersji.
pl.FinishedLabel=Gotowe! Uruchom demo skrótem na pulpicie – pokaz na żywo startuje sam.%n%nPełną wersję kupisz na konradszewcctvg.org.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"

[Files]
Source: "CCTVG Spawacz CAD.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Spawacz.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\Spawacz CAD – DEMO"; Filename: "{app}\CCTVG Spawacz CAD.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"
Name: "{autoprograms}\CCTVG\Kup pełną wersję – Spawacz CAD"; Filename: "https://konradszewcctvg.org/program.html?p=cctvg-spawacz"
Name: "{autodesktop}\Spawacz CAD – DEMO"; Filename: "{app}\CCTVG Spawacz CAD.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\CCTVG Spawacz CAD.exe"; Parameters: "demo"; Description: "Uruchom demo teraz"; Flags: postinstall nowait skipifsilent

#include "spawacz-anim.iss"
