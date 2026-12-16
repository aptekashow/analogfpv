[Setup]
AppId={{7A22E941-8B6D-4A18-AF8B-ANALOGFPV2026}
AppName=AnalogFPV
AppVersion=1.0.0
AppPublisher=AnalogFPV
DefaultDirName={autopf}\AnalogFPV
DefaultGroupName=AnalogFPV
OutputDir=output
OutputBaseFilename=AnalogFPV-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64
UninstallDisplayIcon={app}\AnalogFPV.exe

[Tasks]
Name: "desktopicon"; Description: "Создать ярлык на рабочем столе"; GroupDescription: "Дополнительные задачи:"; Flags: unchecked

[Files]
Source: "..\dist\AnalogFPV\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\AnalogFPV"; Filename: "{app}\AnalogFPV.exe"
Name: "{autodesktop}\AnalogFPV"; Filename: "{app}\AnalogFPV.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\AnalogFPV.exe"; Description: "Запустить AnalogFPV"; Flags: postinstall nowait skipifsilent
