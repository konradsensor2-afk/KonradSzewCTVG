import json,os,subprocess,threading,time,urllib.request as r,winreg
from http.server import *
from urllib.parse import quote
T='upgrader-test/';L=os.environ['LOCALAPPDATA']+'\\';out=open('wynik.txt','w',encoding='utf8');zle=0
def ok(n,c,i=''):
    global zle
    if not c: zle+=1
    s=('OK   ' if c else 'BLAD ')+n+' '+str(i);print(s,flush=True);out.write(s+'\n');out.flush()
def zdj(n): subprocess.run(['powershell','-c',"Add-Type -A System.Windows.Forms,System.Drawing;$b=[Windows.Forms.SystemInformation]::VirtualScreen;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size);$i.Save('%s.png')"%n])
S={'v':'1.4.0','f':T+'test-1.4.0.exe','log':[]}
class H(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def j(s,o,k=200):
        b=o if isinstance(o,bytes) else json.dumps(o,ensure_ascii=False).encode();s.send_response(k);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def do_GET(s):
        d=open(S['f'],'rb').read()
        if s.path.startswith('/api/download'):return s.j({'ready':True,'version':S['v'],'size_mb':round(len(d)/1048576,2),'uploaded_at':'2026-12-25T10:00:00Z','file':'exe'})
        if s.path=='/plik':return s.j(d)
        s.j({},404)
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        if 'rpc' in s.path:S['log'].append(b['p']);return s.j({'ok':True})
        s.j({'ok':True,'url':'http://127.0.0.1:8799/plik'} if b['key']=='DOBRYKLUCZ-1234' else {'ok':False,'error':'zly'},200 if b['key']=='DOBRYKLUCZ-1234' else 403)
threading.Thread(target=ThreadingHTTPServer(('127.0.0.1',8799),H).serve_forever,daemon=True).start()
os.environ['CCTVG_CHMURA']=os.environ['CCTVG_SKLEP']='http://127.0.0.1:8799'
def api(d,n,b=None,raw=None):
    p,k=open(d+'port.txt').read().split();q=r.Request(f'http://127.0.0.1:{p}/api/{n}',raw if raw is not None else json.dumps(b or {}).encode(),{'X-Klucz':k});return json.loads(r.urlopen(q,timeout=120).read())
def czekaj(d,*st,t=90):
    e=time.time()+t
    while time.time()<e:
        c=api(d,'klient')
        if c['stan'] in st:return c
        time.sleep(.5)
    return c
def bezp(f):
    try:f()
    except Exception as e:ok(f.__name__,False,repr(e));zdj('blad-'+f.__name__)
K=L+'CCTVG\\Upgrader klienta dane\\';D=L+'CCTVG\\Upgrader dane\\'
def sklep():
    p=subprocess.run([T+'test-1.4.0.exe','/S'],timeout=120);ok('Spawacz 1.4.0 z Upgraderem zainstalowany',p.returncode==0,p.returncode);time.sleep(6)
    j=json.load(open(K+'programy\\cctvg-spawacz.json',encoding='utf-8-sig'));ok('Upgrader zna program',j['wersja']=='1.4.0',j)
    S['v']='1.4.1';S['f']=T+'inno-1.4.1.exe';api(K,'sprawdz');time.sleep(8);zdj('1-powiadomienie');c=czekaj(K,'jest');ok('widzi 1.4.1',c.get('wersja')=='1.4.1',c)
    api(K,'zainstaluj');c=czekaj(K,'klucz');ok('pyta o CD KEY',c['stan']=='klucz');zdj('2-klucz');api(K,'klucz',{'klucz':'dobryklucz-1234'});api(K,'zainstaluj');c=czekaj(K,'gotowe','blad');zdj('3-gotowe');ok('zaktualizowany do 1.4.1 (oryginalny instalator Inno)',c['stan']=='gotowe',c)
    j=json.load(open(K+'programy\\cctvg-spawacz.json',encoding='utf-8-sig'));ok('zapisana wersja 1.4.1',j['wersja']=='1.4.1');h=open(L+'Programs\\CCTVG Spawacz CAD\\index.html',encoding='utf8').read();ok('nowy program na dysku','1.4.1' in h)
def powtorki():
    z=0
    for i in range(5):
        S['v']='1.4.0';S['f']=T+'test-1.4.0.exe';subprocess.run([T+'test-1.4.0.exe','/S'],timeout=120);time.sleep(4)
        S['v']='1.4.1';S['f']=T+'inno-1.4.1.exe';api(K,'sprawdz');c=czekaj(K,'jest',t=20);api(K,'zainstaluj');c=czekaj(K,'gotowe','blad','klucz',t=60)
        if c['stan']!='gotowe':z+=1;print('proba',i,c)
        api(K,'klient-zamknij')
    ok('5 aktualizacji pod rzad',z==0,z)
def bez_upgradera():
    import shutil
    subprocess.run([L+'Programs\\CCTVG\\Upgrader klienta\\CCTVG Upgrader.exe','--odinstaluj','/S'],timeout=60);time.sleep(8);shutil.rmtree(K,ignore_errors=True)
    subprocess.run([T+'inno-oryg.exe','/VERYSILENT','/NORESTART'],timeout=120);S['v']='1.4.2';S['f']=T+'inno-1.4.1.exe'
    shutil.copy(T+'klient-test.exe',T+'CCTVG-Upgrader-Setup.exe');subprocess.Popen([T+'CCTVG-Upgrader-Setup.exe']);time.sleep(12);zdj('6-witaj');c=api(K,'klient');ok('Upgrader ze strony znalazl starszy program',c['stan'] in('witaj','jest') and json.load(open(K+'programy\\cctvg-spawacz.json',encoding='utf-8-sig'))['wersja']=='1.4.1',c)
    api(K,'sprawdz');c=czekaj(K,'jest');api(K,'zainstaluj');czekaj(K,'klucz');api(K,'klucz',{'klucz':'dobryklucz-1234'});api(K,'zainstaluj');c=czekaj(K,'gotowe','blad');ok('i zaktualizowal go',c['stan']=='gotowe',c);time.sleep(4)
def podglad():
    s=api(D,'sklep',{'teraz':True});ok('panel widzi komputer klienta',any(i['kod']=='cctvg-spawacz' and i['wersja']=='1.4.2' and i['stan'] in('zainstalowana','dziala') for i in s['instalacje']),(s['uwaga2'],s['instalacje']))
def prawdziwy():
    subprocess.Popen([T+'prod.exe']);time.sleep(12);zdj('7-prod');api(K,'sprawdz');c=czekaj(K,'aktualne','jest','info',t=30);ok('wersja ze strony laczy sie z prawdziwym sklepem',c['stan'] in('aktualne','jest'),c)
def panel():
    p=subprocess.run([T+'panel.exe','/S'],timeout=120);ok('Upgrader 0.3.0 zainstalowany',p.returncode==0);x=L+'Programs\\CCTVG\\Upgrader\\';subprocess.Popen([x+'CCTVG Upgrader.exe']);time.sleep(9);zdj('4-panel')
    pa=x+'paczki\\'
    def wyslij(f,w):
        api(D,'upload?nazwa='+quote(f),raw=open(pa+f,'rb').read());q=api(D,'wyslij',{'kod':'program-testowy','modul':False,'wersja':w,'zmiany':'Test','test':False});ok('wyslane '+w,'id' in q,q);c=czekaj(D,'jest');api(D,'zainstaluj');c=czekaj(D,'gotowe','blad');api(D,'klient-zamknij');return c
    fs=os.listdir(pa);c=wyslij(fs[0],'1.1.0');zdj('5-testowy');ok('Program Testowy 1.1.0',c['stan']=='gotowe',c)
    c=wyslij(fs[1],'1.2.0');ok('zepsuta 1.2.0 cofnieta',c['stan']=='blad' and c.get('cofniete'),c);c=wyslij(fs[2],'1.3.0');ok('instalator 1.3.0',c['stan']=='gotowe',c)
    s=api(D,'sklep');ok('zakladka Sklep widzi prawdziwy sklep',sum(1 for p in s['programy'] if p.get('sklep',{}).get('ready'))>=6,[(p['kod'],p.get('sklep',{}).get('version')) for p in s['programy']])
    api(D,'upload?nazwa=inno.exe',raw=open(T+'inno-oryg.exe','rb').read());q=api(D,'dolacz',{'kod':'cctvg-spawacz','nazwa':'Spawacz CAD','wersja':'1.4.1'});ok('panel sam doklada Upgradera',os.path.exists(q.get('cel','')),q)
def sprzatanie():
    x=L+'Programs\\CCTVG\\Upgrader klienta\\';subprocess.run([x+'CCTVG Upgrader.exe','--odinstaluj','/S'],timeout=60);time.sleep(8);ok('odinstalowanie Upgradera klienta',not os.path.exists(x+'CCTVG Upgrader.exe'),os.listdir(x) if os.path.exists(x) else '');ok('Spawacz zostaje',os.path.exists(L+'Programs\\CCTVG Spawacz CAD\\CCTVG Spawacz CAD.exe'))
for f in(sklep,bez_upgradera,sprzatanie,prawdziwy,sprzatanie):bezp(f)
for d,n in((K,'klient'),(D,'panel')):
    if os.path.exists(d+'log.txt'):open(n+'-log.txt','w',encoding='utf8').write(open(d+'log.txt',encoding='utf8').read())
out.write('Bledy: %d'%zle);out.close();os._exit(1 if zle else 0)
