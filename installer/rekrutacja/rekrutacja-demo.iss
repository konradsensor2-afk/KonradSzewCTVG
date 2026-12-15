; CCTVG Moduł Rekrutacja – DEMO (instalator samej wersji demonstracyjnej, działa bez internetu)
#define AppName "CCTVG Moduł Rekrutacja – DEMO"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"

[Setup]
AppId={{9A41D7C2-3B6E-4F0A-8C52-DE30B7A1C9E4}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
DefaultDirName={localappdata}\Programs\CCTVG Rekrutacja DEMO
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Rekrutacja-DEMO-Setup
SetupIconFile=CCTVG-Rekrutacja.ico
UninstallDisplayIcon={app}\CCTVG-Rekrutacja.ico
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
pl.WelcomeLabel2=Ten kreator zainstaluje wersję DEMO Modułu Rekrutacja.%n%nZobaczysz pokaz na żywo: CV przychodzące z poczty, kandydaci, kalendarz rozmów, kreator ogłoszeń na Facebooka i raporty. Demo działa bez internetu i bez logowania.
pl.FinishedLabel=Gotowe! Uruchom demo skrótem na pulpicie – pokaz na żywo startuje sam.%n%nPełną wersję kupisz na konradszewcctvg.org.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"

[Files]
Source: "Uruchom.vbs"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Rekrutacja.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\Moduł Rekrutacja – DEMO"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"" demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"
Name: "{autoprograms}\CCTVG\Kup pełną wersję – Moduł Rekrutacja"; Filename: "https://konradszewcctvg.org/program.html?p=cctvg1"
Name: "{autodesktop}\Moduł Rekrutacja – DEMO"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"" demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"; Tasks: desktopicon

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"" demo"; Description: "Uruchom demo teraz"; Flags: postinstall nowait skipifsilent
