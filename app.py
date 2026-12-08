from __future__ import annotations
import json, os, secrets, sqlite3, sys, webbrowser
from pathlib import Path
from datetime import date, datetime, timedelta
from urllib.parse import urlparse
import requests
from PySide6.QtCore import Qt, QUrl, QThread, Signal
from PySide6.QtGui import QAction, QKeySequence
from PySide6.QtWidgets import *
from PySide6.QtWebEngineCore import QWebEngineProfile, QWebEnginePage
from PySide6.QtWebEngineWidgets import QWebEngineView

APP = "Konrad CCTVG PRO"
ROOT = Path(os.environ.get("APPDATA", str(Path.home()))) / "KonradCCTVGPRO"
ROOT.mkdir(parents=True, exist_ok=True)
DB = ROOT / "konrad.sqlite3"
SETTINGS = ROOT / "settings.json"
BROWSER = ROOT / "browser"
CACHE = ROOT / "cache"
BROWSER.mkdir(exist_ok=True); CACHE.mkdir(exist_ok=True)
AI = {"ChatGPT":"https://chatgpt.com/","Claude":"https://claude.ai/","Gemini":"https://gemini.google.com/"}
STYLE = """
QWidget{background:#080d0a;color:#e7f5eb;font-family:'Segoe UI';font-size:13px}
QFrame#top{background:#0e1912;border-bottom:1px solid #244832}
QFrame#side{background:#0b140e;border-right:1px solid #244832}
QLabel#brand{color:#68ff9a;font-size:20px;font-weight:800;letter-spacing:1px}
QLabel#title{color:#e7fff0;font-size:25px;font-weight:700}
QLabel#muted{color:#91aa99}
QPushButton{background:#14532f;border:1px solid #2c8050;color:#effff3;border-radius:8px;padding:10px 14px;font-weight:600}
QPushButton:hover{background:#1b6c3d;border-color:#6aff9d}
QPushButton#nav{background:transparent;text-align:left;border:0;color:#b8cdbd;padding:12px}
QPushButton#nav:hover,QPushButton#nav:checked{background:#17452a;color:#72ffa2}
QPushButton#secondary{background:#101a14;border:1px solid #365541;color:#cfe2d4}
QPushButton#danger{background:#411d22;border:1px solid #7e3943}
QLineEdit,QTextEdit,QComboBox{background:#09110b;border:1px solid #31543d;border-radius:7px;padding:9px;color:#e6f4ea}
QTableWidget{background:#0e1811;alternate-background-color:#111f16;border:1px solid #244832;gridline-color:#203c2a}
QHeaderView::section{background:#143521;color:#7cffaa;border:0;padding:9px;font-weight:700}
QTabWidget::pane{border:1px solid #285039;background:#0a120c}
QTabBar::tab{background:#101a14;border:1px solid #294833;color:#bfd3c5;padding:11px 20px;margin-right:4px}
QTabBar::tab:selected{background:#17472a;color:#78ffa6;border-color:#65f795}
QGroupBox{border:1px solid #264a32;border-radius:9px;margin-top:12px;padding:12px;font-weight:700;color:#82f6a5}
QGroupBox::title{subcontrol-origin:margin;left:12px;padding:0 6px}
QStatusBar{background:#0e1912;color:#8ca995;border-top:1px solid #244832}
"""
def settings():
    try: return json.loads(SETTINGS.read_text(encoding="utf-8"))
    except Exception: return {}
def save_settings(v): SETTINGS.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding="utf-8")
def db():
    c=sqlite3.connect(DB)
    c.execute("CREATE TABLE IF NOT EXISTS licenses(id INTEGER PRIMARY KEY,product TEXT,url TEXT,cd_key TEXT UNIQUE,duration TEXT,module TEXT,expires TEXT,status TEXT DEFAULT 'AKTYWNA',created TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS subscriptions(id INTEGER PRIMARY KEY,name TEXT,price TEXT,currency TEXT,cycle TEXT,next_date TEXT,status TEXT,note TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY,name TEXT,note TEXT,created TEXT)")
    c.commit(); return c
