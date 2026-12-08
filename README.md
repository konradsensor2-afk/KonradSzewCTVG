# Konrad CCTVG PRO — Windows desktop application

This branch builds a Windows x64 desktop application with a full-screen dark/neon-green interface.

## Modules

- AI workspace with persistent tabs for ChatGPT, Claude and Gemini in one large Qt WebEngine window.
- One shared downloads folder for downloads initiated in any AI tab.
- Personal subscription list: service, price, currency, billing period, next payment date and status.
- Local project notes stored in SQLite.
- Local CD KEY manager with URL, duration, module and revocation status.
- Google Drive backup of the application's SQLite database using OAuth Desktop credentials.
- GitHub token connection check; token stored using Windows Credential Manager through keyring.
- Supabase Project URL and anon/publishable key connection check.

## Build and download

GitHub Actions runs on pushes to branch manager-exe-pro and can also be started manually.

1. Open the Actions tab.
2. Select workflow Build Konrad CCTVG PRO EXE.
3. Download artifact Konrad_CCTVG_PRO_Windows_x64.
4. Unzip it and run Konrad_CCTVG_PRO/Konrad_CCTVG_PRO.exe.

The application is packaged as a Windows x64 folder because Qt WebEngine needs its supporting files. Do not copy the EXE out of the bundle by itself.

## First use

- Choose a common downloads folder in Pobrane pliki.
- Sign in separately to ChatGPT, Claude and Gemini in their own tabs.
- For Google Drive backup, create an OAuth Client ID of type Desktop app in Google Cloud, download the JSON file and select it in Ustawienia.
- For GitHub, use a fine-grained personal access token with only the permissions you need.
- For Supabase, enter Project URL and the anon/publishable key. Never use a service_role key in a desktop client.

## Important limits

- AI provider websites can change their terms or block embedded browser sessions. Google sign-in may require the system browser. Chat histories remain with each provider and are not copied into Google Drive.
- License records are stored locally on the administrator PC. They do not yet protect arbitrary download links. Real access control requires a backend (for example a Supabase Edge Function) and a validation check inside the protected application.
- Supabase configuration currently checks API reachability; it does not provision tables or implement remote license validation.
- Google Drive uploads a backup of the local database. This is not a conflict-safe, real-time multi-device database sync.
- Do not commit credentials, access tokens, OAuth client secrets or service-role keys to this repository.
- Data is stored under the Windows APPDATA folder in KonradCCTVGPRO.

