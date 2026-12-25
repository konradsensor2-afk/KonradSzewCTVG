# Sklep zastępczy do testów „CCTVG Programy”: tylko localhost, nic nie łączy się z prawdziwym sklepem.
import hashlib, json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
OUT = 'installer/spawacz/Output/'
FILES = {'1.0.0': OUT + 'stary.exe', '1.4.0': OUT + 'CCTVG-Spawacz-CAD-Setup.exe', '1.5.0': OUT + 'CCTVG-Spawacz-CAD-Setup.exe', '9.9.9': 'README-uszkodzony'}
DATES = {'1.0.0': '2026-12-17T06:58:30.405Z', '1.4.0': '2026-12-25T09:36:32.028Z', '1.5.0': '2026-12-26T09:00:00.000Z', '9.9.9': '2026-12-27T09:00:00.000Z'}
cur = {'v': '1.0.0'}
def data(v): return open(FILES[v], 'rb').read() if os.path.exists(FILES[v]) else b'<html>blad</html>' * 200
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body, kind='application/json'):
        self.send_response(code); self.send_header('Content-Type', kind); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    def js(self, o, code=200): self.send(code, json.dumps(o, ensure_ascii=False).encode())
    def do_GET(self):
        u = urlparse(self.path); q = parse_qs(u.query); v = cur['v']
        if u.path == '/ustaw': cur['v'] = q['wersja'][0]; return self.js({'ok': True})
        if u.path == '/api/download':
            if q.get('product') != ['cctvg-spawacz']: return self.js({'ready': False})
            return self.js({'ready': True, 'storage': 'r2', 'version': v, 'size_mb': round(len(data(v)) / 1048576, 2), 'uploaded_at': DATES[v], 'file': 'exe'})
        hub = 'installer/programy/Output/CCTVG-Programy-Setup.exe'
        if u.path == '/programy/wersja.json' and cur['v'] == '1.5.0':
            return self.js({'wersja': '9.0.0', 'plik': 'nowy.exe', 'sha256': hashlib.sha256(open(hub, 'rb').read()).hexdigest()})
        if u.path == '/programy/nowy.exe': return self.send(200, open(hub, 'rb').read(), 'application/octet-stream')
        if u.path == '/plik': return self.send(200, data(v), 'application/octet-stream')
        self.js({}, 404)
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        if b.get('key') != 'DOBRYKLUCZ-1234' or b.get('product') != 'cctvg-spawacz': return self.js({'ok': False, 'error': 'Brak aktywnej licencji na ten program lub klucz jest nieprawidłowy'}, 403)
        self.js({'ok': True, 'url': 'http://127.0.0.1:8765/plik', 'expires_in': 900})
ThreadingHTTPServer(('127.0.0.1', 8765), H).serve_forever()
