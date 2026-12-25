// CCTVG Programy – jedno okno do instalowania i aktualizowania wszystkich programów CCTVG (Windows, .NET Framework 4).
// „CCTVG Programy.exe --sprawdz” – ciche sprawdzenie aktualizacji (przy starcie Windows).
// „CCTVG Programy.exe --raport plik.txt” – zapisuje, co program widzi (pomoc techniczna, testy).
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Cctvg;
[assembly: AssemblyTitle("CCTVG Programy")]
[assembly: AssemblyProduct("CCTVG Programy")]
[assembly: AssemblyCompany("CCTVG Konrad Szewc")]
[assembly: AssemblyDescription("Instalowanie i aktualizowanie programów CCTVG")]
[assembly: AssemblyCopyright("© CCTVG Konrad Szewc")]
[assembly: AssemblyVersion("1.1.0.0")]
[assembly: AssemblyFileVersion("1.1.0.0")]

namespace Cctvg
{
    public static class App
    {
        public const string Version = "1.1.0", Title = "CCTVG Programy", Phone = "731 263 588";
        [STAThread]
        static int Main(string[] args)
        {
            Net.Init();
            string a = args.Length > 0 ? args[0].ToLowerInvariant() : "";
            if (a == "--raport") return Report(args.Length > 1 ? args[1] : "raport.txt");
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            if (a == "--sprawdz") { Background.Run(); return 0; }
            bool first;
            using (Mutex m = new Mutex(true, "CCTVG-Programy-okno", out first))
            {
                if (!first) { MessageBox.Show("Program CCTVG Programy jest już otwarty.", Title, MessageBoxButtons.OK, MessageBoxIcon.Information); return 0; }
                Application.Run(new MainForm());
            }
            return 0;
        }
        static int Report(string file)
        {
            StringBuilder b = new StringBuilder("CCTVG Programy " + Version + "\r\n");
            List<Local> all = Reg.Installed(); Dictionary<string, Entry> st = Store.Load(); bool ok = true;
            foreach (Prog p in Catalog.All)
            {
                Entry e; st.TryGetValue(p.Slug, out e);
                Server s = Net.Check(p.Slug); Local l = Reg.For(p, e, all); ok &= s.Ready;
                b.Append(p.Slug + " | sklep: " + (s.Ready ? s.Version + " " + s.SizeMb.ToString(CultureInfo.InvariantCulture) + " MB" : "brak " + s.Error) + " | komputer: " + (l == null ? "-" : l.Name + " " + l.Version + " " + l.Exe) + " | " + Logic.Status(l, e, s) + "\r\n");
            }
            File.WriteAllText(file, b.ToString(), Encoding.UTF8);
            return ok ? 0 : 2;
        }
        public static void Open(string url)
        {
            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
            catch (Exception) { MessageBox.Show("Nie udało się otworzyć strony:\n" + url, Title); }
        }
    }

