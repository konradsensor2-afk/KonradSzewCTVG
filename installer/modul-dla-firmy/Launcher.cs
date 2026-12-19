// CCTVG Moduł dla Firmy (Renger Ochrona Patrol) – program uruchamiający (Windows)
// Otwiera moduł w osobnym oknie aplikacji (Chrome / Edge) z własnym profilem danych na tym komputerze.
// "Moduł dla Firmy.exe demo" – wersja DEMO zapisana lokalnie (bez internetu); "lokalnie" – pełna wersja z dysku (bez strony).
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("CCTVG Moduł dla Firmy")]
[assembly: AssemblyProduct("CCTVG Moduł dla Firmy")]
[assembly: AssemblyCompany("CCTVG Konrad Szewc")]
[assembly: AssemblyDescription("Program dla ochrony obiektu – awizacje, patrole, ewidencje")]
[assembly: AssemblyCopyright("© CCTVG Konrad Szewc")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]
static class Program
{
    const string Url = "https://konradszewcctvg.org/modul-dla-firmy/";
    [STAThread]
    static void Main(string[] args)
    {
        try
        {
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            string tryb = args.Length > 0 ? args[0].Trim().ToLowerInvariant() : "";
            bool demo = tryb == "demo", lokalnie = tryb == "lokalnie";
            string plik = Path.Combine(dir, demo ? "demo.html" : "program.html");
            if ((demo || lokalnie) && !File.Exists(plik)) { MessageBox.Show("Brak pliku programu. Zainstaluj program ponownie.", "CCTVG Moduł dla Firmy", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
            string url = (demo || lokalnie) ? new Uri(plik).AbsoluteUri : Url;
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string profile = Path.Combine(local, "CCTVG", "ModulDlaFirmy", demo ? "ProfilDemo" : (lokalnie ? "ProfilLokalny" : "Profil"));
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
                string a = "--app=\"" + url + "\" --user-data-dir=\"" + profile + "\" --no-first-run --no-default-browser-check --disable-features=Translate --window-size=1366,860";
                Process.Start(new ProcessStartInfo(b, a) { UseShellExecute = false });
                return;
            }
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception e)
        {
            MessageBox.Show("Nie udało się uruchomić programu.\n\n" + e.Message + "\n\nPomoc: 731 263 588", "CCTVG Moduł dla Firmy", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
