# Konrad SzewCTVG Manager PRO

Windows desktop app for creating CD KEY records assigned to program URLs.
Build: GitHub Actions -> Build Windows EXE -> artifact Konrad_SzewCTVG_Manager_EXE.

## Important
This first build is a local license registry/prototype. It records URL, key, expiry, modules and revocation on the administrator PC. It does NOT yet enforce access on the linked website/application. For real protection, the target app must call a central license-validation API (e.g. Supabase Edge Function) before granting access. Never describe this prototype as tamper-proof or as server-enforced.