def new_key():
    alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "CTVG-"+"-".join("".join(secrets.choice(alphabet) for _ in range(4)) for _ in range(3))

class DriveWorker(QThread):
    done = Signal(str)
    def __init__(self, path): super().__init__(); self.path=path
    def run(self):
        try:
            from google.auth.transport.requests import Request
            from google.oauth2.credentials import Credentials
            from google_auth_oauthlib.flow import InstalledAppFlow
            from googleapiclient.discovery import build
            from googleapiclient.http import MediaFileUpload
            scopes=["https://www.googleapis.com/auth/drive.file"]
            token=ROOT/"google_token.json"; creds=None
            if token.exists(): creds=Credentials.from_authorized_user_file(str(token),scopes)
            if creds and creds.expired and creds.refresh_token: creds.refresh(Request())
            if not creds or not creds.valid:
                flow=InstalledAppFlow.from_client_secrets_file(self.path,scopes)
                creds=flow.run_local_server(port=0,open_browser=True)
            token.write_text(creds.to_json(),encoding="utf-8")
            service=build("drive","v3",credentials=creds,cache_discovery=False)
            filename="Konrad_CCTVG_backup.sqlite3"
            found=service.files().list(q="name='"+filename+"' and trashed=false",spaces="drive",fields="files(id,name)").execute().get("files",[])
            media=MediaFileUpload(str(DB),mimetype="application/x-sqlite3",resumable=True)
            if found:
                service.files().update(fileId=found[0]["id"],media_body=media).execute(); verb="zaktualizowano"
            else:
                service.files().create(body={"name":filename},media_body=media,fields="id").execute(); verb="utworzono"
            self.done.emit("Google Drive: "+verb+" kopię bazy danych.")
        except Exception as e: self.done.emit("Google Drive: "+str(e))

class Browser(QWidget):
    def __init__(self,profile,url):
        super().__init__(); layout=QVBoxLayout(self); layout.setContentsMargins(0,0,0,0)
        self.view=QWebEngineView(self); self.view.setPage(QWebEnginePage(profile,self.view))
        self.view.load(QUrl(url)); layout.addWidget(self.view)

