# Tworzy wersję DEMO programu Renger Ochrona Patrol z pełnej wersji (ochrona-patrol/index.html).
# Demo: tryb data-demo="1" – osobne dane, dane przykładowe wczytane od razu, wyłączone połączenia z Google i Renger Manager.
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'ochrona-patrol' / 'index.html').read_text(encoding='utf-8')
s = src.replace('<html lang="pl">', '<html lang="pl" data-demo="1">', 1)
s = s.replace('<title>Renger Ochrona Patrol</title>', '<title>Renger Ochrona Patrol – DEMO</title><meta name="robots" content="noindex">', 1)
assert 'data-demo="1"' in s and 'DEMO</title>' in s
(root / 'ochrona-patrol' / 'demo.html').write_text(s, encoding='utf-8')
(root / 'installer' / 'ochrona-patrol').mkdir(parents=True, exist_ok=True)
(root / 'installer' / 'ochrona-patrol' / 'demo.html').write_text(s, encoding='utf-8')
(root / 'installer' / 'ochrona-patrol' / 'program.html').write_text(src, encoding='utf-8')
print('OK: ochrona-patrol/demo.html')
