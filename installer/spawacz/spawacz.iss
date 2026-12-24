; CCTVG Spawacz CAD – instalator (Inno Setup 6)
; Budowanie: GitHub Actions (.github/workflows/spawacz-installer.yml) albo ISCC.exe spawacz.iss
#define AppName "CCTVG Spawacz CAD"
#define AppVersion "1.4.0"
#define Publisher "CCTVG Konrad Szewc"
#define Url "https://konradszewcctvg.org/spawacz/"

[Setup]
AppId={{B7D2E415-8C3A-4F69-A1E0-5F2C9D7B3A21}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
AppSupportURL=https://konradszewcctvg.org/program.html?p=cctvg-spawacz
AppUpdatesURL={#Url}
DefaultDirName={localappdata}\Programs\CCTVG Spawacz CAD
DefaultGroupName=CCTVG
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Spawacz-CAD-Setup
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
VersionInfoDescription={#AppName} – instalator
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.InstallingLabel=Spawacz właśnie spawa [name] na Twoim komputerze. To potrwa tylko chwilę…
pl.WizardInstalling=Instalowanie – spawanie w toku
pl.WelcomeLabel2=Ten kreator zainstaluje [name] na Twoim komputerze.%n%nRysunki techniczne konstrukcji stalowych: belki z profili, blachy, otwory, wymiary i spoiny, widok 2D i 3D, lista cięcia, arkusz A3, eksport DXF oraz rysunek ze zdjęcia odręcznego szkicu.%n%nProgram działa na tym komputerze – internet potrzebny jest tylko do sprawdzenia klucza.
pl.FinishedLabel=Instalacja zakończona. Uruchom program skrótem na pulpicie i wpisz klucz CD KEY z e-maila.%n%nNie masz jeszcze klucza? Wypróbuj wersję DEMO (skrót w menu Start).

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"
Name: "demoicon"; Description: "Dodaj skrót do wersji DEMO na pulpicie"; GroupDescription: "Skróty:"; Flags: unchecked

[Files]
Source: "CCTVG Spawacz CAD.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Spawacz.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "index.html"; DestDir: "{app}"; Flags: ignoreversion

[Registry]
Root: HKCU; Subkey: "Software\Classes\.cctvgw"; ValueType: string; ValueData: "CCTVG.SpawaczProjekt"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Classes\CCTVG.SpawaczProjekt"; ValueType: string; ValueData: "Projekt CCTVG Spawacz CAD"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\CCTVG.SpawaczProjekt\DefaultIcon"; ValueType: string; ValueData: "{app}\CCTVG-Spawacz.ico"

[Icons]
Name: "{autoprograms}\CCTVG\{#AppName}"; Filename: "{app}\CCTVG Spawacz CAD.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"; Comment: "Rysunki techniczne dla spawaczy"
Name: "{autoprograms}\CCTVG\Spawacz CAD – DEMO"; Filename: "{app}\CCTVG Spawacz CAD.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"; Comment: "Wersja demonstracyjna – tylko podgląd"
Name: "{autoprograms}\CCTVG\Kup licencję – Spawacz CAD"; Filename: "https://konradszewcctvg.org/program.html?p=cctvg-spawacz"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\CCTVG Spawacz CAD.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"; Tasks: desktopicon
Name: "{autodesktop}\Spawacz CAD – DEMO"; Filename: "{app}\CCTVG Spawacz CAD.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Spawacz.ico"; Tasks: demoicon

[Run]
Filename: "{app}\CCTVG Spawacz CAD.exe"; Description: "Uruchom {#AppName}"; Flags: postinstall nowait skipifsilent

#include "spawacz-anim.iss"
