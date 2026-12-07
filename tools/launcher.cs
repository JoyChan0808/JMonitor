using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("JMonitor")]
[assembly: AssemblyDescription("JMonitor AI Usage Monitor")]
[assembly: AssemblyProduct("JMonitor")]
[assembly: AssemblyVersion("1.1.1.0")]
[assembly: AssemblyFileVersion("1.1.1.0")]

static class Program
{
    static string FindProjectDir(string start)
    {
        if (string.IsNullOrEmpty(start)) return null;
        var dir = new DirectoryInfo(start.TrimEnd('\\', '/'));
        for (int i = 0; i < 5 && dir != null; i++, dir = dir.Parent)
        {
            string full = dir.FullName.TrimEnd('\\', '/');
            string electron = Path.Combine(full, @"node_modules\electron\dist\electron.exe");
            string pkg = Path.Combine(full, "package.json");
            if (File.Exists(electron) && File.Exists(pkg))
                return full;
        }
        return null;
    }

    [STAThread]
    static void Main(string[] args)
    {
        string dir = FindProjectDir(AppDomain.CurrentDomain.BaseDirectory)
                  ?? FindProjectDir(Environment.CurrentDirectory);

        if (dir == null)
        {
            MessageBox.Show(
                "\u672a\u627e\u5230 Electron \u8fd0\u884c\u73af\u5883\uff0c\u8bf7\u5148\u5728\u9879\u76ee\u6839\u76ee\u5f55\u6267\u884c npm install\u3002",
                "JMonitor",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning
            );
            return;
        }

        string electron = Path.Combine(dir, @"node_modules\electron\dist\electron.exe");
        var psi = new ProcessStartInfo
        {
            FileName = electron,
            Arguments = ".",
            WorkingDirectory = dir,
            UseShellExecute = false
        };
        Process.Start(psi);
    }
}
