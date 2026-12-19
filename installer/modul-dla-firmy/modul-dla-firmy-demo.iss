; Moduł dla Firmy – DEMO (instalator samej wersji demonstracyjnej, działa bez internetu)
#define AppName "CCTVG Moduł dla Firmy – DEMO"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"

[Setup]
AppId={{3F6B0A91-D27C-4E85-9B14-A8C52E7F0D36}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
DefaultDirName={localappdata}\Programs\CCTVG Modul dla Firmy DEMO
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Modul-dla-Firmy-DEMO-Setup
SetupIconFile=CCTVG-Modul-dla-Firmy.ico
UninstallDisplayIcon={app}\Moduł dla Firmy.exe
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
pl.WelcomeLabel2=Ten kreator zainstaluje wersję DEMO Modułu dla Firmy (program Renger Ochrona Patrol).%n%nZobaczysz przykładowe awizacje (osoba, usługa, dostawa ciężarówką), kontrolę tablic, patrole, ewidencje i raport zmiany. Demo działa bez internetu.
pl.FinishedLabel=Gotowe! Uruchom demo skrótem na pulpicie.%n%nPełną wersję zamówisz na konradszewcctvg.org.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"

[Files]
Source: "Moduł dla Firmy.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Modul-dla-Firmy.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\Moduł dla Firmy – DEMO"; Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"
Name: "{autodesktop}\Moduł dla Firmy – DEMO"; Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "demo"; Description: "Uruchom DEMO"; Flags: postinstall nowait skipifsilent
