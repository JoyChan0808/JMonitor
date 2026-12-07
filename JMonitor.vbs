Set sh = CreateObject("WScript.Shell")
dir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
sh.Run Chr(34) & dir & "\node_modules\electron\dist\electron.exe" & Chr(34) & " .", 0, False