    static class Ui
    {
        public static readonly Color Ink = ColorTranslator.FromHtml("#0f2a1e"), Muted = ColorTranslator.FromHtml("#52665c"), Line = ColorTranslator.FromHtml("#d5deda"),
            Green = ColorTranslator.FromHtml("#007438"), Soft = ColorTranslator.FromHtml("#eef4f0"), Bad = ColorTranslator.FromHtml("#b3261e");
        public static float Scale = 1f;
        public static int S(int v) { return (int)Math.Round(v * Scale); }
        public static Font F(float size, bool bold) { return new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Point); }
        public static GraphicsPath Round(Rectangle r, int d)
        {
            GraphicsPath p = new GraphicsPath(); d *= 2;
            p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure(); return p;
        }
    }

    // Przycisk: wypełniony (główna czynność) albo z ramką.
    class Btn : Button
    {
        public bool Main; bool hot;
        public Btn(string text, bool main) { Text = text; Main = main; SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true); Font = Ui.F(9.75f, true); Cursor = Cursors.Hand; Height = Ui.S(38); }
        protected override void OnMouseEnter(EventArgs e) { hot = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hot = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; g.Clear(Parent == null ? Color.White : Parent.BackColor);
            Rectangle r = new Rectangle(1, 1, Width - 3, Height - 3);
            Color fill = !Enabled ? Ui.Soft : Main ? (hot ? Ui.Green : Ui.Ink) : (hot ? Ui.Soft : Color.White);
            using (GraphicsPath p = Ui.Round(r, Ui.S(5))) using (SolidBrush b = new SolidBrush(fill)) using (Pen n = new Pen(!Enabled ? Ui.Line : Ui.Ink, Main ? 1f : 1.4f))
            { g.FillPath(b, p); if (!Main || !Enabled) g.DrawPath(n, p); }
            if (Focused && ShowFocusCues) using (GraphicsPath p = Ui.Round(new Rectangle(4, 4, Width - 9, Height - 9), Ui.S(3))) using (Pen n = new Pen(Main ? Color.White : Ui.Green, 1.5f)) g.DrawPath(n, p);
            TextRenderer.DrawText(g, Text, Font, ClientRectangle, !Enabled ? Ui.Muted : Main ? Color.White : Ui.Ink, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine);
        }
    }

    class Row : Panel
    {
        public readonly Prog P; public Local L; public Server Srv; public Entry E; public Stan St = Stan.Nieznany;
        public readonly Btn Act = new Btn("", true), More = new Btn("Więcej", false);
        public bool Busy, Loaded, Own; public string Msg; public bool MsgBad; public int Percent = -1; public volatile bool Cancel;
        static readonly Font FName = Ui.F(12f, true), FText = Ui.F(9.5f, false), FBold = Ui.F(9.5f, true);
        public Row(Prog p)
        {
            P = p; BackColor = Color.White; Dock = DockStyle.Top; Height = Ui.S(84); DoubleBuffered = true; ResizeRedraw = true;
            Act.Size = new Size(Ui.S(132), Ui.S(38)); More.Size = new Size(Ui.S(88), Ui.S(38));
            Act.AccessibleName = p.Name; More.AccessibleName = p.Name + " – więcej";
            Controls.Add(Act); Controls.Add(More);
        }
        protected override void OnLayout(LayoutEventArgs e)
        {
            base.OnLayout(e); int y = (Height - Act.Height) / 2;
            More.Location = new Point(Width - Ui.S(28) - More.Width, y); Act.Location = new Point(More.Left - Ui.S(10) - Act.Width, y);
        }
        public void Show_()
        {
            if (Busy) { Act.Text = "Anuluj"; Act.Main = false; Act.Enabled = Percent >= 0 && !Cancel; More.Enabled = false; }
            else
            {
                More.Enabled = true; bool ready = Srv != null && Srv.Ready;
                if (St == Stan.Aktualizacja) { Act.Text = "Aktualizuj"; Act.Main = true; Act.Enabled = true; }
                else if (L != null) { Act.Text = "Uruchom"; Act.Main = false; Act.Enabled = L.Exe != null; }
                else { Act.Text = "Zainstaluj"; Act.Main = true; Act.Enabled = ready; }
            }
            Act.Invalidate(); Invalidate();
        }
        string Status(out Color c)
        {
            c = Ui.Muted;
            if (Msg != null) { if (MsgBad) c = Ui.Bad; return Msg; }
            if (!Loaded) return "Sprawdzam…";
            string size = Srv != null && Srv.Ready && Srv.SizeMb > 0 ? Srv.SizeMb.ToString(Srv.SizeMb < 10 ? "0.0" : "0", new CultureInfo("pl-PL")) + " MB" : "";
            if (St == Stan.Aktualizacja) { c = Ui.Green; return "Nowa wersja " + Srv.Version + ", masz " + (Ver.Nice(L.Version).Length > 0 ? Ver.Nice(L.Version) : "starszą") + (size == "" ? "" : "  ·  " + size); }
            if (L != null) return "Zainstalowany " + Ver.Nice(L.Version) + (St == Stan.Aktualny ? "  ·  aktualny" : "");
            if (Srv == null || !Srv.Ready) return Srv != null && Srv.Error != null ? Srv.Error : "Instalator chwilowo niedostępny";
            return "Nie zainstalowany" + (size == "" ? "" : "  ·  " + size);
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; g.Clear(Color.White);
            using (Pen n = new Pen(Ui.Line)) g.DrawLine(n, Ui.S(28), Height - 1, Width - Ui.S(28), Height - 1);
            Rectangle t = new Rectangle(Ui.S(28), (Height - Ui.S(48)) / 2, Ui.S(48), Ui.S(48));
            using (GraphicsPath p = Ui.Round(t, Ui.S(8))) using (SolidBrush b = new SolidBrush(ColorTranslator.FromHtml(P.Color))) g.FillPath(b, p);
            TextRenderer.DrawText(g, P.Mark, FName, t, ColorTranslator.FromHtml(P.On), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPadding);
            int x = t.Right + Ui.S(16), w = Act.Left - Ui.S(16) - x;
            TextFormatFlags f = TextFormatFlags.Left | TextFormatFlags.EndEllipsis | TextFormatFlags.SingleLine | TextFormatFlags.NoPadding;
            TextRenderer.DrawText(g, P.Name, FName, new Rectangle(x, Ui.S(12), w, Ui.S(24)), Ui.Ink, f);
            Color c; string s = Status(out c);
            TextRenderer.DrawText(g, P.Desc, FText, new Rectangle(x, Ui.S(36), w, Ui.S(18)), Ui.Muted, f);
            TextRenderer.DrawText(g, s, FBold, new Rectangle(x, Ui.S(55), w, Ui.S(19)), c, f);
            if (Busy && Percent >= 0)
            {
                Rectangle r = new Rectangle(x, Ui.S(76), w, Ui.S(4));
                using (SolidBrush b = new SolidBrush(Ui.Line)) g.FillRectangle(b, r);
                using (SolidBrush b = new SolidBrush(Ui.Green)) g.FillRectangle(b, new Rectangle(r.X, r.Y, r.Width * Percent / 100, r.Height));
            }
        }
    }

    class KeyDialog : Form
    {
        readonly TextBox box = new TextBox(); readonly Label err = new Label();
        public string Key { get { return Logic.CleanKey(box.Text); } }
        public KeyDialog(Prog p, string old, string message)
        {
            Text = p == null ? "Dodaj program" : p.Name + " – CD KEY"; Font = Ui.F(9.75f, false); BackColor = Color.White; ForeColor = Ui.Ink; FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = MinimizeBox = false; ShowInTaskbar = false; StartPosition = FormStartPosition.CenterParent; ClientSize = new Size(Ui.S(460), Ui.S(214));
            Label l = new Label { Text = "Wpisz CD KEY z e-maila po zakupie", Font = Ui.F(12f, true), Location = new Point(Ui.S(24), Ui.S(20)), AutoSize = true };
            Label h = new Label { Text = p == null ? "Rozpoznam, do którego programu jest ten klucz." : "Wystarczy raz. Klucz zostanie na tym komputerze, zaszyfrowany.", ForeColor = Ui.Muted, Location = new Point(Ui.S(24), Ui.S(48)), AutoSize = true };
            box.Font = new Font("Consolas", 12f); box.Location = new Point(Ui.S(24), Ui.S(78)); box.Width = Ui.S(412); box.CharacterCasing = CharacterCasing.Upper; box.MaxLength = 200; box.Text = old; box.AccessibleName = "CD KEY";
            err.ForeColor = Ui.Bad; err.Location = new Point(Ui.S(24), Ui.S(112)); err.Size = new Size(Ui.S(412), Ui.S(36)); err.Text = message ?? "";
            LinkLabel buy = new LinkLabel { Text = "Nie mam klucza, chcę kupić", LinkColor = Ui.Green, Location = new Point(Ui.S(24), Ui.S(169)), AutoSize = true }; buy.LinkClicked += delegate { App.Open(p == null ? Net.Site + "/sklep.html" : p.Page); };
            Btn ok = new Btn("Dalej", true) { Location = new Point(Ui.S(336), Ui.S(158)), Width = Ui.S(100) }, no = new Btn("Anuluj", false) { Location = new Point(Ui.S(228), Ui.S(158)), Width = Ui.S(100), DialogResult = DialogResult.Cancel };
            ok.Click += delegate { if (Logic.GoodKey(Key)) DialogResult = DialogResult.OK; else { err.Text = "To nie wygląda na CD KEY. Skopiuj go w całości z e-maila."; box.Focus(); } };
            Controls.AddRange(new Control[] { l, h, box, err, buy, no, ok }); AcceptButton = ok; CancelButton = no;
        }
    }

    class MainForm : Form
    {
        readonly List<Row> rows = new List<Row>(); readonly Panel list = new Panel(); readonly Label title = new Label(), sub = new Label(), foot = new Label();
        readonly Btn refresh = new Btn("Sprawdź ponownie", false), all = new Btn("Aktualizuj wszystko", true), add = new Btn("Dodaj program", true), add2 = new Btn("Wpisz CD KEY", true); readonly Panel empty = new Panel(); readonly Label emptyT = new Label(), emptyD = new Label(); readonly ContextMenuStrip menu = new ContextMenuStrip();
        Dictionary<string, Entry> state = Store.Load(); bool working, checking; string[] self;
        public MainForm()
        {
            using (Graphics g = CreateGraphics()) Ui.Scale = g.DpiX / 96f;
            Text = App.Title; BackColor = Color.White; ForeColor = Ui.Ink; Font = Ui.F(9.75f, false); AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.CenterScreen;
            Rectangle wa = Screen.PrimaryScreen.WorkingArea; ClientSize = new Size(Math.Min(Ui.S(820), wa.Width - 40), Math.Min(Ui.S(560), wa.Height - 60)); MinimumSize = new Size(Math.Min(Ui.S(780), wa.Width - 40), Ui.S(420));
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) { }
            Panel head = new Panel { Dock = DockStyle.Top, Height = Ui.S(92), BackColor = Color.White }, bottom = new Panel { Dock = DockStyle.Bottom, Height = Ui.S(40), BackColor = Ui.Soft };
            title.Text = "Twoje programy"; title.Font = Ui.F(17f, true); title.AutoSize = true; title.Location = new Point(Ui.S(24), Ui.S(16));
            sub.Text = "Sprawdzam aktualizacje…"; sub.ForeColor = Ui.Muted; sub.AutoSize = true; sub.Location = new Point(Ui.S(27), Ui.S(52));
            refresh.Width = Ui.S(150); all.Width = Ui.S(170); add.Width = Ui.S(140); all.Visible = false;
            head.Controls.AddRange(new Control[] { title, sub, add, refresh, all });
            head.Layout += delegate { add.Location = new Point(head.Width - Ui.S(28) - add.Width, Ui.S(26)); refresh.Location = new Point(add.Left - Ui.S(10) - refresh.Width, Ui.S(26)); all.Location = new Point(refresh.Left - Ui.S(10) - all.Width, Ui.S(26)); };
            head.Paint += delegate(object o, PaintEventArgs e) { using (Pen n = new Pen(Ui.Ink, Ui.S(2))) e.Graphics.DrawLine(n, Ui.S(28), head.Height - 2, head.Width - Ui.S(28), head.Height - 2); };
            foot.Dock = DockStyle.Fill; foot.TextAlign = ContentAlignment.MiddleLeft; foot.Padding = new Padding(Ui.S(26), 0, 0, 0); foot.ForeColor = Ui.Muted; foot.Text = "Pomoc: " + App.Phone + "   ·   konradszewcctvg.org   ·   wersja " + App.Version; bottom.Controls.Add(foot);
            list.Dock = DockStyle.Fill; list.AutoScroll = true; list.BackColor = Color.White;
            foreach (Prog p in Catalog.All) { Row r = new Row(p); Row q = r; r.Act.Click += delegate { Primary(q); }; r.More.Click += delegate { Menu_(q); }; rows.Add(r); }
            for (int i = rows.Count - 1; i >= 0; i--) { rows[i].Act.TabIndex = 0; list.Controls.Add(rows[i]); }
            empty.Dock = DockStyle.Top; empty.Height = Ui.S(230); empty.BackColor = Color.White; empty.Visible = false;
            emptyT.Text = "Dodaj swój pierwszy program"; emptyT.Font = Ui.F(14f, true); emptyT.AutoSize = true; emptyT.Location = new Point(Ui.S(25), Ui.S(34));
            emptyD.Text = "Wpisz CD KEY z e-maila po zakupie. Program CCTVG rozpozna się sam."; emptyD.ForeColor = Ui.Muted; emptyD.AutoSize = true; emptyD.Location = new Point(Ui.S(27), Ui.S(68));
            add2.Location = new Point(Ui.S(28), Ui.S(104)); add2.Width = Ui.S(160); empty.Controls.AddRange(new Control[] { emptyT, emptyD, add2 }); list.Controls.Add(empty);
            Controls.Add(list); Controls.Add(bottom); Controls.Add(head);
            add.Click += delegate { AddProgram(null, null); }; add2.Click += delegate { AddProgram(null, null); }; refresh.Click += delegate { CheckAll(); }; all.Click += delegate { UpdateAll(); };
            Shown += delegate { CleanDownloads(); CheckAll(); };
#if TEST
            // Tylko wersja testowa: „--auto <program> <klucz> <plik wyniku>” klika główny przycisk i zapisuje stan okna.
            string[] av = Environment.GetCommandLineArgs();
            if (av.Length > 4 && av[1] == "--auto")
            {
                Row tr = rows.Find(delegate(Row x) { return x.P.Slug == av[2]; }); int step = 0;
                System.Windows.Forms.Timer tm = new System.Windows.Forms.Timer { Interval = 300 };
                tm.Tick += delegate
                {
                    if (step == 0 && !checking && tr.Loaded) { step = 1; SaveEntry(tr, delegate(Entry e) { e.klucz = Store.Protect(av[3]); }); Primary(tr); }
                    else if (step == 1 && !working && OwnedForms.Length == 0) { step = 2; File.WriteAllText(av[4], tr.St + "|" + (tr.L == null ? "-" : tr.L.Version) + "|" + tr.Msg); tm.Stop(); Close(); }
                };
                tm.Start();
            }
            // „--dodaj <klucz> <plik wyniku>”: wpisuje klucz w „Dodaj program” i zapisuje listę widocznych programów przed i po.
            if (av.Length > 3 && av[1] == "--dodaj")
            {
                int step = 0; string before = "";
                System.Windows.Forms.Timer tm = new System.Windows.Forms.Timer { Interval = 300 };
                tm.Tick += delegate
                {
                    if (step == 0 && !checking && rows.TrueForAll(delegate(Row x) { return x.Loaded; })) { step = 1; before = Seen(); Detect(av[2]); }
                    else if (step == 1 && !working && OwnedForms.Length == 0) { step = 2; File.WriteAllText(av[3], before + "|" + Seen()); tm.Stop(); Close(); }
                };
                tm.Start();
            }
#endif
            FormClosing += delegate(object o, FormClosingEventArgs e) { if (working && MessageBox.Show(this, "Trwa instalowanie. Zamknąć mimo to?", App.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) e.Cancel = true; else foreach (Row r in rows) r.Cancel = true; };
        }
#if TEST
        string Seen() { List<string> s = new List<string>(); foreach (Row r in rows) if (r.Visible) s.Add(r.P.Slug + ":" + r.St); return s.Count == 0 ? (empty.Visible ? "pusto" : "blad") : string.Join(",", s.ToArray()); }
#endif
        static void CleanDownloads() { try { if (Directory.Exists(Store.Downloads)) foreach (string f in Directory.GetFiles(Store.Downloads)) File.Delete(f); } catch (Exception) { } }
        void Ui_(MethodInvoker a) { try { if (!IsDisposed && IsHandleCreated) BeginInvoke(a); } catch (InvalidOperationException) { } }

        void CheckAll()
        {
            if (working || checking) return;
            checking = true; refresh.Enabled = false; add.Enabled = add2.Enabled = false; all.Visible = false; sub.Text = "Sprawdzam aktualizacje…";
            List<Local> inst = Reg.Installed(); int left = rows.Count;
            foreach (Row r0 in rows)
            {
                Row r = r0; r.Msg = null; r.Loaded = false; Local(r, inst); r.Show_();
                ThreadPool.QueueUserWorkItem(delegate
                {
                    Server s = Net.Check(r.P.Slug);
                    Ui_(delegate { r.Srv = s; r.Loaded = true; r.St = Logic.Status(r.L, r.E, s); r.Show_(); if (--left == 0) { checking = false; refresh.Enabled = add.Enabled = add2.Enabled = true; Summary(); CheckSelf(); } });
                });
            }
        }
        void Local(Row r, List<Local> inst) { Entry e; state.TryGetValue(r.P.Slug, out e); r.E = e; r.L = Reg.For(r.P, e, inst); r.Own = Logic.Owned(r.L, Key(r)); r.Visible = r.Own; empty.Visible = !rows.Exists(delegate(Row x) { return x.Own; }); }
        void Summary()
        {
            int up = 0, have = 0, own = 0, off = 0; foreach (Row r in rows) { if (r.St == Stan.Aktualizacja) up++; if (r.L != null) have++; if (r.Own) own++; if (r.Srv != null && r.Srv.Error != null) off++; }
            all.Visible = up > 1; all.Enabled = !working;
            sub.Text = off == rows.Count ? "Brak połączenia ze sklepem. Sprawdź internet." : up == 1 ? "Jest 1 aktualizacja" : up > 1 ? "Aktualizacje do zainstalowania: " + up : have > 0 ? "Wszystko aktualne" : own > 0 ? "Kliknij „Zainstaluj”" : "Tu pojawią się programy, do których masz klucz";
        }
        void CheckSelf()
        {
            if (self != null) return;
            ThreadPool.QueueUserWorkItem(delegate
            {
                string[] u = Net.SelfUpdate(); if (u == null) return;
                Ui_(delegate
                {
                    self = u; if (working) return;
#if TEST
                    if (Array.IndexOf(Environment.GetCommandLineArgs(), "--self") < 0)
#endif
                    if (MessageBox.Show(this, "Jest nowa wersja CCTVG Programy (" + u[0] + "). Zaktualizować teraz?", App.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Information) != DialogResult.Yes) return;
                    working = true; Lock(); sub.Text = "Pobieram nową wersję CCTVG Programy…";
                    ThreadPool.QueueUserWorkItem(delegate
                    {
                        string f = Path.Combine(Store.Downloads, "CCTVG-Programy-" + Guid.NewGuid().ToString("N") + ".exe");
                        try
                        {
                            Net.Download(u[1], f, delegate { return true; });
                            if (Logic.Sha256(f) != u[2] || !Logic.IsExe(f)) { File.Delete(f); throw new AppError("Pobrany plik jest uszkodzony.", false); }
                            Process.Start(new ProcessStartInfo(f, "/SILENT /NORESTART /CLOSEAPPLICATIONS") { UseShellExecute = true });
                            Ui_(delegate { working = false; Close(); });
                        }
                        catch (Exception e) { string m = e.Message; Ui_(delegate { working = false; Lock(); Summary(); MessageBox.Show(this, "Nie udało się zaktualizować.\n" + m, App.Title, MessageBoxButtons.OK, MessageBoxIcon.Warning); }); }
                    });
                });
            });
        }
        void Lock() { refresh.Enabled = add.Enabled = add2.Enabled = !working; all.Enabled = !working; foreach (Row r in rows) if (!r.Busy) { r.Act.Enabled = !working; r.More.Enabled = !working; if (!working) r.Show_(); } }

        void Primary(Row r)
        {
            if (r.Busy) { r.Cancel = true; r.Msg = "Przerywam…"; r.Show_(); return; }
            if (r.St == Stan.Aktualizacja) Install(r, null);
            else if (r.L != null) Launch(r);
            else Install(r, null);
        }
        // „Dodaj program”: klucz -> rozpoznanie w sklepie -> pozycja na liście i pytanie o instalację.
        void AddProgram(string old, string message)
        {
            if (working || checking) return;
            string key; using (KeyDialog d = new KeyDialog(null, old ?? "", message)) { if (d.ShowDialog(this) != DialogResult.OK) return; key = d.Key; }
            Detect(key);
        }
        void Detect(string key)
        {
            working = true; Lock(); sub.Text = "Sprawdzam, do którego programu jest ten klucz…";
            ThreadPool.QueueUserWorkItem(delegate
            {
                string err = null; Prog p = null;
                try { p = Logic.Detect(key, Net.Link, out err); } catch (Exception e) { err = "Nie udało się sprawdzić klucza: " + e.Message; }
                Ui_(delegate
                {
                    working = false; Lock();
                    if (p == null) { Summary(); AddProgram(key, err); return; }
                    Row r = rows.Find(delegate(Row x) { return x.P == p; });
                    r.Msg = null; SaveEntry(r, delegate(Entry e) { e.klucz = Store.Protect(key); });
                    Local(r, Reg.Installed()); r.St = Logic.Status(r.L, r.E, r.Srv); r.Show_(); Summary(); list.ScrollControlIntoView(r);
                    if (r.L != null) { if (r.Msg == null) { r.Msg = "Klucz zapisany"; r.MsgBad = false; r.Show_(); } return; }
                    if (r.Srv == null || !r.Srv.Ready) return;
#if !TEST
                    if (MessageBox.Show(this, "To klucz do programu " + p.Name + ".\nZainstalować go teraz?", App.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
#endif
                    Install(r, null);
                });
            });
        }
        void Forget(Row r)
        {
            if (MessageBox.Show(this, "Usunąć " + r.P.Name + " z listy? Wróci po ponownym wpisaniu CD KEY.", App.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            state.Remove(r.P.Slug); try { Store.Save(state); } catch (Exception) { }
            r.Msg = null; Local(r, Reg.Installed()); r.St = Logic.Status(r.L, r.E, r.Srv); Summary();
        }
        void Launch(Row r)
        {
            try { Process.Start(new ProcessStartInfo(r.L.Exe) { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(r.L.Exe) }); }
            catch (Exception e) { r.Msg = "Nie udało się uruchomić: " + e.Message; r.MsgBad = true; r.Show_(); }
        }
        void Menu_(Row r)
        {
            menu.Items.Clear(); menu.Font = Ui.F(9.75f, false); bool ready = r.Srv != null && r.Srv.Ready;
            if (r.L != null && r.L.Exe != null && r.St == Stan.Aktualizacja) menu.Items.Add("Uruchom", null, delegate { Launch(r); });
            if (r.L != null) menu.Items.Add("Zainstaluj ponownie", null, delegate { Install(r, null); }).Enabled = ready;
            menu.Items.Add(Key(r) == "" ? "Wpisz CD KEY" : "Zmień CD KEY", null, delegate { AskKey(r, null); });
            if (r.P.Demo != "") menu.Items.Add("Otwórz demo", null, delegate { App.Open(Net.Site + r.P.Demo); });
            menu.Items.Add(r.P.Withdrawn ? "Kontakt w sprawie programu" : "Opis i zakup licencji", null, delegate { App.Open(r.P.Page); });
            if (r.L == null) menu.Items.Add("Usuń z listy", null, delegate { Forget(r); });
            menu.Show(r.More, new Point(0, r.More.Height));
        }
        string Key(Row r) { return r.E == null ? "" : Store.Unprotect(r.E.klucz); }
        string AskKey(Row r, string message)
        {
            using (KeyDialog d = new KeyDialog(r.P, Key(r), message))
            {
                if (d.ShowDialog(this) != DialogResult.OK) return null;
                SaveEntry(r, delegate(Entry e) { e.klucz = Store.Protect(d.Key); });
                return d.Key;
            }
        }
        void SaveEntry(Row r, Action<Entry> change)
        {
            Entry e; if (!state.TryGetValue(r.P.Slug, out e) || e == null) state[r.P.Slug] = e = new Entry();
            change(e); r.E = e;
            try { Store.Save(state); } catch (Exception x) { r.Msg = "Nie zapisano ustawień: " + x.Message; r.MsgBad = true; }
        }
        void UpdateAll()
        {
            Queue<Row> q = new Queue<Row>(); foreach (Row r in rows) if (r.St == Stan.Aktualizacja) q.Enqueue(r);
            MethodInvoker next = null; next = delegate { if (q.Count > 0) Install(q.Dequeue(), next); }; next();
        }

        void Install(Row r, MethodInvoker done)
        {
            if (working || checking || r.Srv == null || !r.Srv.Ready) return;
            string key = Key(r); if (key == "") key = AskKey(r, null);
            if (key == null) { if (done != null) done(); return; }
            bool update = r.L != null; Server srv = r.Srv;
            working = true; r.Busy = true; r.Cancel = false; r.Percent = -1; r.MsgBad = false; r.Msg = "Sprawdzam klucz…"; Lock(); r.Show_();
            List<Local> before = Reg.Installed();
            Thread t = new Thread(delegate()
            {
                string msg = null, file = Path.Combine(Store.Downloads, r.P.Slug + "-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe"); bool bad = true, badKey = false; Local got = null;
                try
                {
                    string url = Net.Link(r.P.Slug, key); int last = -1;
                    Net.Download(url, file, delegate(long g, long total)
                    {
                        int pc = total > 0 ? (int)(g * 100 / total) : 0;
                        if (pc != last) { last = pc; string s = "Pobieranie " + pc + "%  ·  " + (g / 1048576.0).ToString("0") + " z " + (total / 1048576.0).ToString("0") + " MB"; Ui_(delegate { if (!r.Cancel) { r.Percent = pc; r.Msg = s; r.Show_(); } }); }
                        return !r.Cancel;
                    });
                    if (!Logic.IsExe(file)) throw new AppError("Pobrany plik nie jest instalatorem Windows. Zadzwoń: " + App.Phone, false);
                    Ui_(delegate { r.Percent = -1; r.Msg = "Instaluję. Postępuj zgodnie z oknem instalatora."; r.Show_(); });
                    int code;
                    using (Process p = Process.Start(new ProcessStartInfo(file, Args(update, file)) { UseShellExecute = true, WorkingDirectory = Store.Downloads })) { p.WaitForExit(); code = p.ExitCode; }
                    if (code != 0 && code != 3010) msg = "Instalowanie zostało przerwane.";
                    else
                    {
                        List<Local> after = Reg.Installed();
                        got = Reg.For(r.P, r.E, after);
                        if (got == null) foreach (Local l in after) if (!before.Exists(delegate(Local b) { return b.Key == l.Key; }) && l.Name.ToLowerInvariant().IndexOf("demo") < 0) { got = l; break; }
                        bad = false; msg = got != null ? null : "Plik uruchomiony, ale Windows nie widzi zainstalowanego programu. Pomoc: " + App.Phone;
                    }
                }
                catch (OperationCanceledException) { msg = "Pobieranie przerwane."; bad = false; badKey = false; got = null; Ui_(delegate { Finish(r, "Pobieranie przerwane.", false, null, false, srv, done, false); }); return; }
                catch (AppError e) { msg = e.Message; badKey = e.BadKey; }
                catch (Win32Exception) { msg = "Windows nie pozwolił uruchomić instalatora."; }
                catch (Exception e) { msg = "Błąd: " + e.Message; }
                finally { try { if (File.Exists(file)) File.Delete(file); } catch (Exception) { } }
                Ui_(delegate { Finish(r, msg, bad, got, badKey, srv, done, !bad); });
            });
            t.IsBackground = true; t.Start();
        }
        static string Args(bool update, string file)
        {
#if TEST
            if (!update) return Environment.GetEnvironmentVariable("CCTVG_TEST_ARGS") ?? "";
#endif
            return update && Logic.IsInno(file) ? "/SILENT /NORESTART /CLOSEAPPLICATIONS" : "";
        }
        void Finish(Row r, string msg, bool bad, Local got, bool badKey, Server srv, MethodInvoker done, bool installed)
        {
            r.Busy = false; r.Percent = -1; r.Msg = msg; r.MsgBad = bad; working = false;
            if (installed) SaveEntry(r, delegate(Entry e) { e.wgrano = srv.Uploaded.ToString("o", CultureInfo.InvariantCulture); e.wersja = srv.Version; if (got != null) e.rejestr = got.Key; });
            Local(r, Reg.Installed()); r.St = Logic.Status(r.L, r.E, r.Srv); r.Show_(); Lock(); Summary();
            if (badKey) { r.Msg = null; if (AskKey(r, msg) != null) { Install(r, done); return; } r.Msg = msg; r.MsgBad = true; r.Show_(); }
            if (done != null) done();
        }
    }

    // Ciche sprawdzenie przy starcie Windows: dymek tylko wtedy, gdy jest co aktualizować.
    static class Background
    {
        public static void Run()
        {
#if TEST
            Thread.Sleep(500);
#else
            Thread.Sleep(20000);
#endif
            Dictionary<string, Entry> st = Store.Load(); List<Local> inst = Reg.Installed(); List<string> up = new List<string>();
            foreach (Prog p in Catalog.All)
            {
                Entry e; st.TryGetValue(p.Slug, out e); Local l = Reg.For(p, e, inst);
                if (l != null && Logic.Status(l, e, Net.Check(p.Slug)) == Stan.Aktualizacja) up.Add(p.Name);
            }
            if (up.Count == 0) return;
            using (NotifyIcon n = new NotifyIcon())
            {
                try { n.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) { n.Icon = SystemIcons.Information; }
                n.Text = "CCTVG: są aktualizacje"; n.Visible = true;
                EventHandler open = delegate { Process.Start(new ProcessStartInfo(Application.ExecutablePath) { UseShellExecute = true }); Application.ExitThread(); };
                n.BalloonTipClicked += open; n.Click += open;
                n.ShowBalloonTip(15000, "Są aktualizacje programów CCTVG", string.Join(", ", up.ToArray()) + ". Kliknij, aby zaktualizować.", ToolTipIcon.Info);
                System.Windows.Forms.Timer t = new System.Windows.Forms.Timer { Interval = 600000 }; t.Tick += delegate { Application.ExitThread(); }; t.Start();
                Application.Run(); n.Visible = false;
            }
        }
    }
}
