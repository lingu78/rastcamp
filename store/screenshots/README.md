# Skärmdumpar

App Store-bilderna tas automatiskt i iOS-simulatorn med [Maestro](https://maestro.dev), på
svenska, norska och engelska, och får sedan en bildtext.

| Mål       | Storlek                      | Enhet i CI                                                |
| --------- | ---------------------------- | --------------------------------------------------------- |
| `ios`     | 1320×2868 (6,9")             | Simulator, största iPhone                                 |
| `ios-duo` | 2007×2853 (iPhone Duo, inre) | iPhone Duo-simulatorn, om maskinens Xcode har den (27.1+) |

iPhone Duo-bilder krävs från april 2027 för appar byggda med iOS 27.1 SDK och ger märket
"gjord för iPhone Duo" i App Store (enligt Apples skärmdumpsspecifikation; kontrollera i App Store
Connect vid inskick).

Bilder (6 per språk): `01-map-filter`, `02-nearby`, `03-detail`, `04-favorites`, `05-offline`, `06-search`.

## Generera om

1. GitHub → _Actions → Store screenshots → Run workflow_ (eller pusha en ändring i
   `store/screenshots/flows/`).
2. Resultatet hamnar på grenen `store-screenshots-ios` (`raw/<mål>/` = skärmdumpar,
   `final/<mål>/` = med bildtext, `debug/` = Maestros felsökning vid fel).
3. Granska bilderna och lägg in dem:
   ```bash
   git fetch origin store-screenshots-ios
   git archive origin/store-screenshots-ios final | tar -x -C store/screenshots
   ```

Ändra bildtexter: `CAPTIONS` i `scripts/frame-screenshots.ts`. Rama om lokalt efter att ha
hämtat `raw/` på samma sätt: `node scripts/frame-screenshots.ts`.

## Delar

- `flows/screenshots.yaml` – Maestro-flödet: byter språk via Mer-fliken, sparar två
  favoriter, filtrerar kartan och söker en ort; före varje bild kontrolleras att appens skärm syns.
- `scripts/screenshots.sh` – kör flödet per språk med rätt UI-texter, upp till tre försök
  (simulatorn kan dö efter Maestros ominstallation, DECISIONS §17).
- `scripts/frame-screenshots.ts` – grön ram + bildtext, 24-bitars PNG utan alfakanal.
- `.github/workflows/screenshots.yml` – bygger release-appen och kör allt ovan.
