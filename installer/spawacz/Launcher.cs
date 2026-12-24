// CCTVG Spawacz CAD – program uruchamiający (Windows)
// Otwiera program (zapisany lokalnie – działa bez internetu) w osobnym oknie aplikacji Chrome / Edge.
// "CCTVG Spawacz CAD.exe demo" – uruchamia wersję DEMO z pokazem na żywo.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("CCTVG Spawacz CAD")]
[assembly: AssemblyProduct("CCTVG Spawacz CAD")]
[assembly: AssemblyCompany("CCTVG Konrad Szewc")]
[assembly: AssemblyDescription("Rysunki techniczne 2D/3D dla spawaczy")]
[assembly: AssemblyCopyright("© CCTVG Konrad Szewc")]
[assembly: AssemblyVersion("1.3.0.0")]
[assembly: AssemblyFileVersion("1.3.0.0")]
static class Program
{
    const string Url = "https://konradszewcctvg.org/spawacz/";
    [STAThread]
    static void Main(string[] args)
    {
        try
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            bool demo = args.Length > 0 && args[0].Trim().ToLowerInvariant() == "demo";
            string demoFile = Path.Combine(dir, "demo.html");
            if (demo && !File.Exists(demoFile)) { MessageBox.Show("Brak pliku wersji demo. Zainstaluj program ponownie.", "CCTVG Spawacz CAD", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
            string appFile = Path.Combine(dir, "index.html");
            string url = demo ? new Uri(demoFile).AbsoluteUri : (File.Exists(appFile) ? new Uri(appFile).AbsoluteUri : Url);
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string profile = Path.Combine(local, "CCTVG", "Spawacz", demo ? "ProfilDemo" : "Profil");
            Directory.CreateDirectory(profile);
            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            string[] browsers = {
                Path.Combine(local, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe")
            };
            foreach (string b in browsers)
            {
                if (string.IsNullOrEmpty(b) || !File.Exists(b)) continue;
                string a = "--app=\"" + url + "\" --user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check --disable-features=Translate --window-size=1440,900 --start-maximized --allow-file-access-from-files";
                Process.Start(new ProcessStartInfo(b, a) { UseShellExecute = false });
                return;
            }
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception e)
        {
            MessageBox.Show("Nie udało się uruchomić programu.\n\n" + e.Message + "\n\nPomoc: 731 263 588", "CCTVG Spawacz CAD", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
