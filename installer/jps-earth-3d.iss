; JPS EARTH 3D - Inno Setup 6 installer script
; Build: ISCC.exe installer\jps-earth-3d.iss

#define MyAppName "JPS EARTH 3D"
#define MyAppVersion "1.1.0"
#define MyAppPublisher "JPSNEXO Digital Solutions"
#define MyAppExeName "jps-earth-3d.exe"
#define MyAppDir "..\src-tauri\target\release"

[Setup]
AppId={{7C1D9E4A-3B6F-4E2A-9D58-2F1A6B8C4D70}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=..\dist-installer
OutputBaseFilename=JPS-Earth-3D-Setup-{#MyAppVersion}
SetupIconFile=..\src-tauri\icons\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no
ChangesAssociations=yes
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} - Instalador
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}
VersionInfoVersion={#MyAppVersion}.0

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#MyAppDir}\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\src-tauri\icons\jpsproj.ico"; DestDir: "{app}\icons"; Flags: ignoreversion

[Registry]
Root: HKA; Subkey: "Software\Classes\.jpsproj"; ValueType: string; ValueName: ""; ValueData: "JpsEarth3D.jpsproj"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.jpsproj"; ValueType: string; ValueName: "Content Type"; ValueData: "application/x-jps-earth-3d-project"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.jpsproj"; ValueType: string; ValueName: "PerceivedType"; ValueData: "document"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.jpsproj"; ValueType: string; ValueName: ""; ValueData: "Projeto JPS EARTH 3D"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.jpsproj"; ValueType: string; ValueName: "FriendlyTypeName"; ValueData: "Projeto JPS EARTH 3D"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.jpsproj\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\icons\jpsproj.ico,0"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.jpsproj\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\.kml"; ValueType: string; ValueName: ""; ValueData: "JpsEarth3D.kml"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.kmz"; ValueType: string; ValueName: ""; ValueData: "JpsEarth3D.kmz"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kml"; ValueType: string; ValueName: ""; ValueData: "Arquivo KML do JPS EARTH 3D"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kml\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kml\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kmz"; ValueType: string; ValueName: ""; ValueData: "Arquivo KMZ do JPS EARTH 3D"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kmz\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#MyAppExeName},0"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\JpsEarth3D.kmz\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Flags: uninsdeletekey

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  SHCNE_ASSOCCHANGED = $08000000;
  SHCNF_IDLIST = $0000;

procedure SHChangeNotify(EventId: Cardinal; Flags: Cardinal; Item1: Cardinal; Item2: Cardinal);
  external 'SHChangeNotify@shell32.dll stdcall';

function HasWebView2Runtime(): Boolean;
var
  Value: String;
begin
  Result :=
    RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Value) or
    RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Value) or
    RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Value);
end;

procedure RegisterOpenWith(const Ext: String);
var
  BaseKey, OldMru, NewMru, ExistingLetter, Letter, Existing: String;
  I, Code: Integer;
begin
  BaseKey := 'Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\' + Ext + '\OpenWithList';
  if not RegQueryStringValue(HKCU, BaseKey, 'MRUList', OldMru) then
    OldMru := '';
  NewMru := '';
  ExistingLetter := '';
  for I := 1 to Length(OldMru) do
  begin
    Letter := Copy(OldMru, I, 1);
    if RegQueryStringValue(HKCU, BaseKey, Letter, Existing) and (CompareText(Existing, 'jps-earth-3d.exe') = 0) then
    begin
      ExistingLetter := Letter;
      Continue;
    end;
    NewMru := NewMru + Letter;
  end;
  if ExistingLetter = '' then
  begin
    for Code := Ord('a') to Ord('z') do
    begin
      Letter := Chr(Code);
      if Pos(Letter, NewMru) > 0 then
        Continue;
      if not RegQueryStringValue(HKCU, BaseKey, Letter, Existing) then
      begin
        ExistingLetter := Letter;
        Break;
      end;
    end;
  end;
  if ExistingLetter <> '' then
  begin
    RegWriteStringValue(HKCU, BaseKey, ExistingLetter, 'jps-earth-3d.exe');
    RegWriteStringValue(HKCU, BaseKey, 'MRUList', ExistingLetter + NewMru);
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    RegisterOpenWith('.kml');
    RegisterOpenWith('.kmz');
    RegisterOpenWith('.jpsproj');
    SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, 0, 0);
  end;
end;

function InitializeSetup(): Boolean;
begin
  Result := True;
  if not HasWebView2Runtime() then
  begin
    if MsgBox('O Microsoft Edge WebView2 Runtime nao foi encontrado.' + #13#10 +
      'Ele e necessario para o JPS EARTH 3D funcionar.' + #13#10#13#10 +
      'Deseja continuar a instalacao mesmo assim?', mbConfirmation, MB_YESNO) = IDNO then
      Result := False;
  end;
end;
