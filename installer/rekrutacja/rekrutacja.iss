; CCTVG Moduł Rekrutacja – instalator (Inno Setup 6)
; Budowanie: GitHub Actions (.github/workflows/rekrutacja-installer.yml) albo ISCC.exe rekrutacja.iss
#define AppName "CCTVG Moduł Rekrutacja"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"
#define Url "https://konradszewcctvg.org/rekrutacja/"

[Setup]
AppId={{6E3C2B9A-5D1F-4C8E-9A7B-CC7A9E1D2F10}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
AppSupportURL=https://konradszewcctvg.org/program.html?p=cctvg1
AppUpdatesURL={#Url}
DefaultDirName={localappdata}\Programs\CCTVG Rekrutacja
DefaultGroupName=CCTVG
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Rekrutacja-Setup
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
VersionInfoDescription={#AppName} – instalator
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.WelcomeLabel2=Ten kreator zainstaluje [name] na Twoim komputerze.%n%nPanel rekrutera: ogłoszenia o pracę z kreatorem grafik, kandydaci i pliki CV, automatyczne pobieranie CV z Gmaila, harmonogram rozmów i raporty.%n%nWszystkie dane zapisują się na tym komputerze.
pl.FinishedLabel=Instalacja zakończona. Uruchom moduł skrótem na pulpicie, zaloguj się kontem Google i wpisz klucz CD KEY z e-maila.%n%nNie masz jeszcze klucza? Wypróbuj wersję DEMO (skrót w menu Start).

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"
Name: "demoicon"; Description: "Dodaj skrót do wersji DEMO na pulpicie"; GroupDescription: "Skróty:"; Flags: unchecked

[Files]
Source: "Uruchom.vbs"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Rekrutacja.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\{#AppName}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"; Comment: "Panel rekrutera CCTVG"
Name: "{autoprograms}\CCTVG\Moduł Rekrutacja – DEMO"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"" demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"; Comment: "Wersja demonstracyjna – tylko podgląd"
Name: "{autoprograms}\CCTVG\Kup licencję – Moduł Rekrutacja"; Filename: "https://konradszewcctvg.org/program.html?p=cctvg1"
Name: "{autodesktop}\{#AppName}"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"""; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"; Tasks: desktopicon
Name: "{autodesktop}\Moduł Rekrutacja – DEMO"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"" demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Rekrutacja.ico"; Tasks: demoicon

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\Uruchom.vbs"""; Description: "Uruchom {#AppName}"; Flags: postinstall nowait skipifsilent
