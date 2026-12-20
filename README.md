# iv-formular

Interní formulář pro poradce Imperial Vision. Poradce vyplní údaje o klientovi a formulář je pošle do GHL (webhook workflow „Formulář poradce“). Kontakt se najde podle telefonu nebo e-mailu a souhrn se uloží jako poznámka.

Celý web je jeden soubor `index.html`, bez buildu a bez závislostí.

## Spuštění na GitHub Pages

1. Na svém GitHubu založ veřejný repozitář `iv-formular` a nahraj do něj `index.html` a `README.md`.
2. **Settings → Pages → Build and deployment**: Source *Deploy from a branch*, větev `main`, složka `/ (root)`.
3. Za minutu běží na `https://<tvuj-ucet>.github.io/iv-formular/`.
4. Po převodu pod organizaci (**Settings → General → Transfer ownership** → `IV-Solutions-s-r-o`) se adresa změní na
   `https://iv-solutions-s-r-o.github.io/iv-formular/`. Pages je pak potřeba v nastavení repozitáře zkontrolovat a případně znovu zapnout.

## Nastavení (v `index.html`, blok `IV_CONFIG`)

| Klíč | Co tam patří |
|---|---|
| `leadEndpoint` | Adresa webhooku z GHL. **Dokud je prázdná, formulář běží ve vývojovém režimu**: nic neodesílá a data vypíše do konzole (F12). |
| `accessCodeHash` | SHA-256 přístupového kódu (ne kód samotný). |
| `poradci` | Nepovinný seznam jmen pro našeptávač, např. `["Jan Novák", "Petra Malá"]`. |
| `source` | Hodnota pole `source`, výchozí `formular-poradce`. |

### Jak spočítat hash kódu

V libovolném prohlížeči otevři konzoli (F12 → Console) a vlož (místo `MUJKOD` skutečný kód):

```js
crypto.subtle.digest("SHA-256", new TextEncoder().encode("MUJKOD")).then(b => console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("")))
```

Výsledný 64znakový řetězec vlož do `accessCodeHash`.

**Pozor:** kontrola kódu v prohlížeči jen odradí náhodné návštěvníky, protože webhook je ve zdrojáku stránky vidět. Skutečná ochrana: formulář posílá i pole `pristupovy_kod` a workflow v GHL ho má hned na začátku kontrolovat (podmínka `pristupovy_kod` = kód, jinak konec). Při změně kódu se mění hash v `index.html` i podmínka v GHL.

## Odesílání

Stejně jako ostatní weby: `POST`, `application/x-www-form-urlencoded`, `mode: "no-cors"`. Kvůli `no-cors` prohlížeč nevidí odpověď GHL. Hlášení „Odesláno“ znamená, že požadavek odešel, ne že ho GHL zpracovalo. Při ladění kontroluj **Execution logs** ve workflow.

## Pole, která formulář posílá

Názvy jsou návrh. Až budou v GHL vytvořená vlastní pole, sjednoť názvy podle nich (stačí upravit funkci `payload()`).

| Pole | Obsah | Příklad |
|---|---|---|
| `poradce` | kdo formulář vyplnil | `Jan Novák` |
| `first_name`, `last_name`, `name` | klient | `Petr`, `Svoboda`, `Petr Svoboda` |
| `phone` | telefon s předvolbou | `+420777123456` |
| `email` | e-mail | `petr@email.cz` |
| `ucel_uveru` | účel | `Koupě nemovitosti` |
| `typ_nemovitosti` | typ | `Byt` |
| `cena_nemovitosti` | Kč, jen číslice | `5500000` |
| `vyse_uveru` | Kč, jen číslice | `4400000` |
| `vlastni_zdroje` | Kč, jen číslice | `1100000` |
| `splatnost_let` | roky | `30` |
| `termin` | kdy potřebuje peníze | `Do 3 měsíců` |
| `prijem` | čistý měsíční příjem domácnosti, Kč | `85000` |
| `typ_prijmu` | typ příjmu | `OSVČ` |
| `pocet_zadatelu` | 1–4 | `2` |
| `zavazky` | současné měsíční splátky, Kč | `6000` |
| `poznamka` | volná poznámka poradce | |
| `summary` | celý souhrn jako prostý text → poznámka u kontaktu | |
| `pristupovy_kod` | kód zadaný poradcem, ke kontrole ve workflow | |
| `source` | `formular-poradce` | |
| `page_url`, `submitted_at`, `utm_source` | technické údaje | |

Povinné ve formuláři: poradce, jméno, telefon **nebo** e-mail, účel, výše úvěru, příjem, přístupový kód.

## Telefon

Výchozí předvolba je +420. Mezery, pomlčky a závorky se odstraní, `00` na začátku se převede na `+`, číslo napsané už s `+…` zůstane, jak je. Odesílá se ve tvaru `+420777123456`.

## Vyhledávače

Stránka má `<meta name="robots" content="noindex, nofollow">`.

## Vzhled

Barvy, písmo Archivo, logo a favicon jsou převzaté z webu pro cizince (`myslinaduchod/cizinci/assets/`). Logo a favicon se načítají přímo odtud. Kdyby se ty soubory přesunuly, stačí je zkopírovat do složky `assets/` v tomto repozitáři a upravit cesty v hlavičce `index.html`.
