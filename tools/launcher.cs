using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("JMonitor")]
[assembly: AssemblyDescription("JMonitor · AI 用量实时监控")]
[assembly: AssemblyProduct("JMonitor")]
[assembly: AssemblyVersion("1.1.0.0")]
[assembly: AssemblyFileVersion("1.1.0.0")]

static class Program
{
    static string FindProjectDir(string start)
    {
        if (string.IsNullOrEmpty(start)) return null;
        var dir = new DirectoryInfo(start);
        for (int i = 0; i < 5 && dir != null; i++, dir = dir.Parent)
        {
            string electron = Path.Combine(dir.FullName, @"node_modules\electron\dist\electron.exe");
            string pkg = Path.Combine(dir.FullName, "package.json");
            if (File.Exists(electron) && File.Exists(pkg))
                return dir.FullName;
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
                "未找到 Electron 运行环境，请先在项目根目录执行 npm install。",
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
            Arguments = "\"" + dir + "\"",
            WorkingDirectory = dir,
            UseShellExecute = false
        };
        Process.Start(psi);
    }
}
