; CCTVG Programy – instalator (Inno Setup 6). Budowanie: .github/workflows/programy-installer.yml
#define AppName "CCTVG Programy"
#define AppVersion "1.0.0"
#define Publisher "CCTVG Konrad Szewc"

[Setup]
AppId={{3E0C9A74-52D1-4B7E-9C36-8A41F7D2E605}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#Publisher}
AppPublisherURL=https://konradszewcctvg.org/
AppSupportURL=https://konradszewcctvg.org/kontakt.html
DefaultDirName={localappdata}\Programs\CCTVG Programy
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=Output
OutputBaseFilename=CCTVG-Programy-Setup
SetupIconFile=CCTVG-Programy.ico
UninstallDisplayIcon={app}\CCTVG Programy.exe
UninstallDisplayName={#AppName}
WizardStyle=modern
WizardImageFile=wizard-big.bmp
WizardSmallImageFile=wizard-small.bmp
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
VersionInfoVersion={#AppVersion}
VersionInfoCompany={#Publisher}
VersionInfoDescription={#AppName} – instalator

[Languages]
Name: "polish"; MessagesFile: "compiler:Languages\Polish.isl"

[Messages]
polish.WelcomeLabel2=Jeden program do wszystkich programów CCTVG. Zainstalujesz w nim każdy kupiony program swoim kluczem CD KEY i dostaniesz znać o nowych wersjach.

[Tasks]
Name: "desktopicon"; Description: "Ikona na pulpicie"
Name: "autostart"; Description: "Sprawdzaj aktualizacje przy starcie Windows"

[Files]
Source: "CCTVG Programy.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CCTVG\{#AppName}"; Filename: "{app}\CCTVG Programy.exe"; Comment: "Instalowanie i aktualizowanie programów CCTVG"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\CCTVG Programy.exe"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "CCTVG Programy"; ValueData: """{app}\CCTVG Programy.exe"" --sprawdz"; Flags: uninsdeletevalue; Tasks: autostart

[Run]
Filename: "{app}\CCTVG Programy.exe"; Description: "Uruchom {#AppName}"; Flags: postinstall nowait skipifsilent
Filename: "{app}\CCTVG Programy.exe"; Flags: nowait; Check: WizardSilentUpdate

[UninstallDelete]
Type: filesandordirs; Name: "{localappdata}\CCTVG\Programy"

[Code]
// Po cichej aktualizacji z programu (/SILENT) otwórz go ponownie; przy /VERYSILENT nie.
function WizardSilentUpdate: Boolean;
begin
  Result := WizardSilent and (Pos('/VERYSILENT', Uppercase(GetCmdTail)) = 0);
end;
