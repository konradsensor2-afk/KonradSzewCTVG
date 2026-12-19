; Renger Ochrona Patrol – DEMO (instalator samej wersji demonstracyjnej, działa bez internetu)
#define AppName "Renger Ochrona Patrol – DEMO"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"

[Setup]
AppId={{C2A95E7B-1F48-4D3C-B6E0-93A1F27D5C68}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
DefaultDirName={localappdata}\Programs\Renger Ochrona Patrol DEMO
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=Renger-Ochrona-Patrol-DEMO-Setup
SetupIconFile=CCTVG-Ochrona-Patrol.ico
UninstallDisplayIcon={app}\Renger Ochrona Patrol.exe
UninstallDisplayName={#AppName}
WizardStyle=modern
WizardImageFile=wizard-big.bmp,wizard-big-2x.bmp
WizardSmallImageFile=wizard-small.bmp,wizard-small-2x.bmp
WizardImageStretch=yes
Compression=lzma2/max
SolidCompression=yes
VersionInfoCompany={#Publisher}
VersionInfoDescription={#AppName}
VersionInfoVersion={#AppVersion}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.WelcomeLabel2=Ten kreator zainstaluje wersję DEMO programu Renger Ochrona Patrol.%n%nZobaczysz przykładowe awizacje (osoba, usługa, dostawa ciężarówką), kontrolę tablic, patrole, ewidencje i raport zmiany. Demo działa bez internetu.
pl.FinishedLabel=Gotowe! Uruchom demo skrótem na pulpicie.%n%nPełną wersję zamówisz na konradszewcctvg.org.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"

[Files]
Source: "Renger Ochrona Patrol.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Ochrona-Patrol.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\Renger Ochrona Patrol – DEMO"; Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"
Name: "{autodesktop}\Renger Ochrona Patrol – DEMO"; Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "demo"; Description: "Uruchom DEMO"; Flags: postinstall nowait skipifsilent
