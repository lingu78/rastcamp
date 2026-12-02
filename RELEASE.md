# Release-guide – Rastcamp

> Bara iOS (App Store). Android är struket (Linus 2026-12-02, DECISIONS §19).

Allt som kräver **konton, inloggning, betalning eller identitet (🔑)** görs av Linus. Allt annat
(byggen, uppladdning, texter, svar på avslag) sköts av Claude Code via GitHub Actions.
Uppskattad tid för Linus totalt: 2–4 timmar, utspritt.

> Molnmiljön där appen byggs når inte expo.dev/appstoreconnect, därför körs
> EAS-kommandon i GitHub Actions (`.github/workflows/eas.yml`) med `EXPO_TOKEN` som secret.

---

## Steg 1 – GitHub (🔑, ca 10 min)

GitHub Pages behövs för integritetspolicyn och den öppna datan (ODbL). **Pages fungerar inte på
privata repon med GitHubs gratisplan.**

1. Välj ett av:
   - **Rekommenderat:** gör repot publikt – <https://github.com/lingu78/rastcamp/settings> →
     _Danger Zone_ → **Change visibility → Public**. (Inga hemligheter finns i repot; koden är
     ändå "alla rättigheter förbehållna" – se DECISIONS.md.)
   - eller uppgradera till GitHub Pro (<https://github.com/settings/billing>).
2. Slå ihop arbetsgrenen till `main` (pull request från `claude/vibrant-meitner-czwl6o`).
3. Kör datapipelinen en gång: _Actions → Data → Run workflow_ (branch `main`). Den skapar grenen `gh-pages`.
4. <https://github.com/lingu78/rastcamp/settings/pages> → _Build and deployment_ → **Deploy from a branch** → `gh-pages` / `/ (root)` → **Save**.
5. Kontaktadress: <https://github.com/lingu78/rastcamp/settings/variables/actions> → **New repository variable** → namn `CONTACT_EMAIL`, värde t.ex. `rastcamp@…`. Kör _Data_ igen så publiceras integritetspolicyn på <https://lingu78.github.io/rastcamp/privacy/>.

## Steg 2 – Expo (🔑, gratis, ca 5 min)

1. Skapa konto: <https://expo.dev/signup>.
2. Skapa token: <https://expo.dev/settings/access-tokens> → **Create token** (namn `github-actions`).
3. Lägg in den som GitHub-secret: <https://github.com/lingu78/rastcamp/settings/secrets/actions> → **New repository secret** → `EXPO_TOKEN`.
4. Säg till Claude Code → kör `eas init` i Actions (skapar projektet, lägger `projectId` i app.json).

## Steg 3 – Apple Developer Program (🔑, 99 USD/år)

Kontrollerat mot Apples och Expos dokumentation och eas-cli 24.12 (2026-10-10). Bakgrund: den
_första_ iOS-signeringen (certifikat + provisioning-profil) kan inte skapas i GitHub Actions –
eas-cli kräver en interaktiv körning en gång. Därefter sköts byggen och uppladdning i Actions.

1. Gå med som _Individual_: <https://developer.apple.com/programs/enroll/> (enklast i appen
   _Apple Developer_ på iPhone; Apple-ID med tvåfaktorsautentisering, juridiskt namn – det
   visas som säljare i App Store).
2. **App Store Connect** (<https://appstoreconnect.apple.com>), som Account Holder:
   1. _Business_ → _Agreements_: godkänn eventuella uppdaterade avtal (gratisappar behöver
      bara Apple Developer Program License Agreement – inget Paid Apps-avtal, ingen bank/skatt).
   2. _Business_ → _Agreements_ → _Compliance_ → **Digital Services Act** → _Complete
      Compliance Requirements_ → trader-status. Gratis, utan reklam/köp/företag: normalt
      **"This is not a trader account"** (ditt beslut; Apples hobbyexempel). Krävs för att få
      skicka in appar.
   3. _Users and Access_ → _Integrations_ → _App Store Connect API_ → **Request Access** →
      godkänn villkoren → _Submit_ (Apple granskar; behövs för API-nyckeln i steg 3.3).
3. **En gång på din dator** (Windows/Mac/Linux, ingen Mac krävs; Node.js 22.18+ från
   <https://nodejs.org> och git):
   ```bash
   git clone https://github.com/lingu78/rastcamp.git
   cd rastcamp
   npm ci
   npx eas-cli@latest login
   npx eas-cli@latest credentials:configure-build -p ios -e production
   ```
   1. `login`: ditt Expo-konto.
   2. `configure-build`: svara **Yes** på inloggning hos Apple → Apple-ID, lösenord,
      2FA-kod → **Yes** på att låta EAS skapa certifikat och profil. EAS registrerar
      bundle-ID:t `no.rastcamp.app` och sparar certifikat + profil (krypterat) hos Expo.
      Lösenordet skickas inte till Expo.
   3. Sedan, i samma terminal: `npx eas-cli@latest credentials -p ios` → _production_ →
      **App Store Connect: Manage your API Key** → **Set up your project to use an API Key
      for EAS Submit** → **Add a new key** → låt EAS skapa den → roll **ADMIN**.
   4. Om steg 3.3 felar för att API-åtkomsten (2.3) inte är godkänd än: vänta på Apples
      mejl och kör bara steg 3.3 igen.
4. **App Store Connect** → _Apps_ → **+** → _New App_: plattform **iOS**, namn `Rastcamp`,
   primärt språk **Swedish**, bundle-ID **no.rastcamp.app** (finns i listan efter steg 3),
   SKU `rastcamp`, _Full Access_ → _Create_. (Upptaget namn? Säg till.)
5. Skicka till Claude Code appens **Apple ID** – siffrorna under _App Information_ →
   _General Information_ (inte ditt inloggnings-Apple-ID). Det läggs i `eas.json`
   (`ascAppId`, inte hemligt); därefter bygger och laddar Actions upp till **TestFlight**.
6. Installera _TestFlight_ på iPhonen; du är intern testare som Account Holder (ingen
   granskning för interna testare).

Underhåll: certifikatet gäller ett år – när det går ut körs steg 3 igen. Medlemskap och nya
avtal måste förnyas/godkännas i tid, annars stoppas uppladdningar.

## Steg 4 – Testare (TestFlight)

Interna testare (upp till 100 personer i teamet) kräver ingen granskning. Externa testare (upp
till 10 000, via e-post eller en offentlig länk) kräver att Apple granskar det första bygget
(Beta App Review). Texter för TestFlight: `store/testing/testflight.md`.

## Steg 5 – Inskick (🔑 knapptryck)

- **App Store**: App Store Connect → appen → version 1.0 → välj bygget → **Add for Review → Submit**.

---

## Referens: vad Claude Code fyller i i butikerna

| Var                     | Underlag                                  |
| ----------------------- | ----------------------------------------- |
| Butikstexter            | `store/listing/{sv,nb,en}.md`             |
| Skärmdumpar             | `store/screenshots/final/ios/{sv,nb,en}/` |
| Integritet              | `store/apple-privacy.md`                  |
| Åldersgräns, kategorier | `store/age-rating.md`                     |
| App Review              | `store/apple-review-notes.md`             |
| TestFlight              | `store/testing/testflight.md`             |

## Byggkommandon (för referens)

```bash
npx eas-cli@latest build --platform ios --profile production   # .ipa
npx eas-cli@latest submit --platform ios --latest              # → TestFlight
npm run data:update                                             # före varje release
```
