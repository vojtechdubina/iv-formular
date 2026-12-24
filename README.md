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
| `revolvingPct` | Kolik % z limitu kreditky / kontokorentu se vždy počítá do DSTI (výchozí 5), i když je vyplněná jiná splátka. |
| `kartaSplatky` | Minimální splátka kreditní karty podle banky (% z limitu a nejméně Kč). Banka mimo seznam a kontokorent = `revolvingPct`. |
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

## Předvyplnění z GHL

Workflow **Formulář poradce – odkaz u leadu** (spouští se po odeslání dotazníku Úspora, 2 min čeká, než se přiřadí owner) zapíše do pole kontaktu **Formulář poradce – odkaz** adresu ve tvaru:

`https://…/iv-formular/#cid={{contact.id}}&por={{user.name}}&jm=…&tel=…&cil=…`

Údaje jsou za `#`, takže se neposílají na server. Formulář je po načtení z adresy smaže. Poradce se vyplní podle ownera kontaktu.

## Pole, která formulář posílá

| Pole | Obsah |
|---|---|
| `contact_id` | ID kontaktu z GHL (prázdné u ručně zadaného klienta) |
| `poradce` | owner kontaktu / kdo vyplnil |
| `first_name`, `last_name`, `name`, `phone` (+420…), `email` | klient |
| `vysledek` | výsledek hovoru |
| `dalsi_krok`, `dalsi_krok_iso` | termín dalšího kontaktu (text / ISO) |
| `ucel`, `castka`, `splatnost_let`, `termin` | co klient chce |
| `cena_nemovitosti`, `vlastni_zdroje` | jen u hypoték |
| `pocet_uveru`, `uvery` | počet a seznam stávajících úvěrů (text, řádek na úvěr) |
| `splatky` | splátky celé domácnosti měsíčně |
| `splatky_klient` | splátky klienta měsíčně |
| `zbyva_splatit`, `limity`, `urok_max` | součty / nejvyšší úrok |
| `prijem`, `typ_prijmu` | čistý příjem klienta |
| `prijem_dalsi`, `typ_prijmu_dalsi` | další příjmy domácnosti (u invalidního důchodu i se stupněm: „Invalidní důchod – 3. stupeň“, stejně u `typ_prijmu`) |
| `prijem_domacnost`, `pocet_osob` | příjem celé domácnosti, počet osob |
| `dsti_klient`, `dsti_domacnost` | DSTI v % |
| `bonita`, `poznamka` | |
| `summary` | celý souhrn → poznámka u kontaktu |
| `pristupovy_kod`, `source`, `submitted_at` | technické |

**DSTI:** klient = splátky úvěrů „Klient“ + „Společně“ / čistý příjem klienta. Domácnost = všechny splátky / příjem klienta + další příjmy domácnosti. U kreditky a kontokorentu se místo splátky vždy počítá `revolvingPct` % z limitu (výchozí 5 %, mění se v `IV_CONFIG`).

Povinné ve formuláři: poradce, jméno, telefon **nebo** e-mail, výsledek hovoru, přístupový kód.

## Telefon

Výchozí předvolba je +420. Mezery, pomlčky a závorky se odstraní, `00` na začátku se převede na `+`, číslo napsané už s `+…` zůstane, jak je. Odesílá se ve tvaru `+420777123456`.

## Vyhledávače

Stránka má `<meta name="robots" content="noindex, nofollow">`.

## Vzhled

Barvy, písmo Archivo, logo a favicon jsou převzaté z webu pro cizince (`myslinaduchod/cizinci/assets/`). Logo a favicon se načítají přímo odtud. Kdyby se ty soubory přesunuly, stačí je zkopírovat do složky `assets/` v tomto repozitáři a upravit cesty v hlavičce `index.html`.
