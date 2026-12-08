import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from pathlib import Path
import sqlite3, secrets, string, datetime, json, hashlib, webbrowser

APP = "Konrad SzewCTVG Manager"
BASE = Path.home() / "AppData" / "Roaming" / "KonradSzewCTVGManager"
BASE.mkdir(parents=True, exist_ok=True)
DB = BASE / "licenses.db"

def db():
    c=sqlite3.connect(DB)
    c.execute("""CREATE TABLE IF NOT EXISTS licenses(
      id INTEGER PRIMARY KEY, url TEXT NOT NULL, key TEXT UNIQUE NOT NULL,
      kind TEXT NOT NULL, expires TEXT, modules TEXT, created TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'AKTYWNA')""")
    c.commit()
    return c

def make_key():
    alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "-".join("".join(secrets.choice(alphabet) for _ in range(4)) for _ in range(4))

class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title(APP+" PRO"); self.geometry("1060x700"); self.minsize(900,600)
        self.configure(bg="#080d0b")
        style=ttk.Style(self); style.theme_use("clam")
        style.configure("Treeview",background="#101a15",foreground="#d8ffe6",fieldbackground="#101a15",rowheight=30)
        style.configure("Treeview.Heading",background="#123c27",foreground="#7cffaa")
        self.build(); self.refresh()

    def build(self):
        top=tk.Frame(self,bg="#080d0b"); top.pack(fill="x",padx=24,pady=(20,8))
        tk.Label(top,text="KONRAD",font=("Segoe UI",22,"bold"),fg="#68ff9a",bg="#080d0b").pack(side="left")
        tk.Label(top,text="  SZEWCTVG MANAGER  /  LICENSE CONTROL",font=("Segoe UI",11),fg="#c7e9d2",bg="#080d0b").pack(side="left",pady=8)
        tk.Label(self,text="CENTRUM ZARZĄDZANIA LICENCJAMI DO LINKÓW",font=("Segoe UI",16,"bold"),fg="#e5fff0",bg="#080d0b").pack(anchor="w",padx=26,pady=(16,12))
        panel=tk.Frame(self,bg="#101a15",highlightbackground="#1f9e58",highlightthickness=1); panel.pack(fill="x",padx=24,pady=8)
        self.url=tk.StringVar(); self.kind=tk.StringVar(value="30 dni"); self.modules=tk.StringVar(value="Wszystkie")
        self.field(panel,"LINK DO PROGRAMU",self.url,0)
        row=tk.Frame(panel,bg="#101a15"); row.pack(fill="x",padx=16,pady=8)
        tk.Label(row,text="RODZAJ LICENCJI",fg="#9bb9a5",bg="#101a15").pack(side="left")
        ttk.Combobox(row,textvariable=self.kind,values=["7 dni","30 dni","90 dni","365 dni","Dożywotnia","Modułowa"],state="readonly",width=18).pack(side="left",padx=12)
        tk.Label(row,text="MODUŁY",fg="#9bb9a5",bg="#101a15").pack(side="left",padx=(22,0))
        ttk.Entry(row,textvariable=self.modules,width=28).pack(side="left",padx=12)
        self.btn(panel,"GENERUJ CD KEY",self.issue).pack(side="left",padx=16,pady=(4,16))
        self.btn(panel,"ODŚWIEŻ",self.refresh).pack(side="left",pady=(4,16))
        tk.Label(self,text="WYSTAWIONE LICENCJE",font=("Segoe UI",12,"bold"),fg="#68ff9a",bg="#080d0b").pack(anchor="w",padx=26,pady=(14,6))
        cols=("url","key","kind","expires","modules","status")
        self.tree=ttk.Treeview(self,columns=cols,show="headings")
        for col,label,w in [("url","LINK",260),("key","CD KEY",190),("kind","TYP",100),("expires","WAŻNA DO",130),("modules","MODUŁY",150),("status","STATUS",100)]:
            self.tree.heading(col,text=label); self.tree.column(col,width=w,anchor="w")
        self.tree.pack(fill="both",expand=True,padx=24,pady=(0,8))
        bottom=tk.Frame(self,bg="#080d0b"); bottom.pack(fill="x",padx=24,pady=12)
        self.btn(bottom,"KOPIUJ CD KEY",self.copy_key).pack(side="left",padx=(0,8))
        self.btn(bottom,"OTWÓRZ LINK",self.open_link).pack(side="left",padx=8)
        self.btn(bottom,"UNIEWAŻNIJ LICENCJĘ",self.revoke).pack(side="left",padx=8)
        tk.Label(bottom,text="Dane lokalne • wersja demonstracyjna",fg="#658371",bg="#080d0b").pack(side="right")

    def field(self,parent,label,var,row):
        box=tk.Frame(parent,bg="#101a15"); box.pack(fill="x",padx=16,pady=(14,2))
        tk.Label(box,text=label,fg="#9bb9a5",bg="#101a15",font=("Segoe UI",9,"bold")).pack(anchor="w")
        ttk.Entry(box,textvariable=var).pack(fill="x",pady=5)
    def btn(self,parent,text,cmd):
        return tk.Button(parent,text=text,command=cmd,bg="#0b6b37",fg="white",activebackground="#20b85e",activeforeground="black",relief="flat",font=("Segoe UI",10,"bold"),padx=16,pady=10,cursor="hand2")
    def issue(self):
        url=self.url.get().strip()
        if not url.startswith(("https://","http://")):
            messagebox.showwarning("Brak linku","Wklej prawidłowy link zaczynający się od https://"); return
        kind=self.kind.get(); expires=None
        if kind!="Dożywotnia":
            days={"7 dni":7,"30 dni":30,"90 dni":90,"365 dni":365}.get(kind)
            if days is None and kind=="Modułowa": days=30
            expires=(datetime.date.today()+datetime.timedelta(days=days)).isoformat()
        key=make_key(); mods=self.modules.get().strip() or ("Wybrane moduły" if kind=="Modułowa" else "Wszystkie")
        try:
            with db() as c: c.execute("INSERT INTO licenses(url,key,kind,expires,modules,created) VALUES(?,?,?,?,?,?)",(url,key,kind,expires,mods,datetime.datetime.now().isoformat(timespec="seconds")))
        except sqlite3.IntegrityError: return self.issue()
        self.refresh()
        self.clipboard_clear(); self.clipboard_append(key)
        messagebox.showinfo("CD KEY wygenerowany",f"Link: {url}\n\nCD KEY:\n{key}\n\nKlucz skopiowano do schowka.")
    def refresh(self):
        for i in self.tree.get_children(): self.tree.delete(i)
        with db() as c:
            for row in c.execute("SELECT url,key,kind,COALESCE(expires,'Bezterminowo'),modules,status FROM licenses ORDER BY id DESC"):
                self.tree.insert("","end",values=row)
    def selected(self):
        s=self.tree.selection()
        return self.tree.item(s[0],"values") if s else None
    def copy_key(self):
        r=self.selected()
        if not r: return
        self.clipboard_clear(); self.clipboard_append(r[1]); messagebox.showinfo("Skopiowano","CD KEY skopiowany.")
    def open_link(self):
        r=self.selected()
        if r: webbrowser.open(r[0])
    def revoke(self):
        r=self.selected()
        if not r: return
        with db() as c: c.execute("UPDATE licenses SET status='UNIEWAŻNIONA' WHERE key=?",(r[1],))
        self.refresh()

if __name__=="__main__": App().mainloop()
