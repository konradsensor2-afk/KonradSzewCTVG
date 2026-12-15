' CCTVG Modul Rekrutacja - uruchamia program w osobnym oknie (Chrome lub Edge, tryb aplikacji)
Option Explicit
Dim sh, fs, url, env, cands, p, dir
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
dir = fs.GetParentFolderName(WScript.ScriptFullName)
url = "https://konradszewcctvg.org/rekrutacja/"
If WScript.Arguments.Count > 0 Then
  If LCase(WScript.Arguments(0)) = "demo" Then url = "file:///" & Replace(dir & "\demo.html", "\", "/")
End If
Set env = sh.Environment("PROCESS")
cands = Array( _
  env("LOCALAPPDATA") & "\Google\Chrome\Application\chrome.exe", _
  env("ProgramFiles") & "\Google\Chrome\Application\chrome.exe", _
  env("ProgramFiles(x86)") & "\Google\Chrome\Application\chrome.exe", _
  env("ProgramFiles(x86)") & "\Microsoft\Edge\Application\msedge.exe", _
  env("ProgramFiles") & "\Microsoft\Edge\Application\msedge.exe")
For Each p In cands
  If Len(p) > 0 And fs.FileExists(p) Then
    sh.Run """" & p & """ --app=""" & url & """ --window-size=1366,860", 1, False
    WScript.Quit
  End If
Next
sh.Run url, 1, False
