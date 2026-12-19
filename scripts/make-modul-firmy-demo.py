# Tworzy wersję DEMO Modułu dla Firmy (program Renger Ochrona Patrol) z pełnej wersji (modul-dla-firmy/index.html).
# Demo: tryb data-demo="1" – osobne dane, dane przykładowe wczytane od razu, bez licencji i bez połączeń z Google i Renger Manager.
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'modul-dla-firmy' / 'index.html').read_text(encoding='utf-8')
s = src.replace('<html lang="pl">', '<html lang="pl" data-demo="1">', 1)
s = s.replace('<title>Moduł dla Firmy – Renger Ochrona Patrol</title>', '<title>Moduł dla Firmy – DEMO</title><meta name="robots" content="noindex">', 1)
assert 'data-demo="1"' in s and 'DEMO</title>' in s
(root / 'modul-dla-firmy' / 'demo.html').write_text(s, encoding='utf-8')
(root / 'installer' / 'modul-dla-firmy').mkdir(parents=True, exist_ok=True)
(root / 'installer' / 'modul-dla-firmy' / 'demo.html').write_text(s, encoding='utf-8')
(root / 'installer' / 'modul-dla-firmy' / 'program.html').write_text(src, encoding='utf-8')
print('OK: modul-dla-firmy/demo.html')
