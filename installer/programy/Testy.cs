// Testy logiki „CCTVG Programy” (uruchamiane w GitHub Actions na Windows i lokalnie).
using System;
using System.Collections.Generic;
using System.IO;
using Cctvg;
namespace Cctvg { public static class App { public const string Version = "1.0.0"; } }
static class Testy
{
    static int bad, n;
    static void Is(string name, object a, object b) { n++; if (!Equals(a, b)) { bad++; Console.WriteLine("BLAD  " + name + ": jest <" + a + ">, ma byc <" + b + ">"); } }
    static int Main()
    {
        Is("wersja z kropka", Ver.Compare("1.0.", "1.0.0"), 0); Is("nowsza", Ver.Compare("1.0.0", "1.4.0"), -1); Is("1.10>1.9", Ver.Compare("1.10", "1.9"), 1); Is("pusta", Ver.Compare("", "1.0"), null);
        Server s = Net.ParseServer("{\"ready\":true,\"version\":\"1.0.\",\"size_mb\":2.15,\"uploaded_at\":\"2026-12-17T06:58:30.405Z\",\"file\":\"exe\"}");
        Is("json ready", s.Ready, true); Is("json wersja", s.Version, "1.0"); Is("json mb", s.SizeMb, 2.15); Is("json data", s.Uploaded, new DateTime(2026, 12, 17, 6, 58, 30, 405, DateTimeKind.Utc));
        Is("apk pomijany", Net.ParseServer("{\"ready\":true,\"file\":\"apk\"}").Ready, false); Is("brak", Net.ParseServer("{\"ready\":false}").Ready, false);
        Server s14 = new Server { Ready = true, Version = "1.4.0", Uploaded = new DateTime(2026, 12, 25, 9, 36, 32, DateTimeKind.Utc) };
        Is("nie zainstalowany", Logic.Status(null, null, s14), Stan.Brak);
        Is("stary recznie", Logic.Status(new Local { Version = "1.0.0" }, null, s14), Stan.Aktualizacja);
        Is("aktualny recznie", Logic.Status(new Local { Version = "1.4.0" }, null, s14), Stan.Aktualny);
        Is("bez wersji", Logic.Status(new Local { Version = "" }, null, s14), Stan.Nieznany);
        Is("offline", Logic.Status(new Local { Version = "1.0" }, null, new Server()), Stan.Nieznany);
        Is("ten sam plik mimo innej wersji", Logic.Status(new Local { Version = "1.0.0" }, new Entry { wgrano = "2026-12-25T09:36:32.0000000Z" }, s14), Stan.Aktualny);
        Is("nowy plik ta sama wersja", Logic.Status(new Local { Version = "1.4.0" }, new Entry { wgrano = "2026-12-20T00:00:00.0000000Z" }, s14), Stan.Aktualizacja);
        Is("masz nowsza", Logic.Status(new Local { Version = "1.5.0" }, new Entry { wgrano = "2026-12-20T00:00:00.0000000Z" }, s14), Stan.Aktualny);
        foreach (string[] t in new[] { new[] { "CCTVG Spawacz CAD", "cctvg-spawacz" }, new[] { "CCTVG Moduł Rekrutacja", "cctvg1" }, new[] { "CCTVG Hydraulik PRO 1.2", "cctvg-hydraulik-windows" }, new[] { "CCTVG I.G.I", "cctvg" }, new[] { "Moduł dla Firmy", "modul-dla-firmy" }, new[] { "CCTVG Spawacz CAD DEMO", "" }, new[] { "CCTVG Programy", "" }, new[] { "Google Chrome", "" } })
        { string hit = ""; foreach (Prog p in Catalog.All) if (Logic.Matches(p, t[0])) hit += p.Slug; Is("rozpoznanie " + t[0], hit, t[1]); }
        string off = ""; foreach (Prog p in Catalog.All) if (p.Withdrawn) off += p.Slug; Is("wycofane ze sprzedazy", off, "modul-dla-firmy");
        string er; int pyt = 0; Func<string, string, string> sklep = delegate(string slug, string k1) { System.Threading.Interlocked.Increment(ref pyt); if (k1 == "BUDOWA-1234" && slug == "cctvg-budowlanka") return "https://x"; if (k1 == "OFFLINE-1234") throw new AppError("x", false) { Offline = true }; if (slug == "modul-dla-firmy") throw new AppError("brak pliku", false); throw new AppError("zly", true); };
        Prog zn = Logic.Detect("BUDOWA-1234", sklep, out er); Is("klucz rozpoznany", zn == null ? "" : zn.Slug, "cctvg-budowlanka"); Is("klucz rozpoznany bez bledu", er, null); Is("pyta o kazdy program", pyt, Catalog.All.Length);
        Is("klucz obcy", Logic.Detect("OBCYKLUCZ-1", sklep, out er), null); Is("klucz obcy komunikat", er.StartsWith("Ten klucz nie pasuje"), true);
        Is("bez internetu", Logic.Detect("OFFLINE-1234", sklep, out er), null); Is("bez internetu komunikat", er.StartsWith("Brak połączenia"), true);
        Is("moj: zainstalowany", Logic.Owned(new Local(), ""), true); Is("moj: z kluczem", Logic.Owned(null, "ABC"), true); Is("nie moj", Logic.Owned(null, ""), false);
        Is("klucz czyszczony", Logic.CleanKey(" abcd1234-ABCD1234 \r\n"), "ABCD1234-ABCD1234"); Is("klucz zly", Logic.GoodKey("AB"), false); Is("klucz zly znak", Logic.GoodKey("ABCD1234\"}"), false);
        Is("r2 ok", Logic.GoodDownloadUrl("https://d1ee3f461f.r2.cloudflarestorage.com/a/b.exe?x=1"), true);
        foreach (string u in new[] { "http://d1ee.r2.cloudflarestorage.com/a", "https://r2.cloudflarestorage.com.zly.pl/a", "https://zly.pl/a.exe", "https://a@d1.r2.cloudflarestorage.com.x/", "https://d1ee.r2.cloudflarestorage.com:8443/a", "file:///c:/a.exe", "" }) Is("adres odrzucony " + u, Logic.GoodDownloadUrl(u), false);
        string f = Path.GetTempFileName(); File.WriteAllText(f, new string('x', 5000)); Is("nie exe", Logic.IsExe(f), false); File.WriteAllText(f, "MZ" + new string('x', 5000)); Is("udawane exe", Logic.IsExe(f), false); File.Delete(f);
        Is("to jest exe", Logic.IsExe(System.Reflection.Assembly.GetExecutingAssembly().Location), true);
        string k = "ABCD1234-ABCD1234"; string enc = Store.Protect(k); Is("dpapi", Store.Unprotect(enc), k); Is("dpapi ukrywa", enc.Contains("ABCD"), false); Is("dpapi zepsute", Store.Unprotect("bzdura"), "");
        Store.Dir = Path.Combine(Path.GetTempPath(), "cctvg-test-" + Guid.NewGuid().ToString("N"));
        Is("pusty stan", Store.Load().Count, 0); Dictionary<string, Entry> d = new Dictionary<string, Entry>(); d["cctvg1"] = new Entry { klucz = enc, wersja = "1.02" }; Store.Save(d); Store.Save(d); Is("zapis stanu", Store.Load()["cctvg1"].wersja, "1.02"); Is("klucz niejawny w pliku", File.ReadAllText(Path.Combine(Store.Dir, "stan.json")).Contains(k), false); Directory.Delete(Store.Dir, true);
        Console.WriteLine((n - bad) + "/" + n + " testow OK"); return bad == 0 ? 0 : 1;
    }
}
