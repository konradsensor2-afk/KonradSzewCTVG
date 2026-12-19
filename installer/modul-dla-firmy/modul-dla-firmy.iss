; CCTVG Moduł dla Firmy (program Renger Ochrona Patrol) – instalator (Inno Setup 6)
; Budowanie: GitHub Actions (.github/workflows/modul-dla-firmy-installer.yml) albo ISCC.exe modul-dla-firmy.iss
#define AppName "CCTVG Moduł dla Firmy"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"
#define Url "https://konradszewcctvg.org/modul-dla-firmy/"

[Setup]
AppId={{8E1D4C27-5B93-4A6F-AE02-61C7F3D9B5A4}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
AppSupportURL=https://konradszewcctvg.org/sklep.html#modul-dla-firmy
AppUpdatesURL={#Url}
DefaultDirName={localappdata}\Programs\CCTVG Modul dla Firmy
DefaultGroupName=CCTVG
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Modul-dla-Firmy-Setup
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
VersionInfoDescription={#AppName} – instalator
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.WelcomeLabel2=Ten kreator zainstaluje [name] na Twoim komputerze.%n%nRenger Ochrona Patrol – program dla ochrony obiektu: awizacje z firmowych e-maili, PDF i zdjęć, kontrola tablic z telefonów RengerNFCpatrol, patrole NFC, ewidencje (trzeźwość, kradzieże, zdarzenia), kamery, meldunki i raporty zmiany. Współpracuje z Renger Manager.
pl.FinishedLabel=Instalacja zakończona. Uruchom program skrótem na pulpicie i wpisz klucz CD KEY Modułu dla Firmy z e-maila.%n%nW Ustawieniach połącz program z kontem Renger Manager i dodaj firmowe e-maile do awizacji.%n%nWersję DEMO znajdziesz w menu Start.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"
Name: "demoicon"; Description: "Dodaj skrót do wersji DEMO na pulpicie"; GroupDescription: "Skróty:"; Flags: unchecked

[Files]
Source: "Moduł dla Firmy.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Modul-dla-Firmy.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "program.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\{#AppName}"; Filename: "{app}\Moduł dla Firmy.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Comment: "Program dla ochrony obiektu"
Name: "{autoprograms}\CCTVG\Moduł dla Firmy (bez internetu)"; Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "lokalnie"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Comment: "Pełna wersja z dysku – bez strony internetowej"
Name: "{autoprograms}\CCTVG\Moduł dla Firmy – DEMO"; Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Comment: "Wersja demonstracyjna z danymi przykładowymi"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\Moduł dla Firmy.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Tasks: desktopicon
Name: "{autodesktop}\Moduł dla Firmy – DEMO"; Filename: "{app}\Moduł dla Firmy.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Modul-dla-Firmy.ico"; Tasks: demoicon

[Run]
Filename: "{app}\Moduł dla Firmy.exe"; Description: "Uruchom {#AppName}"; Flags: postinstall nowait skipifsilent
