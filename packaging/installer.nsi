Unicode true
Target amd64-unicode
!include MUI2.nsh
!include "${MANIFEST}"
!include LogicLib.nsh
!include WordFunc.nsh
!include WinVer.nsh
!define PRODUCT "Omega Cast"
!define VERSION "1.0.0"
!define REMOVEKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OmegaCast"
!define EDGEKEY "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
Name "${PRODUCT}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\Omega Cast"
RequestExecutionLevel user
ManifestSupportedOS Win10
SetCompressor zlib
!uninstfinalize 'bash "${SIGNER}" "%1"' = 0
CRCCheck force
ShowInstDetails show
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "${PRODUCT}"
VIAddVersionKey "FileDescription" "Omega Cast offline setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Omega Cast"
!define MUI_ICON "..\studio\assets\cast.ico"
!define MUI_UNICON "..\studio\assets\cast.ico"
!define MUI_WELCOMEPAGE_TITLE "Install Omega Cast"
!define MUI_WELCOMEPAGE_TEXT "Windows x64 · ${VERSION}$\r$\n$\r$\nSetup includes the Direct3D renderer, FFmpeg, .NET and Microsoft WebView2. No internet connection is required for setup.$\r$\n$\r$\nClose Omega Cast before installing. Your projects and recordings stay in your user profile."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\app\OmegaCast.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!macro CheckRunning
 System::Call 'kernel32::OpenMutexW(i 0x100000, i 0, w "Local\OmegaCastStudio") p.r0'
 ${If} $0 != 0
  System::Call 'kernel32::CloseHandle(p r0)'
  MessageBox MB_ICONSTOP "Close Omega Cast first." /SD IDOK
  Abort
 ${EndIf}
!macroend
Function .onInit
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Omega Cast"
 ${IfNot} ${AtLeastWin11}
  MessageBox MB_ICONSTOP "Windows 11 x64 is required." /SD IDOK
  Abort
 ${EndIf}
 !insertmacro CheckRunning
FunctionEnd
Function un.onInit
 !insertmacro CheckRunning
FunctionEnd

Function WebViewAvailable
 SetRegView 32
 ReadRegStr $1 HKLM "${EDGEKEY}" "pv"
 ReadRegStr $2 HKCU "${EDGEKEY}" "pv"
 SetRegView 64
 StrCpy $0 0
 ${VersionCompare} "$1" "120.0.0.0" $3
 ${If} $3 != 2
  StrCpy $0 1
 ${EndIf}
 ${VersionCompare} "$2" "120.0.0.0" $3
 ${If} $3 != 2
  StrCpy $0 1
 ${EndIf}
FunctionEnd

Section "Studio"
 SetShellVarContext current
 Call WebViewAvailable
 ${If} $0 == 0
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  SetCompress off
  File "/oname=WebView2.exe" "${RUNTIME}"
  SetCompress auto
  DetailPrint "Installing Microsoft WebView2 from the offline package..."
  ExecWait '"$PLUGINSDIR\WebView2.exe" /silent /install' $4
  Call WebViewAvailable
  ${If} $0 == 0
   MessageBox MB_ICONSTOP "The WebView2 runtime could not be installed. Microsoft setup returned $4. Check your Windows installation policy." /SD IDOK
   Abort
  ${EndIf}
 ${EndIf}
 ; Recover an interrupted directory swap before preparing a new payload.
 IfFileExists "$INSTDIR\app\OmegaCast.exe" prepare
 IfFileExists "$INSTDIR\previous\OmegaCast.exe" 0 prepare
 ClearErrors
 Rename "$INSTDIR\previous" "$INSTDIR\app"
 IfErrors failure
 prepare:
 ; Never activate unknown files left in an interrupted staging directory.
 !insertmacro ClearFiles "stage"
 IfFileExists "$INSTDIR\stage\*.*" failure
 SetOutPath "$INSTDIR\stage"
 SetOverwrite on
 ClearErrors
 File /r "${PAYLOAD}\*.*"
 IfErrors failure
 SetOutPath "$INSTDIR"
 !insertmacro CheckRunning
 IfFileExists "$INSTDIR\app\OmegaCast.exe" 0 activate
 IfFileExists "$INSTDIR\previous\*.*" failure
 ClearErrors
 Rename "$INSTDIR\app" "$INSTDIR\previous"
 IfErrors failure
 activate:
 ClearErrors
 Rename "$INSTDIR\stage" "$INSTDIR\app"
 IfErrors rollback
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 IfErrors rollbackNew
 CreateShortCut "$SMPROGRAMS\Omega Cast.lnk" "$INSTDIR\app\OmegaCast.exe"
 CreateShortCut "$DESKTOP\Omega Cast.lnk" "$INSTDIR\app\OmegaCast.exe"
 WriteRegStr HKCU "${REMOVEKEY}" "DisplayName" "${PRODUCT}"
 WriteRegStr HKCU "${REMOVEKEY}" "DisplayVersion" "${VERSION}"
 WriteRegStr HKCU "${REMOVEKEY}" "DisplayIcon" "$INSTDIR\app\OmegaCast.exe"
 WriteRegStr HKCU "${REMOVEKEY}" "InstallLocation" "$INSTDIR"
 WriteRegStr HKCU "${REMOVEKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${REMOVEKEY}" "NoModify" 1
 WriteRegDWORD HKCU "${REMOVEKEY}" "NoRepair" 1
 !insertmacro ClearFiles "previous"
 Goto done
 rollbackNew:
 Rename "$INSTDIR\app" "$INSTDIR\stage"
 rollback:
 Rename "$INSTDIR\previous" "$INSTDIR\app"
 failure:
 MessageBox MB_ICONSTOP "Installation failed. Check free space, close any running studio processes and retry." /SD IDOK
 Abort
 done:
SectionEnd

Section "Uninstall"
 SetShellVarContext current
 SetRegView 64
 Delete "$SMPROGRAMS\Omega Cast.lnk"
 Delete "$DESKTOP\Omega Cast.lnk"
 DeleteRegKey HKCU "${REMOVEKEY}"
 !insertmacro ClearFiles "app"
 !insertmacro ClearFiles "stage"
 !insertmacro ClearFiles "previous"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
