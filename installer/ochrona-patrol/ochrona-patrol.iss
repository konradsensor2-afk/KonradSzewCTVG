; Renger Ochrona Patrol – instalator (Inno Setup 6)
; Budowanie: GitHub Actions (.github/workflows/ochrona-patrol-installer.yml) albo ISCC.exe ochrona-patrol.iss
#define AppName "Renger Ochrona Patrol"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"
#define Url "https://konradszewcctvg.org/ochrona-patrol/"

[Setup]
AppId={{4B7E2D19-8C3A-4F6B-9E21-7D5A0C3F8B41}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
AppSupportURL=https://konradszewcctvg.org/sklep.html#renger-ochrona-patrol
AppUpdatesURL={#Url}
DefaultDirName={localappdata}\Programs\Renger Ochrona Patrol
DefaultGroupName=CCTVG
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=Renger-Ochrona-Patrol-Setup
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
VersionInfoDescription={#AppName} – instalator
VersionInfoVersion={#AppVersion}
VersionInfoProductName={#AppName}

[Languages]
Name: "pl"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
pl.WelcomeLabel2=Ten kreator zainstaluje [name] na Twoim komputerze.%n%nProgram dla ochrony obiektu: awizacje z firmowych e-maili, PDF i zdjęć, kontrola tablic z telefonów RengerNFCpatrol, patrole NFC, ewidencje (trzeźwość, kradzieże, zdarzenia), kamery, meldunki i raporty zmiany. Współpracuje z Renger Manager.
pl.FinishedLabel=Instalacja zakończona. Uruchom program skrótem na pulpicie.%n%nW Ustawieniach połącz program z kontem Renger Manager i dodaj firmowe e-maile do awizacji.%n%nWersję DEMO znajdziesz w menu Start.

[Tasks]
Name: "desktopicon"; Description: "Utwórz skrót na pulpicie"; GroupDescription: "Skróty:"
Name: "demoicon"; Description: "Dodaj skrót do wersji DEMO na pulpicie"; GroupDescription: "Skróty:"; Flags: unchecked

[Files]
Source: "Renger Ochrona Patrol.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "CCTVG-Ochrona-Patrol.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "demo.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "program.html"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\{#AppName}"; Filename: "{app}\Renger Ochrona Patrol.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Comment: "Program dla ochrony obiektu"
Name: "{autoprograms}\CCTVG\Renger Ochrona Patrol (bez internetu)"; Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "lokalnie"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Comment: "Pełna wersja z dysku – bez strony internetowej"
Name: "{autoprograms}\CCTVG\Renger Ochrona Patrol – DEMO"; Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Comment: "Wersja demonstracyjna z danymi przykładowymi"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\Renger Ochrona Patrol.exe"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Tasks: desktopicon
Name: "{autodesktop}\Renger Ochrona Patrol – DEMO"; Filename: "{app}\Renger Ochrona Patrol.exe"; Parameters: "demo"; WorkingDir: "{app}"; IconFilename: "{app}\CCTVG-Ochrona-Patrol.ico"; Tasks: demoicon

[Run]
Filename: "{app}\Renger Ochrona Patrol.exe"; Description: "Uruchom {#AppName}"; Flags: postinstall nowait skipifsilent