class Window(QMainWindow):
    def __init__(self):
        super().__init__(); self.cfg=settings()
        self.download_dir=Path(self.cfg.get("download_dir",str(Path.home()/"Downloads"/"Konrad CCTVG")))
        self.download_dir.mkdir(parents=True,exist_ok=True)
        self.profile=QWebEngineProfile("KonradCCTVGProfile",self)
        self.profile.setPersistentStoragePath(str(BROWSER)); self.profile.setCachePath(str(CACHE))
        self.profile.setPersistentCookiesPolicy(QWebEngineProfile.PersistentCookiesPolicy.ForcePersistentCookies)
        self.profile.downloadRequested.connect(self.download)
        self.worker=None
        self.setWindowTitle(APP); self.resize(1600,950); self.setMinimumSize(1180,720); self.setStyleSheet(STYLE)
        self.build(); self.showFullScreen()
    def heading(self,title,desc):
        w=QWidget(); l=QVBoxLayout(w); l.setContentsMargins(24,22,24,12)
        a=QLabel(title); a.setObjectName("title"); b=QLabel(desc); b.setObjectName("muted"); l.addWidget(a); l.addWidget(b); return w
    def table(self,headers):
        t=QTableWidget(0,len(headers)); t.setHorizontalHeaderLabels(headers); t.setAlternatingRowColors(True)
        t.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows); t.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        t.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch); return t
    def build(self):
        root=QWidget(); outer=QVBoxLayout(root); outer.setContentsMargins(0,0,0,0); outer.setSpacing(0)
        top=QFrame(); top.setObjectName("top"); tl=QHBoxLayout(top); tl.setContentsMargins(20,10,20,10)
        brand=QLabel("✦  KONRAD CCTVG PRO"); brand.setObjectName("brand"); tl.addWidget(brand); tl.addStretch()
        tl.addWidget(QLabel("AI WORKSPACE  •  PROJECTS  •  LICENSES"))
        full=QPushButton("⛶ Pełny ekran"); full.setObjectName("secondary"); full.clicked.connect(self.toggle_full); tl.addWidget(full)
        outer.addWidget(top)
        body=QHBoxLayout(); body.setSpacing(0)
        side=QFrame(); side.setObjectName("side"); side.setFixedWidth(220); sl=QVBoxLayout(side); sl.setContentsMargins(12,18,12,14)
        cap=QLabel("MENU GŁÓWNE"); cap.setStyleSheet("color:#6e967b;font-size:10px;font-weight:700;letter-spacing:2px"); sl.addWidget(cap)
        self.stack=QStackedWidget(); self.nav=[]
        builders=[("Pulpit",self.home),("Pole robocze AI",self.ai_page),("Moje projekty",self.projects_page),("Pobrane pliki",self.downloads_page),("Licencje i CD KEY",self.licenses_page),("Moje subskrypcje",self.subs_page),("Connectory",self.connectors_page),("Ustawienia",self.settings_page)]
        for i,(name,fn) in enumerate(builders):
            self.stack.addWidget(fn()); b=QPushButton(name); b.setObjectName("nav"); b.setCheckable(True); b.clicked.connect(lambda checked=False,n=i:self.show_page(n)); sl.addWidget(b); self.nav.append(b)
        sl.addStretch(); side_note=QLabel("● WINDOWS DESKTOP\nJeden folder pobierania\nTrwałe sesje przeglądarki"); side_note.setObjectName("muted"); sl.addWidget(side_note)
        body.addWidget(side); body.addWidget(self.stack,1); outer.addLayout(body,1); self.setCentralWidget(root)
        act=QAction(self); act.setShortcut(QKeySequence("F11")); act.triggered.connect(self.toggle_full); self.addAction(act)
        esc=QAction(self); esc.setShortcut(QKeySequence("Escape")); esc.triggered.connect(lambda:self.showMaximized() if self.isFullScreen() else None); self.addAction(esc)
        self.show_page(0)
    def show_page(self,n):
        self.stack.setCurrentIndex(n)
        for i,b in enumerate(self.nav): b.setChecked(i==n)
    def toggle_full(self): self.showNormal() if self.isFullScreen() else self.showFullScreen()
    def home(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Pulpit","Twoje centrum pracy AI, projektów i licencji."))
        grid=QGridLayout()
        for i,(name,desc,target) in enumerate([("3 ASYSTENTÓW AI","ChatGPT • Claude • Gemini",1),("WSPÓLNE POBRANIA","Jeden folder dla wszystkich paneli",3),("LICENCJE I CD KEY","Lokalny rejestr kluczy",4),("MOJE SUBSKRYPCJE","Twoja prywatna lista usług",5)]):
            box=QGroupBox(name); v=QVBoxLayout(box); v.addWidget(QLabel(desc)); btn=QPushButton("Otwórz moduł"); btn.clicked.connect(lambda checked=False,n=target:self.show_page(n)); v.addWidget(btn); grid.addWidget(box,i//2,i%2)
        l.addLayout(grid); l.addStretch(); return w
    def ai_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Duże pole robocze AI","Trzy niezależne karty w jednym wspólnym obszarze programu."))
        self.ai_tabs=QTabWidget(); self.ai_panels={}
        for name,url in AI.items():
            p=Browser(self.profile,url); self.ai_panels[name]=p; self.ai_tabs.addTab(p,name)
        l.addWidget(self.ai_tabs,1)
        row=QHBoxLayout(); a=QLabel("Zaloguj się osobno do ChatGPT, Claude i Gemini w odpowiednich kartach."); a.setObjectName("muted"); row.addWidget(a,1)
        b=QPushButton("Otwórz aktualną usługę w przeglądarce"); b.setObjectName("secondary"); b.clicked.connect(self.open_ai_external); row.addWidget(b); l.addLayout(row)
        return w
    def open_ai_external(self):
        name=self.ai_tabs.tabText(self.ai_tabs.currentIndex()); webbrowser.open(AI[name])
    def download(self,item):
        try:
            name=item.downloadFileName(); target=self.download_dir/name; i=1
            while target.exists(): target=self.download_dir/(Path(name).stem+" ("+str(i)+")"+Path(name).suffix); i+=1
            item.setDownloadDirectory(str(self.download_dir)); item.setDownloadFileName(target.name); item.accept()
            self.statusBar().showMessage("Pobieranie: "+target.name+" → "+str(self.download_dir),12000)
        except Exception as e: QMessageBox.warning(self,"Pobieranie",str(e))
    def downloads_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Pobrane pliki","Jeden wspólny folder dla ChatGPT, Claude i Gemini."))
        box=QGroupBox("WSPÓLNY FOLDER POBIERANIA"); v=QVBoxLayout(box)
        self.folder_label=QLabel(str(self.download_dir)); self.folder_label.setWordWrap(True); v.addWidget(self.folder_label)
        row=QHBoxLayout(); a=QPushButton("Wybierz folder"); a.clicked.connect(self.choose_folder); b=QPushButton("Otwórz folder"); b.setObjectName("secondary"); b.clicked.connect(lambda:os.startfile(str(self.download_dir))); row.addWidget(a); row.addWidget(b); row.addStretch(); v.addLayout(row)
        v.addWidget(QLabel("Wszystkie pobrania ze wszystkich trzech kart AI są kierowane do tej lokalizacji.")); l.addWidget(box); l.addStretch(); return w
    def choose_folder(self):
        p=QFileDialog.getExistingDirectory(self,"Wybierz wspólny folder",str(self.download_dir))
        if p:
            self.download_dir=Path(p); self.download_dir.mkdir(parents=True,exist_ok=True); self.cfg["download_dir"]=p; save_settings(self.cfg); self.folder_label.setText(p)
    def projects_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Moje projekty","Notatki zapisane lokalnie na tym komputerze."))
        box=QGroupBox("DODAJ PROJEKT"); f=QFormLayout(box); self.pr_name=QLineEdit(); self.pr_note=QTextEdit(); self.pr_note.setMaximumHeight(80)
        f.addRow("Nazwa",self.pr_name); f.addRow("Opis / notatka",self.pr_note); b=QPushButton("＋ Zapisz projekt"); b.clicked.connect(self.add_project); f.addRow(b); l.addWidget(box)
        self.pr_table=self.table(["Nazwa","Opis","Utworzono"]); l.addWidget(self.pr_table,1); self.refresh_projects(); return w
    def add_project(self):
        n=self.pr_name.text().strip()
        if not n: QMessageBox.warning(self,"Projekt","Wpisz nazwę projektu."); return
        with db() as c: c.execute("INSERT INTO projects(name,note,created) VALUES(?,?,?)",(n,self.pr_note.toPlainText(),datetime.now().isoformat(timespec="seconds")))
        self.pr_name.clear(); self.pr_note.clear(); self.refresh_projects()
    def refresh_projects(self):
        if not hasattr(self,"pr_table"): return
        with db() as c: rows=c.execute("SELECT name,note,created FROM projects ORDER BY id DESC").fetchall()
        self.fill_table(self.pr_table,rows)
    def licenses_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Licencje i CD KEY","Generator lokalnych kluczy przypisanych do linku programu."))
        box=QGroupBox("NOWA LICENCJA"); f=QFormLayout(box)
        self.li_product=QLineEdit(); self.li_url=QLineEdit(); self.li_url.setPlaceholderText("https://twoja-strona.pl/pobierz")
        self.li_duration=QComboBox(); self.li_duration.addItems(["7 dni","30 dni","90 dni","365 dni","Dożywotnia"])
        self.li_module=QComboBox(); self.li_module.addItems(["Pełny dostęp","AI","Raporty","Transport","Tylko pobieranie"])
        f.addRow("Produkt",self.li_product); f.addRow("Link",self.li_url); f.addRow("Ważność",self.li_duration); f.addRow("Moduł",self.li_module)
        b=QPushButton("＋ Generuj CD KEY"); b.clicked.connect(self.issue_license); f.addRow(b); l.addWidget(box)
        self.li_table=self.table(["Produkt","CD KEY","Ważność","Moduł","Ważna do","Status"]); l.addWidget(self.li_table,1)
        row=QHBoxLayout(); cp=QPushButton("Kopiuj klucz"); cp.clicked.connect(self.copy_key); rv=QPushButton("Unieważnij klucz"); rv.setObjectName("danger"); rv.clicked.connect(self.revoke_key); row.addWidget(cp); row.addWidget(rv); row.addStretch(); l.addLayout(row)
        note=QLabel("UWAGA: to lokalny rejestr administratora. Sam klucz nie blokuje linku. Zdalna kontrola dostępu wymaga backendu i weryfikacji po stronie chronionej aplikacji."); note.setObjectName("muted"); note.setWordWrap(True); l.addWidget(note)
        self.refresh_licenses(); return w
    def issue_license(self):
        url=self.li_url.text().strip(); u=urlparse(url)
        if u.scheme not in ("https","http") or not u.netloc: QMessageBox.warning(self,"Link","Wklej prawidłowy adres https://"); return
        duration=self.li_duration.currentText(); days={"7 dni":7,"30 dni":30,"90 dni":90,"365 dni":365}
        expires=(date.today()+timedelta(days=days[duration])).isoformat() if duration in days else None
        key=new_key()
        with db() as c: c.execute("INSERT INTO licenses(product,url,cd_key,duration,module,expires,created) VALUES(?,?,?,?,?,?,?)",(self.li_product.text().strip() or "Program",url,key,duration,self.li_module.currentText(),expires,datetime.now().isoformat()))
        QApplication.clipboard().setText(key); self.refresh_licenses(); QMessageBox.information(self,"CD KEY","Wygenerowano i skopiowano: "+key+"\nTo lokalny rejestr, nie aktywacja serwerowa.")
    def refresh_licenses(self):
        if not hasattr(self,"li_table"): return
        with db() as c: rows=c.execute("SELECT product,cd_key,duration,module,COALESCE(expires,'Bezterminowo'),status FROM licenses ORDER BY id DESC").fetchall()
        self.fill_table(self.li_table,rows)
    def copy_key(self):
        r=self.li_table.currentRow()
        if r>=0 and self.li_table.item(r,1): QApplication.clipboard().setText(self.li_table.item(r,1).text())
    def revoke_key(self):
        r=self.li_table.currentRow()
        if r<0:return
        key=self.li_table.item(r,1).text()
        with db() as c: c.execute("UPDATE licenses SET status='UNIEWAŻNIONA' WHERE cd_key=?",(key,))
        self.refresh_licenses()
    def subs_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Moje subskrypcje","Twoja prywatna lista. Sam dodajesz usługi, kwoty i daty."))
        box=QGroupBox("DODAJ SUBSKRYPCJĘ"); f=QFormLayout(box)
        self.s_name=QLineEdit(); self.s_price=QLineEdit(); self.s_currency=QComboBox(); self.s_currency.addItems(["PLN","EUR","USD","GBP"])
        self.s_cycle=QComboBox(); self.s_cycle.addItems(["Miesięcznie","Rocznie","Tygodniowo","Jednorazowo","Inny"])
        self.s_date=QLineEdit(); self.s_date.setPlaceholderText("RRRR-MM-DD"); self.s_status=QComboBox(); self.s_status.addItems(["Aktywna","Wstrzymana","Anulowana","Okres próbny"]); self.s_note=QLineEdit()
        for label,field in [("Usługa",self.s_name),("Kwota",self.s_price),("Waluta",self.s_currency),("Okres",self.s_cycle),("Następna płatność",self.s_date),("Status",self.s_status),("Notatka",self.s_note)]:f.addRow(label,field)
        b=QPushButton("＋ Dodaj do mojej listy"); b.clicked.connect(self.add_subscription); f.addRow(b); l.addWidget(box)
        self.s_table=self.table(["Usługa","Kwota","Waluta","Okres","Następna płatność","Status","Notatka"]); l.addWidget(self.s_table,1)
        d=QPushButton("Usuń zaznaczoną subskrypcję"); d.setObjectName("danger"); d.clicked.connect(self.delete_subscription); l.addWidget(d)
        self.refresh_subscriptions(); return w
    def add_subscription(self):
        name=self.s_name.text().strip()
        if not name: QMessageBox.warning(self,"Subskrypcja","Podaj nazwę usługi."); return
        with db() as c:c.execute("INSERT INTO subscriptions(name,price,currency,cycle,next_date,status,note) VALUES(?,?,?,?,?,?,?)",(name,self.s_price.text(),self.s_currency.currentText(),self.s_cycle.currentText(),self.s_date.text(),self.s_status.currentText(),self.s_note.text()))
        for x in (self.s_name,self.s_price,self.s_date,self.s_note):x.clear()
        self.refresh_subscriptions()
    def refresh_subscriptions(self):
        if not hasattr(self,"s_table"):return
        with db() as c:rows=c.execute("SELECT name,price,currency,cycle,next_date,status,note FROM subscriptions ORDER BY id DESC").fetchall()
        self.fill_table(self.s_table,rows)
    def delete_subscription(self):
        r=self.s_table.currentRow()
        if r<0:return
        name=self.s_table.item(r,0).text(); dt=self.s_table.item(r,4).text()
        with db() as c:c.execute("DELETE FROM subscriptions WHERE id=(SELECT id FROM subscriptions WHERE name=? AND COALESCE(next_date,'')=? ORDER BY id DESC LIMIT 1)",(name,dt))
        self.refresh_subscriptions()
    def fill_table(self,table,rows):
        table.setRowCount(len(rows))
        for r,row in enumerate(rows):
            for col,val in enumerate(row):table.setItem(r,col,QTableWidgetItem(str(val or "")))
    def connectors_page(self):
        w=QWidget(); l=QVBoxLayout(w); l.addWidget(self.heading("Connectory","Połącz GitHub i Supabase. Sekrety nie trafiają do repozytorium."))
        gh=QGroupBox("GITHUB"); gf=QFormLayout(gh); self.gh_token=QLineEdit(); self.gh_token.setEchoMode(QLineEdit.EchoMode.Password); self.gh_token.setPlaceholderText("Personal Access Token")
        gf.addRow("Token GitHub",self.gh_token); b=QPushButton("Sprawdź połączenie"); b.clicked.connect(self.check_github); gf.addRow(b); l.addWidget(gh)
        sb=QGroupBox("SUPABASE"); sf=QFormLayout(sb); self.sb_url=QLineEdit(self.cfg.get("supabase_url","")); self.sb_key=QLineEdit(); self.sb_key.setEchoMode(QLineEdit.EchoMode.Password); self.sb_key.setPlaceholderText("Anon / publishable key")
        sf.addRow("Project URL",self.sb_url); sf.addRow("Anon key",self.sb_key); b2=QPushButton("Zapisz i sprawdź Supabase"); b2.clicked.connect(self.check_supabase); sf.addRow(b2); l.addWidget(sb)
        note=QLabel("Nie używaj klucza service_role w aplikacji desktopowej. Token GitHub zapisujemy w magazynie poświadczeń Windows."); note.setObjectName("muted"); note.setWordWrap(True); l.addWidget(note); l.addStretch(); return w
    def check_github(self):
        token=self.gh_token.text().strip()
        if not token:QMessageBox.warning(self,"GitHub","Wklej token.");return
        try:
            r=requests.get("https://api.github.com/user",headers={"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json"},timeout=15);r.raise_for_status()
            import keyring
            user=r.json().get("login","konto")
            keyring.set_password("KonradCCTVGPRO","github_token",token);self.gh_token.clear()
            QMessageBox.information(self,"GitHub","Połączono konto "+user+". Token zapisano w magazynie systemowym.")
        except Exception as e:QMessageBox.warning(self,"GitHub","Nie udało się połączyć: "+str(e))
    def check_supabase(self):
        url=self.sb_url.text().strip().rstrip("/");key=self.sb_key.text().strip()
        if not url.startswith("https://") or not key:QMessageBox.warning(self,"Supabase","Wpisz Project URL i anon key.");return
        try:
            r=requests.get(url+"/rest/v1/",headers={"apikey":key,"Authorization":"Bearer "+key},timeout=15)
            if r.status_code<500:
                self.cfg["supabase_url"]=url;self.cfg["supabase_anon_key"]=key;save_settings(self.cfg)
                QMessageBox.information(self,"Supabase","Odpowiedź API: HTTP "+str(r.status_code)+". Konfigurację zapisano lokalnie.")
            else:QMessageBox.warning(self,"Supabase","HTTP "+str(r.status_code))
        except Exception as e:QMessageBox.warning(self,"Supabase",str(e))
    def settings_page(self):
        w=QWidget();l=QVBoxLayout(w);l.addWidget(self.heading("Ustawienia i Google Drive","Kopia bazy danych aplikacji na Twoim Google Drive."))
        box=QGroupBox("SYNCHRONIZACJA GOOGLE DRIVE");v=QVBoxLayout(box)
        v.addWidget(QLabel("Wskaż OAuth Client ID typu Desktop App (credentials.json) z Google Cloud. Logowanie otworzy bezpieczną przeglądarkę systemową."))
        self.google_path=QLabel(self.cfg.get("google_credentials","Nie wskazano pliku credentials.json"));self.google_path.setWordWrap(True);v.addWidget(self.google_path)
        row=QHBoxLayout();choose=QPushButton("Wybierz credentials.json");choose.clicked.connect(self.choose_google);sync=QPushButton("Zaloguj i synchronizuj kopię bazy");sync.clicked.connect(self.google_sync);row.addWidget(choose);row.addWidget(sync);row.addStretch();v.addLayout(row);l.addWidget(box)
        info=QLabel("Kopia obejmuje projekty, własne subskrypcje i rejestr CD KEY. Nie kopiuje historii rozmów ChatGPT, Claude i Gemini — te historie są zarządzane przez konta dostawców AI. To kopia zapasowa w Drive, nie wielostanowiskowa synchronizacja konfliktów.");info.setObjectName("muted");info.setWordWrap(True);l.addWidget(info);l.addStretch();return w
    def choose_google(self):
        p,_=QFileDialog.getOpenFileName(self,"Wybierz Google OAuth credentials.json",str(Path.home()),"JSON (*.json)")
        if p:self.cfg["google_credentials"]=p;save_settings(self.cfg);self.google_path.setText(p)
    def google_sync(self):
        p=self.cfg.get("google_credentials","")
        if not p or not Path(p).exists():QMessageBox.warning(self,"Google Drive","Najpierw wybierz plik OAuth credentials.json.");return
        self.worker=DriveWorker(p);self.worker.done.connect(self.google_done);self.worker.start();self.statusBar().showMessage("Łączenie z Google Drive...")
    def google_done(self,msg):self.statusBar().showMessage(msg,15000);QMessageBox.information(self,"Google Drive",msg)

def main():
    app=QApplication(sys.argv);app.setApplicationName(APP);win=Window();win.show();sys.exit(app.exec())
if __name__=="__main__":main()
