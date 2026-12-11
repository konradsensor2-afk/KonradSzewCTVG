# DPay — etap przygotowania (11.12.2026)

Nie uruchamiać płatności ani automatycznego wydawania licencji na tym etapie.

- Konto: https://panel.dpay.pl/ — Punkty Płatności > Serwisy.
- W Supabase (projekt Kierowca Flota Apka) istnieją osobne tabele licencje.dpay_orders i licencje.dpay_events z RLS, bez dostępu anon/authenticated.
- Ceny wyłącznie z licencje.shop_offers (PLN w groszach); nie ufać cenie przesłanej przez klienta.
- W przyszłym serwerowym środowisku: DPAY_SERVICE i DPAY_HASH, oddzielne dla testów i produkcji. Nie zapisywać wartości w repozytorium lub przeglądarce.
- adapter.mjs przygotowuje sumy kontrolne, weryfikuje podpis i odpowiedź statusu, ale nie wykonuje żądań sieciowych.
- Test jednostkowy: node --test integrations/dpay/adapter.test.mjs
- GET /api/dpay-status zwraca jawnie status nieaktywny.

Kolejny etap po zatwierdzeniu konta: skonfigurować testowy punkt płatności, podłączyć serwerowy checkout (z autoryzowanym zamówieniem i snapshotem ceny), wdrożyć IPN i sprawdzenie statusu w API operatora, ustalić bezpieczne ponawianie i deduplikację, połączyć z istniejącą funkcją wydawania klucza dopiero po potwierdzeniu pełnej kwoty, przetestować wysyłkę i pobranie. Dodać obsługę zwrotów. Subskrypcje wymagają odrębnego przepływu i zgody klienta. Płatności produkcyjne pozostają zablokowane.

Dokumentacja: https://docs.dpay.pl/docs/pierwsze-kroki/konfiguracja/ ; https://docs.dpay.pl/docs/cykl-platnosci/rejestracja-transakcji/ ; https://docs.dpay.pl/docs/cykl-platnosci/obsluga-ipn/
