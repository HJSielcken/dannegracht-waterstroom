# Dannegracht waterstroom

Browser-simulatie van de waterstroom in de **Dannegracht in Breukelen**, tussen de **Vecht** en het
**Amsterdam-Rijnkanaal (ARK)**.

- Schematische kaart met stromingspijlen en bewegende deeltjes
- Klik op een coördinaat op de kaart om daar live snelheid, richting en diepte te zien, en volg het punt desgewenst als meetpunt
- Meetpunten zijn genummerd; hetzelfde nummer staat op de kaart en bij de grafiek in het zijpaneel
- Waterstanden van de Vecht en het ARK instelbaar, of live op te halen
- Boten beïnvloeden de stroming: virtuele boten, en live AIS-schepen met geschatte massa en volume
- Schakelaar voor de historische schutsluis aan de Vecht-kant

## Starten

Vereist Node.js 26 (met [nvm](https://github.com/nvm-sh/nvm) volstaat `nvm use`) en
[pnpm](https://pnpm.io/installation) (`npm install -g pnpm`; de versie staat in `packageManager`).

```bash
pnpm install
pnpm run dev
```

Open daarna `http://localhost:5173` (in de dev-sandbox `http://192.168.1.10:9201`). De simulatie
rekent in de browser; de server levert alleen live waterstanden en AIS (zie
[Live AIS en waterstanden](#live-ais-en-waterstanden)).

De app is een [SvelteKit](https://svelte.dev/docs/kit)-app met `adapter-node`. Waterstanden en AIS
zijn _remote functions_, een experimentele functie van SvelteKit; daarom staat de versie van
`@sveltejs/kit` vast in `package.json`.

## Hoe het werkt

| Map                            | Inhoud                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| `src/routes`                   | De pagina: kaart en zijpaneel als Svelte-componenten                                |
| `src/routes/data.remote.ts`    | Remote functions: `getLevels` (waterstanden) en `getAis` (live AIS-stroom)          |
| `src/lib/simulation.svelte.ts` | Toestand van de pagina en de koppeling met de simulatie-worker                      |
| `src/lib/map`                  | Kaartonderdelen bovenop svelte-maplibre-gl (stromingsoverlay, tooltip)              |
| `src/lib/geo`                  | Geometrie: live uit OpenStreetMap (Overpass), met een ingebouwde schets als reserve |
| `src/lib/sim`                  | 2D-ondiepwatermodel in een Web Worker                                               |
| `src/lib/boats`                | AIS-berichten, schatting van waterverplaatsing en massa, virtuele boten             |
| `src/lib/levels`               | Streefpeilen als startwaarde                                                        |
| `src/lib/ui`                   | Kaartlaag met pijlen/deeltjes, schermvergrendeling                                  |
| `src/lib/server`               | Alleen op de server: waterstanden ophalen, de gedeelde aisstream.io-verbinding      |

**Model.** Het water wordt gemodelleerd met de diepte-gemiddelde ondiepwatervergelijkingen op een
rooster van 3 m. De Vecht en het ARK worden op afstand van de gracht op hun ingestelde peil gehouden;
het peilverschil drijft de stroming door de Dannegracht. Beide rivieren hebben daarnaast een eigen
stroming naar het noorden (instelbaar): standaard **Vecht 5 cm/s** (ca. 4 m³/s, het streefdebiet via
de Weerdsluis in Utrecht) en **ARK 2 cm/s** (ca. 13 m³/s, de gemiddelde inlaat bij Wijk bij Duurstede
en Vreeswijk). De stroming volgt de bochten van de rivier (potentiaalstroming) en komt binnen via
open randen aan de uiteinden. Boten zijn bewegende drukvelden ter grootte
van de romp. Die geven de bekende effecten: retourstroom langs de romp, waterspiegeldaling en opstuwing
voor de boeg.

**Boten.** AIS geeft positie, koers, snelheid, lengte, breedte en (soms) diepgang, maar geen massa.
Waterverplaatsing = L × B × T × blokcoëfficiënt (afhankelijk van scheepstype); massa = waterverplaatsing
× 1000 kg/m³.

## Beperkingen en aannames

Lees de uitkomsten als **indicatief**. De belangrijkste onzekerheden:

- **Geen metingen.** Er zijn geen stroomsnelheidsmetingen in de Dannegracht gebruikt om het model te
  kalibreren.
- **Diepte en breedte van de gracht** zijn geschat (10 m breed, 1,8 m diep); zie `src/geo/RESEARCH.md`.
- **De schutsluis** aan de Vecht-kant is een rijksmonument; of hij open of dicht staat is niet bekend.
  Bij een dichte sluis is er vrijwel geen doorstroming.
- **Peilen.** Zonder live gegevens staan Vecht en ARK beide op −0,40 m NAP (aanname). Live peilen
  vereisen de server (zie [Live AIS en waterstanden](#live-ais-en-waterstanden)). Het dichtstbijzijnde Vecht-meetpunt van HDSR ligt bij
  de Daalseweg in Oud-Zuilen, zo'n 9 km stroomopwaarts; het ARK-meetpunt van RWS ligt bij Maarssen.
- **Plezierboten** in de gracht hebben meestal geen AIS; gebruik daarvoor de virtuele boten.
- **AIS-boten in het gesimuleerde water** volgen AIS niet meer: zodra een boot het rekengebied in
  vaart, vaart hij met de koers en snelheid van dat moment door op de simulatieklok, zodat
  verspringende AIS-posities geen valse golven maken. Een bocht die de boot daarna maakt, ziet het
  model dus niet. Verlaat hij het water, dan staat hij weer op zijn AIS-positie en telt hij niet meer
  mee. Dat overnemen gebeurt alleen bij een AIS-positie van hooguit 30 s oud; posities
  worden gedateerd met de AIS-tijdstempel, niet met het moment van ontvangst. De boot staat op het
  midden van de romp, niet op de GPS-antenne (die bij vrachtschepen vaak achterop staat).
- **Rivierstroming** is een typische waarde, geen meting. Het werkelijke debiet wisselt met inlaat en
  spuien; de Vecht kan bij Muiden zelfs tijdelijk terugstromen.
- **Wrijving.** Het model remt de stroming op twee manieren af: bodemwrijving (Manning, n = 0,03) en
  turbulente menging tussen naburige stroomlijnen (wervelviscositeit, 0,05 m²/s). Die menging stond
  eerst op 0,3 m²/s; op de trapjesranden van het rooster werkte dat als extra wandwrijving en kostte
  het ongeveer een kwart van de stroming, veel meer dan de bodemwrijving.
- **Snelheid in de gracht** blijft bij een peilverschil lager dan wat de Manning-formule geeft: de
  smalle, schuin liggende gracht krijgt op het rooster trapjesranden die extra weerstand geven.
- **Boten die verschijnen of optrekken.** Een boot die in het model verschijnt, verdringt zijn
  waterverplaatsing binnen 15 s en een boot die direct op snelheid is, geeft een aanloopgolf. Beide
  lopen als een golf van enkele centimeters voor de boot uit en komen bij een schip in het ARK vóór
  het schip zelf bij de Dannegracht aan. Kijk daarom naar het moment dat het schip de monding passeert.
- **Rivieren op peil houden** dempt ook de waterspiegeldaling van een schip in het ARK. Bij een
  binnenvaartschip dat de monding passeert, is de stroming in de gracht daardoor ongeveer een derde
  lager dan zonder die demping.
- Niet gemodelleerd: wind, korte scheepsgolven, schroefwater.
- **Verborgen tab.** Zolang de simulatie loopt, houdt de app het scherm aan (Screen Wake Lock,
  alleen via https of localhost). Bij minimaliseren of een andere tab stopt de browser de
  simulatie; op Android meteen. Bij terugkomen gaat hij verder waar hij was.

## Live AIS en waterstanden

De pagina haalt waterstanden en AIS op via twee remote functions in `src/routes/data.remote.ts`, die
op de server draaien (`pnpm run dev`, `pnpm start` of Docker); zet de variabelen uit de tabel onder
[Docker](#docker) in `.env`.

- `getLevels` (een `query`) haalt de peilen op bij de meetpunten; de knop _Live peilen ophalen_
  roept hem aan.
- `getAis` (een `query.live`) houdt één verbinding met aisstream.io open voor alle bezoekers, voegt
  de berichten per schip samen en stuurt elke seconde de actuele lijst boten naar de browser, als
  Server-Sent Events. De API-sleutel blijft op de server. Zonder `AISSTREAM_API_KEY` staat live AIS
  uit.

Achter een Nginx-proxy (Nginx Proxy Manager) mag de AIS-stroom niet gebufferd worden; de app zet
daarvoor zelf de header `X-Accel-Buffering: no`.

Standaard gebruikt `getLevels` het RWS-meetpunt `maarssen.kanaal` voor het ARK en de HDSR-tijdreeks
van de Vecht bij de Daalseweg (Oud-Zuilen); met `RWS_ARK_LOCATION_CODE` en `HDSR_VECHT_TIMESERIES_UUID`
kies je andere meetpunten. Is een meetpunt niet bereikbaar, dan geeft `getLevels` voor die kant het
streefpeil terug (bron `ark-fallback` of `vecht-fallback`).

## Docker

Het image bevat één Node-proces (de SvelteKit-server) dat de pagina en de remote functions serveert.

Lokaal testen met Docker Compose: zet de variabelen hieronder in `.env` en bouw het image uit de
werkmap. `compose.yaml` is een aparte dev-omgeving (project `dannegracht-waterstroom-dev`, image
`dannegracht-waterstroom:dev`, poort 9133) en kan naast een productiecontainer draaien:

```bash
docker compose up --build   # http://localhost:9133
```

| Variabele                    | Betekenis                                                            |
| ---------------------------- | -------------------------------------------------------------------- |
| `AISSTREAM_API_KEY`          | API-sleutel van [aisstream.io](https://aisstream.io) voor AIS        |
| `RWS_ARK_LOCATION_CODE`      | ARK-meetpunt (waterinfo.rws.nl), standaard `maarssen.kanaal`         |
| `HDSR_VECHT_TIMESERIES_UUID` | Lizard-tijdreeks van de Vecht (hdsr.lizard.net), standaard Daalseweg |

Productie draait niet vanuit deze map maar vanuit een deploymap op de NAS, met een kopie van
`compose.prd.yaml` als `compose.yaml` en een eigen `.env`. Die bouwt het image uit een commit
(standaard `main`) uit de `.git` van deze repo, niet uit de werkmap: `docker compose up -d`, of
`REF=<branch|tag|sha> docker compose up -d` voor een andere commit. De Docker-opzet volgt de
scaffold in `~/workspaces/scaffold`.

Zonder Docker: `pnpm run build && pnpm start` (poort 3000, of `PORT=...`; zelfde variabelen).

## Ontwikkelen

```bash
pnpm run lint && pnpm run typecheck && pnpm test && pnpm run build
```

Zie [`CONTRIBUTING.md`](CONTRIBUTING.md) voor de branch- en commitconventies.
