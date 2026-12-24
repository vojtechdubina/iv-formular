/* Poslech hovoru ve formuláři poradce: rozpoznávání řeči v prohlížeči (Edge / Chrome)
   a vyplňování polí z přepisu. Vyplněná pole se označí třídou .ai, ruční úpravu nikdy nepřepíše. */
(function (root) {
  "use strict";

  /* ---------- čísla z češtiny ---------- */
  var ONES = { nula: 0, jedna: 1, jeden: 1, jedno: 1, jednu: 1, dva: 2, dvě: 2, dvou: 2, tři: 3, čtyři: 4, pět: 5, šest: 6, sedm: 7, osm: 8, devět: 9,
    deset: 10, jedenáct: 11, dvanáct: 12, třináct: 13, čtrnáct: 14, patnáct: 15, šestnáct: 16, sedmnáct: 17, osmnáct: 18, devatenáct: 19,
    dvacet: 20, třicet: 30, čtyřicet: 40, padesát: 50, šedesát: 60, sedmdesát: 70, osmdesát: 80, devadesát: 90 };
  var HUND = { sto: 100, stě: 200, sta: 100, set: 100 };
  var INV = /^(jedna|dva|tři|čtyři|pěta|šesta|sedma|osma|devíta)(dvacet|třicet|čtyřicet|padesát|šedesát|sedmdesát|osmdesát|devadesát)$/;
  var INVV = { jedna: 1, dva: 2, tři: 3, čtyři: 4, pěta: 5, šesta: 6, sedma: 7, osma: 8, devíta: 9 };

  // časté přeslechy rozpoznávání řeči (jen pro vyplňování, přepis zůstává, jak byl)
  var FIX = [
    [/(^| )spát(k[ua]|kou)?( [oa])?(?= \d)/gi, "$1splátku"], [/(^| )(z pátku|spádku|splátků)(?= \d)/gi, "$1splátku"],   // „spát o 15 000“, „z pátku 15 000“
    [/(^| )ue? ?e?s+oxu(?= |$)/gi, "$1u essoxu"], [/(^| )e soxu(?= |$)/gi, "$1essoxu"],                                   // „UE soxu“
    [/baňk/gi, "bank"], [/(^| )(výpad|výpadek|případ)( tam)?(?= (mi |mu |jí )?chod)/gi, "$1výplata"],                     // „výpad tam chodit do Komerční baňky“
    [/(^| )(přijímá|příjemná|příjemné) (z|ze) /gi, "$1příjem má $3 "], [/(^| )pak ti hypot/gi, "$1platí hypot"],
    [/(^| )příjemn[áé](?= \d)/gi, "$1příjem má"], [/(^| )mban( se)?(?= |$)/gi, "$1mbance"], [/(^| )evolving/gi, "$1revolving"],   // „příjemná 50 000“, „mban se“
    [/(^| )za minut\S*(?= žádost)/gi, "$1zamítnuté"], [/(^| )do místnosti(?= |$)/gi, "$1v domácnosti"], [/(^| )(žádné|žádný|nemá|nemáš|nemám) deti(?= |$)/gi, "$1$2 děti"],
    [/(^| )(zamykací|zamykacích|zabití|zamítací)(?= |$)/gi, "$1zamítnutých"]
  ];
  // „invalidní důchod 1“, „invalidního důchodu 3. stupně“, „třetí stupeň invalidního důchodu“ → „invalidní důchod stupeňtři“ (ať se stupeň neplete mezi částky)
  var ST = "(1|2|3|jedna|dva|tři|prvního|první|druhého|druhý|druhé|třetího|třetí)\\.?", STN = function (w) { return /^(1|j|p)/i.test(w) ? 1 : /^(2|d)/i.test(w) ? 2 : 3; }, STW = ["", "stupeňjedna", "stupeňdva", "stupeňtři"];
  FIX.push(
    [new RegExp("(^| )" + ST + " (?:stupe?[nň]\\S*) (invalid\\S*(?: důchod\\S*)?)", "gi"), function (m, p, d, i) { return p + i + " " + STW[STN(d)]; }],
    [new RegExp("(^| )(invalid\\S*(?: důchod[a-zů]*)?),? (?:(?:má|je|to|ve?|a|ten|na) )?(?:stupe?[nň](?!jedna|dva|tři)\\S* " + ST + "(?=[ ,]|$)(?! \\d{3})|" + ST + " stupe?[nň][^\\s,.]*)", "gi"), function (m, p, i, a, b) { return p + i + " " + STW[STN(a || b)]; }],
    [new RegExp("(^| )(invalid\\S* důchod[a-zů]*) " + ST + "(?= \\d{1,2} \\d{3}(?!\\d)| (?!\\d|tisíc|mili|stě|sta |set |kč|korun|cel)|,|$)", "gi"), function (m, p, i, d) { return p + i + " " + STW[STN(d)]; }],
    [/(^| )(splátk\S* (?:\S+ )?)(\d{1,2}) ([1-9])00(\d{2})(?!\d)/gi, "$1$2$3 $4$5"]   // „14 20050“ = čtrnáct tisíc dvě stě padesát
  );
  function invSt(t) { var m = /stupeň(jedna|dva|tři)/.exec(t); return m ? { jedna: "1", dva: "2", tři: "3" }[m[1]] : ""; }
  function fix(text) { return FIX.reduce(function (t, r) { return t.replace(r[0], r[1]); }, String(text)); }

  function tokens(text) {
    var t = " " + String(text).toLowerCase() + " ";
    t = t.replace(/(^|[^\d ] |[^\d ])(\d{1,3}) 000 (?!000)(\d{3})(?! ?\d)/g, function (m, p, a, b) { return p + (Number(a) * 1000 + Number(b)); }); // „11 000 200“ = 11 200
    t = t.replace(/(^|[^\d])(\d{1,3}(?:[\u00a0 .]\d{3})+)(?!\d)/g, function (m, p, g) { return p + g.replace(/[\u00a0 .]/g, ""); }); // 300 000 / 300.000 → 300000
    t = t.replace(/(\d),(\d)/g, "$1.$2");                        // 7,5 → 7.5
    t = t.replace(/(\d)\s*%/g, "$1 procent");
    t = t.replace(/(\d)\s*(kč|,-)/g, "$1 kč");
    t = t.replace(/(\d)(tis|k)(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)/g, "$1 tisíc");
    return t.split(/[^0-9a-záčďéěíňóřšťúůýž.]+/).map(function (w) { return w.replace(/^\.+|\.+$/g, ""); }).filter(Boolean);
  }
  function numVal(w) {
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    if (w in ONES) return ONES[w];
    var m = INV.exec(w); if (m) return INVV[m[1]] + ONES[m[2]];
    return null;
  }
  // vrátí [{v, i, j, unit}] – i,j = rozsah tokenů
  function numbers(tk) {
    var out = [], i = 0;
    while (i < tk.length) {
      var w = tk[i], v0 = numVal(w);
      if (v0 === null && !(w in HUND) && !(w === "půl" && /^(milion|tisíc)/.test(tk[i + 1] || ""))) { i++; continue; }
      var total = 0, cur = 0, j = i, any = false, lastMil = false, last = null;
      while (j < tk.length) {
        var x = tk[j], v = numVal(x);
        if (v !== null) {
          if (last !== null && !(last > v && last !== 10 && v % 1 === 0 && last % Math.pow(10, String(Math.floor(v)).length) === 0)) break; // „čtyři dva dospělí“ jsou dvě čísla, „dvacet pět“ a „5000 800“ jedno
          cur += v; last = v; any = true; j++; continue;
        }
        last = null;
        if (x in HUND) { cur = (x === "stě" ? 200 : (cur || 1) * 100); if (x === "stě" && cur !== 200) cur = 200; any = true; j++; continue; }
        if (/^tisíc/.test(x) || x === "tisícovek") { total += (cur || 1) * 1000; cur = 0; any = true; j++; continue; }
        if (/^milion/.test(x) || x === "mega" || x === "mil") { total += (cur || 1) * 1e6; cur = 0; any = true; lastMil = true; j++; continue; }
        if (any && /^(cel[áéo]|celých|celou|čárka)$/.test(x) && numVal(tk[j + 1] || "") !== null) { var dec = numVal(tk[j + 1]); cur += dec / Math.pow(10, String(dec).length); j += 2; continue; } // „dvanáct celých devět“ = 12,9
        if (x === "půl") { cur += 0.5; any = true; j++; continue; }
        if (x === "a" && tk[j + 1] === "půl") { j++; continue; }
        break;
      }
      if (!any) { i++; continue; }
      if (lastMil && cur > 0 && cur < 1000) { total += cur * 1000; cur = 0; } // „milion dvě stě“ = 1 200 000
      var val = total + cur, nx = tk[j] || "", unit = "";
      if (/^(kč|korun|koruny|kaček|káčé)$/.test(nx)) unit = "kc";
      else if (/^procent/.test(nx)) unit = "pct";
      else if (/^(let|roky|rok|roku|roků|roce)$/.test(nx)) unit = "yr";
      else if (/^měsíc/.test(nx)) unit = "mo";
      else if (/^týd/.test(nx)) { unit = "mo"; val = Math.max(1, Math.round(val / 4.33)); }
      out.push({ v: val, i: i, j: j, unit: unit });
      i = j;
    }
    return out;
  }

  /* ---------- věřitelé ---------- */
  var BANKS = [
    ["Air Bank", /air ?ban[kc]|ér ?ban[kc]|airban[kc]|erban[kc]|jar v ban[kc]|jár v ban[kc]|ejr ?ban[kc]|air v ban[kc]/], ["Home Credit", /hom[eu]? ?(credit|kredit)|houm ?kredit/], ["Cofidis", /cofidis|kofidis/],
    ["ČSOB", /čsob|čé ?es ?o ?bé|čeesobé/], ["Česká spořitelna", /česk[áéé] spořiteln|spořitelna|spořitelně|spořitelny/], ["Komerční banka", /komerčn|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)kb(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|ká ?bé/],
    ["Moneta", /moneta|monetě|monety/], ["mBank", /m ?ban[kc]|em ?ban[kc]|emban[kc]/], ["Raiffeisenbank", /raiffeisen|rajfajzen|rajfázen|raifk|rajfk|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)rb(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|er ?bé/],
    ["UniCredit", /uni ?(credit|kredit)/], ["Fio", /(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)fio(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|fiu/], ["Trinity", /trinity|triniti/], ["Zonky", /zonky|zonki/], ["Essox", /essox|esox/],
    ["Provident", /provident/], ["Ferratum", /ferratum|feratum/], ["Hello bank", /hello ?bank|helou ?bank/], ["Creditas", /creditas|kreditas/],
    ["Twisto", /twisto|tvisto/], ["Klarna", /klarna/], ["Modrá pyramida", /modr[áé] pyramid/], ["Buřinka", /buřink/], ["Cetelem", /cetelem|ceteleme/],
    ["Stavební spořitelna", /stavební spořiteln|stavebk/], ["Oberbank", /oberbank/], ["Partners banka", /partners/], ["Max banka", /max ?bank/]
  ];
  function bankIn(s) { s = " " + s + " "; for (var k = 0; k < BANKS.length; k++) if (BANKS[k][1].test(s)) return BANKS[k][0]; return ""; }
  function loanType(s) {
    if (/revolv|rivolv|velry|goving|kreditk|kreditní kart|kr[yi]tk|kred[yi]tk|kreditn|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)kart[auy](?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)/.test(s)) return "Karta / revolving";
    if (/kontokorent|debet/.test(s)) return "Kontokorent";
    if (/hypoték|hypotéka|hypotéce|hypotéky/.test(s)) return "Hypotéka";
    if (/leasing|lízing/.test(s)) return "Leasing";
    return "";
  }

  /* ---------- rozbor jedné věty ----------
     ctx: { loan: id aktuálního úvěru, pend: {cat, t} kontext z předchozí otázky }
     vrací seznam akcí: {f: pole, v: hodnota} nebo {loan: "new"|id, bank, typ, f, v} */
  var KW = {
    byd: /nájem|nájm|bydlení|energi|inkas|záloh|fond oprav|elektřin|plyn/,
    ost: /výdaj|jídl|na život|útrat|benzín|doprav|ostatní|potraviny|utratí/,
    partner: /manžel|přítel|partner|druh(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|družk|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)žena(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)muž(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)/,
    inc: /(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)ber[eu](?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|beru|vydělá|příj|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)plat(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|platu|mzd|výplat|čistého|čistýho|na ruku|důchod je|dostává/,
    limit: /limit|rámec/,
    zust: /zůstat|zbýv|zbejv|bývá|zpívá|dluž|doplat|splatit|ještě|zbytek|celkem|jistin|půjčil|zůstává/,
    spl: /splát|splác|měsíčn|platí[mš]?|měsíc|za měsíc/,
    urok: /úrok|sazb|rpsn|procent/,
    vek: /je mi(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|mi je(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|věk|roků mi|ročník|klient\S* je |je (mu|jí|klient\S*) /,
    zam: /pracuj|zaměstn|v práci|ve firmě|podnik|živnost|na ičo|odpracov|ve své/,
    deti: /^(dět|dít|kluk|holk|syn|dcer)/,
    loan: /úvěr|půjčk|kreditk|kontokorent|hypoték|leasing|dluh|splátk/
  };
  var TIMES = { jednou: 1, dvakrát: 2, třikrát: 3, čtyřikrát: 4, pětkrát: 5, šestkrát: 6, víckrát: 5 };
  var INCT = [
    [/neurčit/, "Zaměstnanec – doba neurčitá"], [/dobu určitou|na určitou|smlouvu na rok/, "Zaměstnanec – doba určitá"],
    [/paušál/, "OSVČ – paušální daň"], [/jednatel|s\.? ?r\.? ?o|eseró/, "Jednatel s.r.o."], [/osvč|živnost|podnikám|na ičo|fakturuj/, "OSVČ"],
    [/invalid/, "Invalidní důchod"], [/starobní důchod|jsem v důchodu|důchodce|důchodkyně/, "Důchod"], [/mateřsk|rodičovsk/, "Mateřská / rodičovská"],
    [/(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)dpp(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)dpč(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|dohod[auy] o/, "DPP / DPČ"]
  ];
  // „bydlí s manželkou“ / „já a moje žena“ neznamená, že částka nebo práce patří partnerovi
  function dropWith(t) { return t.replace(/ bez (\S+ )?(manžel|přítel|partner|družk)\S*/g, " ").replace(/ (s|se) (\S+ou |\S+ým )?(manžel|přítel|partner|družk|ženou|mužem)\S*/g, " ").replace(/já a (moje |můj )?(manžel|přítel|partner|žena|muž)\S*/g, "já"); }
  // zápor těsně před nebo za slovem: „nemá hypotéku“, „hypotéku nemá“
  var NEG = "(?:nemá|nemám|nemáme|nemají|neměl|neměla|neměli|není|nejsem|nebyl|nebyla|nebylo|nebyly|žádn\\S*|bez|ani)";
  function negated(t, word) { return new RegExp(" " + NEG + " (?:\\S+ ){0,2}(?:" + word + ")|(?:" + word + ")\\S* (?:se splácením |době |dobu |doba |žádost\\S* |kart\\S* )?" + NEG + " ").test(t); }
  var ZUST2 = /zůstat|zbýv|zbejv|bývá|zpívá|dluž|doplat|splatit|zbytek|jistin|zůstává/;
  // z čeho je příjem (pro rozpis u kombinovaného příjmu)
  var SRC = [[/podnik|živnost|osvč|ičo|fakturuj/, "podnikání"], [/pronáj|pronajím/, "pronájem"], [/brigád|dohod[auy]|dpp|dpč/, "brigáda / dohoda"], [/invalid/, "invalidní důchod"], [/důchod/, "důchod"], [/mateřsk|rodičovsk/, "rodičovská"], [/zaměstn|v práci|mzd|výplat/, "zaměstnání"]];
  function srcIn(t) { for (var i = 0; i < SRC.length; i++) if (SRC[i][0].test(t)) return SRC[i][1] + (SRC[i][1] === "invalidní důchod" && invSt(t) ? " " + invSt(t) + ". stupně" : ""); return ""; }
  function incSrc(before, after) { var m = /^ (?:měsíčně |čistého )?(?:z|ze) (\S+)/.exec(after); return (m && srcIn(m[1])) || srcIn(before) || srcIn(after); }
  // Nájem / pronájem: "in" = klient z něj má příjem, "out" = klient ho platí, "?" = z řeči to nejde poznat, "" = o nájmu se nemluví
  var RENT = /(?:pro|pod)?náj(?:em|m)\S*|pronaj\S*/g;
  function rentKind(t) {
    t = " " + t.trim() + " ";
    var m, end = -1, word = ""; RENT.lastIndex = 0;
    while ((m = RENT.exec(t))) { end = m.index + m[0].length; word = m[0]; }
    if (end < 0 || /ostatní|jídl|splátk|úvěr|půjčk|hypot|energi|mzd|výplat|vydělá|zaměstn/.test(t.slice(end))) return "";
    if (/nájemní(k|c)/.test(t)) return "in";                                     // nájemník mu platí
    if (/ pronajím\S* (\S+ )?si | si (\S+ )?pronaj/.test(t)) return "out";       // pronajímá si byt
    var a = -1, b = -1, r;
    r = / z(e)? (\S+ )?(pro|pod)?nájm| pronajím| (vybírá|inkasuj|dostáv|bere|beru|příjem|příjm|výnos|vynáš|chodí|přijde)/g; while ((m = r.exec(t))) a = m.index;
    r = / (plat(í|ím|íme|íte|í se|it|il|ila)|dává|dávám|dáváme|stojí|náklad\S*|výdaj\S*|vydaj\S*|bydl\S*) | za (pro|pod)?nájem | (v|ve) (\S+ )?(pro|pod)?(nájmu|najat\S*) /g; while ((m = r.exec(t))) { b = m.index; r.lastIndex = m.index + 1; }
    if (/ z(e)? (\S+ )?(pro)?nájm/.test(t) && !/ (platí|platím) (\S+ )?$/.test(t)) return "in";
    if (a >= 0 || b >= 0) return a > b ? "in" : "out";
    return /pronaj|pronáj/.test(word) ? "?" : "out";                              // samotné „nájem 12 000“ je výdaj
  }
  // kam chodí výplata
  var PAY = /(?:výplat\S*|příjem|plat|mzda|peníze) (?:\S+ ){0,3}?chod\S*|chod\S* (?:\S+ ){0,2}?(?:výplat\S*|příjem|plat|mzda)(?= |$)|(?:výplat\S*|mzd[au]|plat) (?:\S+ ){0,3}?(?:jde|posíl\S*|přich\S*)(?= |$)|(?:(?:mi|mu|jí|vám|mně) )?chod(?:í|il|ila|ilo|it)(?= |$)/g;
  function isPay(t) { PAY.lastIndex = 0; return PAY.test(t); }
  var PAYBANK = { "Raiffeisenbank": "RB", "Česká spořitelna": "ČS", "Komerční banka": "KB", "ČSOB": "ČSOB", "mBank": "mBank", "UniCredit": "UniCredit", "Trinity": "Trinity", "Moneta": "Moneta", "Air Bank": "Air Bank", "Fio": "Fio" };
  // „má další půjčku“, „má jenom jeden úvěr“ = stávající úvěr bez uvedeného věřitele; ne „chtěl bych půjčku“
  function hasLoan(t) { var m = /(?:^| )(má|mám|máte|máme|mají|další|druhý|druhou|třetí|ještě|jeden|jednu) (?:\S+ ){0,4}?(?:úvěr|půjčk)(?:u|y|a)?(?= |$)/.exec(t); return !!m && !/chtěl|chce |chci |nov[ýoá]|potřebuj|nemá/.test(m[0]); }
  function parse(text, ctx, now) {
    text = fix(text);
    now = now || Date.now();
    var s = " " + String(text).toLowerCase() + " ", tk = tokens(text), nums = numbers(tk), acts = [];
    var partner = KW.partner.test(s.replace(/ bez (\S+ )?(manžel|přítel|partner|družk)\S*/g, " ")), other = KW.partner.test(dropWith(s));
    if (ctx.pend && now - ctx.pend.t > 20000) ctx.pend = null;


    // úvěr: věřitel / typ
    var noHypo = negated(s, "hypot");
    var wish = /chtěl(?!o)|(^| )chci |chce(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|chceme|potřebuj|nov(ou|ý|á|é) (hypot|úvěr|půjčk)|zajímá|sháním|uvažuj/.test(s);
    var hasHypo = !noHypo && /hypot\S* (už |taky |také |tam )?(má|mám|máme|mají) /.test(s);
    var wishHypo = /hypot/.test(s) && wish && !hasHypo;
    var bank = bankIn(s), typ = loanType(s);
    if (ctx.pay && now - ctx.pay > 20000) ctx.pay = 0;
    var pay = isPay(s);
    if (pay && bank) { PAY.lastIndex = 0; var after0 = s.slice(PAY.exec(s).index); if (bankIn(after0)) bank = bankIn(after0); else pay = false; } // věřitel zmíněný dřív není banka pro výplatu
    if (pay || (ctx.pay && bank && !typ && !nums.length && !hasLoan(s))) {
      ctx.pay = bank ? 0 : now;
      if (bank) acts.push({ f: "vyplata_banka", v: PAYBANK[bank] || "Jiná banka" });
      bank = "";
    }
    if (/český účet|v česku|v čechách|z česka|z české republiky|v české republice|z čr |v čr /.test(s) && /plat|příj|prac/.test(s)) acts.push({ f: "prijem_odkud", v: "Z ČR" });
    if (/u (jakého|jaké|kterého|které|čeho)|jaký (to je |je to )?(produkt|úvěr|typ)|co je to za|co to je za/.test(s) && !typ && !bank) ctx.ask = now;
    if (typ === "Hypotéka" && (noHypo || wishHypo)) typ = "";
    if (typ && typ !== "Hypotéka" && negated(s, "kreditk|kreditní|kart[auy]|kontokorent|leasing|revolv")) typ = "";
    var more = /ještě|další|druh(ý|ou|á) |třetí/.test(s);
    var gen = !bank && !typ && hasLoan(s);
    if (ctx.fresh && /^ (ne|nemám|nemá|žádn\S+|už ne|nic) /.test(s)) ctx.fresh = false;
    if (gen && (more || !ctx.loan)) ctx.fresh = true; // nový úvěr se založí, až k němu zazní údaj
    if ((hasHypo || (typ === "Hypotéka" && !ctx.ask && / (má|mám|máme|mají|platí|platím) hypot/.test(s))) && !bank && !nums.some(function (n) { return n.v >= 1000; })) { typ = ""; ctx.fresh = "Hypotéka"; }
    if (/nebankov/.test(s) && !bank && (gen || typ || ctx.loan)) acts.push({ loan: "cur", f: "veritel", v: "Nebankovní společnost" });
    // účel
    if (wishHypo) acts.push({ f: "ucel", v: /refin|převést|financ/.test(s) ? "Hypotéka – refinancování" : /rekonstr|výstavb|stavb|stavět/.test(s) ? "Hypotéka – výstavba / rekonstrukce" : /americk|neúčel/.test(s) ? "Neúčelová (americká) hypotéka" : "Hypotéka – koupě" });
    if (wishHypo && /nov(ou|á) hypot/.test(s) && /financ/.test(s)) acts.push({ note: "Klient chce novou hypotéku a zároveň refinancovat závazky. Účel jde vybrat jen jeden, zkontroluj ho." });
    else if (wishHypo) {}
    else if (/financ|sloučit|slouč|konsolid|převést úvěr|snížit splát|nižší splát/.test(s)) acts.push({ f: "ucel", v: "Refinancování / konsolidace" });
    else if (/nový úvěr|novou půjčk|nové peníze|půjčit si/.test(s)) acts.push({ f: "ucel", v: "Nový úvěr" });
    var oi = s.search(/půjčk|úvěr/), nw = null;
    if (bank && oi >= 0 && /vzal|další|druh[ýoá]|ještě|zapom/.test((ctx.prev && now - ctx.prev.t < 20000 ? ctx.prev.s : "") + s.slice(0, oi))) nw = nums.filter(function (n) { return n.v >= 5000 && !/splát|splác|limit/.test(tk.slice(Math.max(0, n.i - 4), n.i).join(" ")); })[0];
    ctx.prev = { s: s.slice(-60), t: now };
    if (bank) { acts.push({ loan: "bank", nw: nw ? Math.round(nw.v) : 0, bank: bank, typ: typ, more: more, own: / (má|mám|máme|mají|je) (to|ho|ji) (\S+ )?(u|v|ve|od) /.test(s) }); }
    else if (typ && !ctx.loan && !ctx.fresh) acts.push({ loan: "new", typ: typ });
    else if (typ) acts.push({ loan: "cur", typ: typ, more: more || ctx.fresh === true, ask: !!ctx.ask && now - ctx.ask < 20000 });
    if (typ) ctx.ask = 0;
    var known = ctx.loan || ctx.fresh || bank || typ;
    if (/hypoték|hypotéku|hypotéka/.test(s) && !wishHypo) acts.push({ f: "hypo_ss", v: noHypo ? "Ne" : "Ano" });

    // typ příjmu, zkušební doba, bonita, bydlení, zahraničí
    // invalidní důchod: čí je (klient / jiný člen domácnosti) a jaký má stupeň
    var invK = false, invD = false, im, ir = /invalid\S*(?: důchod\S*)?(?: stupeň\S+)?/g;
    while ((im = ir.exec(s))) {
      var ib = dropWith(s.slice(0, im.index)), ip = ib.search(new RegExp("(?:" + KW.partner.source + ")(?!.*(?:" + KW.partner.source + "))")), dal = ip >= 0 && !/ (já|mám|jsem|klient\S*|on sám) /.test(ib.slice(ip)), ist = invSt(im[0]);
      if (/(nemá|není|nemám|nejsem|bez) (\S+ ){0,2}$/.test(ib)) continue;
      if (dal) invD = true; else invK = true;
      ctx.inv = { f: dal ? "typ_prijmu_dalsi_stupen" : "typ_prijmu_stupen", t: now };
      if (dal) acts.push({ f: "typ_prijmu_dalsi", v: "Invalidní důchod" });
      if (ist) acts.push({ f: ctx.inv.f, v: ist });
      else acts.push({ askEl: ctx.inv.f, note: "Invalidní důchod " + (dal ? "(další člen domácnosti)" : "klienta") + ": zeptej se na stupeň (1, 2 nebo 3)." });
    }
    var sm = !invK && !invD && ctx.inv && now - ctx.inv.t < 60000 && new RegExp(" (?:" + ST + " stup|stupe?[nň]\\S* " + ST + "(?= ))").exec(s);
    if (sm) acts.push({ f: ctx.inv.f, v: String(STN(sm[1] || sm[2])) });
    if (invK && other) acts.push({ f: "typ_prijmu", v: "Invalidní důchod" });
    if (!other || / jsem | mám /.test(s)) {
      var zamS = /zaměstn[aá]n|hlavní pracovní|pracovní poměr/.test(s), osvcS = /podnik|živnost|osvč|na ičo|fakturuj/.test(s);
      if (zamS && osvcS) acts.push({ f: "typ_prijmu", v: "Kombinace" });
      else for (var k = 0; k < INCT.length; k++) if (INCT[k][0].test(s) && !(/Invalid/.test(INCT[k][1]) && !invK)) { acts.push({ f: "typ_prijmu", v: INCT[k][1] }); break; }
      if (zamS && !osvcS && !/určit|dpp|dpč|dohod/.test(s)) acts.push({ f: "typ_prijmu", v: "Zaměstnanec – doba neurčitá", weak: true });
    }
    if (negated(s, "(?:ve? )?(?:zkuše[bv]|výpov)") || / (zkuše[bv]\S*|výpov\S*) (dob\S* )?ne /.test(s)) acts.push({ f: "zkusebni", v: "Ne" });
    else if (/zkušební|zkušeb(k|c)/.test(s) && !/skončil|po zkuš/.test(s)) acts.push({ f: "zkusebni", v: "Zkušební doba" });
    else if (/výpověd/.test(s)) acts.push({ f: "zkusebni", v: "Výpovědní doba" });
    if (/odklad|splátkov[éý] prázdnin/.test(s)) acts.push({ f: "bonita", v: "Odklad splátek" });
    else if (/zpožd|nestíhal|nestíhám|upomín|meškal/.test(s) && !/nikdy|žádn/.test(s)) acts.push({ f: "bonita", v: "Občas zpoždění" });
    else if (/všechno včas|vše včas|splácím včas|splácí včas|nikdy jsem nemeškal|bez problém|nikdy nezpožd/.test(s) || negated(s, "problém")) acts.push({ f: "bonita", v: "Ne, vše včas" });
    if (!/(výdaj|vydaj|vydá|náklad|plat|dá|stojí|utrat)\S* (\S+ ){0,3}na bydlení|za bydlení/.test(s) && /na bydlení|rekonstruk|koupeln|kuchyň|střech|na byt(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|na dům|zateplen|okna/.test(s)) acts.push({ f: "bydleni", v: "Ano" });
    if (/v německu|v rakousku|v zahraničí|v anglii|v nizozemsku|ve švýcarsku|do německa|do rakouska/.test(s) && /prac|výplat|ber|vydělá/.test(s)) acts.push({ f: "prijem_odkud", v: "Ze zahraničí" });
    if (/jsem ze slovenska|jsem slovák|slovenk[ay](?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|slovenské občan/.test(s)) acts.push({ f: "pobyt", v: "Občan SR" });

    if (/občan(ka)? (české|čr|česka)|česk(ý|á) občan|české občan|(je|jsem|jste) (to )?(čech|češka) /.test(s) && !/není občan|nemá české/.test(s)) acts.push({ f: "pobyt", v: "Občan ČR" });
    if (/nespěch|zatím (jen |jenom )?zjišť/.test(s)) acts.push({ f: "termin", v: "Později / zatím zjišťuje" });
    else if (/co nejdř|co nejrychl|ihned|spěchá|urgentn/.test(s)) acts.push({ f: "termin", v: "Co nejdřív" });
    else if (/do měsíce/.test(s)) acts.push({ f: "termin", v: "Do měsíce" });
    else if (/do (tří|3) měsíců/.test(s)) acts.push({ f: "termin", v: "Do 3 měsíců" });

    // zamítnutí
    if (/zamít|zamitl/.test(s)) {
      var z = null; for (var w in TIMES) if (s.indexOf(" " + w) >= 0) z = TIMES[w];
      var zn = nums.filter(function (n) { return !n.unit && n.v < 20; })[0];
      if (z === null && zn) z = zn.v;
      if (/nezamít/.test(s) || negated(s, "zamít")) z = 0;
      if (z !== null) acts.push({ f: "zamitnuto", v: String(z) });
    }
    else if (/ (0|nula|žádn\S*) (\S+ )?žádost| (nemá|neměl)\S* (\S+ ){0,4}žádost|žádost\S* (nemá|neměl|žádn)/.test(s)) acts.push({ f: "zamitnuto", v: "0" });
    if (/bez dětí| (nemá|nemáš|nemám|nemáme|nemají|žádn\S*) (\S+ )?dět|dět\S* (nemá|nemám|nemáme|nemají) /.test(s)) acts.push({ f: "deti", v: "0" });
    if (/bydlím sám|bydlí sám|bydlím sama|bydlí sama|jsem sám|jsem sama|je sám |je sama |domácnosti (je )?sám/.test(s)) ctx.sam = true;
    if (partner && /bydl|žij|s manžel|s přítel|s partner|domácnost/.test(s)) ctx.partner = true;

    // odpověď na „platíte pronájem, nebo z něj máte příjem?“
    function answerRent(b) { return / (platí|platím|platíme|dává|dávám|dáváme) /.test(b) ? "out" : / (dostáv\S*|bere|beru|příjem|vydělá\S*|chodí) /.test(b) ? "in" : KW.inc.test(b) || KW.spl.test(b) || KW.ost.test(b) || bank || typ ? "" : ctx.pend.kind; }

    // čísla
    var used = false;
    if (/ (za|na) bydlení (\S+ )?(neplatí|nemá|nic|žádn|nula|0 )| neplatí (\S+ ){0,2}bydlení/.test(s)) { acts.push({ f: "vydaje_bydleni", v: "0" }); used = true; }
    nums.forEach(function (n, idx) {
      var from = Math.max(idx ? nums[idx - 1].j : 0, n.i - 7), before = " " + tk.slice(from, n.i).join(" ") + " ", after = " " + tk.slice(n.j, n.j + 3).join(" ") + " ";
      before = dropWith(before);
      // nájem / pronájem: platí ho, nebo z něj má příjem?
      var aft = /^ (?:korun |měsíčně )*(?:(?:za|na|z|ze) )?(?:\S+ )?(?:(?:pro|pod)?náj(?:em|m)\S*|pronaj\S*)/.exec(after);
      var rent = rentKind(before) || (aft ? rentKind(before + aft[0]) : "") || (ctx.pend && ctx.pend.cat === "rent" ? answerRent(before) : "");
      var near = before + after;
      // děti
      if (KW.deti.test(tk[n.j] || "") && n.v < 10) { acts.push({ f: "deti", v: String(n.v) }); used = true; return; }
      if (/zamít/.test(near)) return;
      if (/^ (žádost\S* )?za posledn\S* (\S+ )?(měsíc|3|tři)/.test(after) && n.v < 20 && !n.unit && !KW.spl.test(before)) { // „má dvě za poslední tři měsíce“
        acts.push(n.v % 1 ? { note: "Zamítnuté žádosti za 3 měsíce: zachytilo se „" + String(n.v).replace(".", ",") + "“, zkontroluj počet." } : { f: "zamitnuto", v: String(n.v) }); used = true; return;
      }
      // lidé v domácnosti: „v domácnosti čtyři“, „jsme dva“, „dva dospělí“
      if (!n.unit && n.v >= 1 && n.v <= 10) {
        if (/^ dospěl/.test(after)) { ctx.dosp = n.v; used = true; return; }
        if (/domácnost\S* (\S+ )?$|(jsme|jsou|nás je|je nás) (\S+ )?$/.test(before) || /^ (lid|osob|osoby|člen)/.test(after)) { ctx.osob = n.v; used = true; return; }
      }
      // „splátku 15 měsíčně“, „beru 40 čistého“ = tisíce
      if (!n.unit && n.v >= 1 && n.v < 300 && ((/splátk\S* (\S+ ){0,2}$/.test(before) && /^ (měsíčně.*)?$/.test(after)) || (n.v >= 10 && KW.inc.test(before.split(" ").slice(-5).join(" ") + " ") && /^ (čist|měsíčně)/.test(after)))) n.v *= 1000;
      // procenta
      if (n.unit === "pct" || (KW.urok.test(before) && n.v < 100 && n.v > 0 && n.unit !== "kc")) {
        if (n.v > 0 && n.v < (/sazb|úrok|rpsn/.test(before) ? 100 : 40) && !/chce|nabíd|dostane|nová/.test(before)) { acts.push({ loan: "cur", f: "urok", v: String(n.v).replace(".", ",") }); used = true; }
        return;
      }
      // roky / měsíce
      if ((n.unit === "yr" || n.unit === "mo") && /(^| )(na|až|nebo) $/.test(before) && (wish || /chtěl|chce|dát|rozložit/.test(s)) && n.v <= (n.unit === "yr" ? 30 : 360)) {
        var pn = nums[idx - 1], doba = n.v; // „ideálně na 10, klidně i na 20 let“ = 10
        if (pn && !pn.unit && pn.v >= 1 && pn.v < n.v && /(^| )na $/.test(tk.slice(0, pn.i).join(" ") + " ") && /nebo|až|klidně/.test(before)) doba = pn.v;
        var roky = String(n.unit === "yr" ? doba : Math.round(doba / 12 * 10) / 10).replace(".", ",");
        acts.push({ f: "splatnost_let", v: roky }); acts.push({ force: true, f: "kalk_roky", v: roky }); used = true; return;
      }
      if (n.unit === "yr" || n.unit === "mo" || (KW.vek.test(near) && n.v >= 18 && n.v <= 90 && !n.unit)) {
        var mes = n.unit === "mo" ? n.v : Math.round(n.v * 12);
        if (KW.vek.test(near) || (n.unit === "yr" && /(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)mi(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)|(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)je(?:[^0-9a-záčďéěíňóřšťúůýž]|^|$)/.test(after) && n.v >= 18 && n.v <= 90 && !KW.zam.test(near))) { if (n.v >= 18 && n.v <= 90) { acts.push({ f: "vek", v: String(Math.round(n.v)) }); used = true; } return; }
        if (KW.zam.test(near)) { acts.push({ f: "zam_mesicu", v: String(Math.round(mes)) }); used = true; return; }
        if ((/splác|splácí|splácím|už|mám ho|běží|platím|bral|vzal/.test(near) || (/(máji|má ji|mám ji|má ho|má to|mám to)( \S+)? $/.test(before) && known))) { acts.push({ loan: "cur", f: "mesicu", v: String(Math.round(mes)) }); used = true; return; }
        if (ctx.pend && ctx.pend.cat === "mesicu") { acts.push({ loan: "cur", f: "mesicu", v: String(Math.round(mes)) }); used = true; }
        else if (ctx.pend && ctx.pend.cat === "zam") { acts.push({ f: "zam_mesicu", v: String(Math.round(mes)) }); used = true; }
        else if (ctx.pend && ctx.pend.cat === "vek" && n.unit === "yr") { acts.push({ f: "vek", v: String(Math.round(n.v)) }); used = true; }
        return;
      }
      if (!n.unit && n.v % 1 && n.v < 40 && known && !KW.inc.test(before)) { acts.push({ loan: "cur", f: "urok", v: String(n.v).replace(".", ",") }); used = true; return; } // samotné „6,9“ u úvěru je sazba
      if (n.v >= 20 && n.v < 300 && !n.unit && /splátk\S* (\S+ )?$/.test(before)) { acts.push({ note: "Splátka " + n.v + ": částka nedává smysl, nezapsáno. Doplň ji ručně." }); return; }
      if (n.v < 300 && n.unit !== "kc") { // malé číslo bez jednotky – věk nebo odpověď na otázku
        if (ctx.pend && ctx.pend.cat === "vek" && n.v >= 18 && n.v <= 90) { acts.push({ f: "vek", v: String(n.v) }); used = true; }
        else if (ctx.pend && ctx.pend.cat === "urok" && n.v < 40) { acts.push({ loan: "cur", f: "urok", v: String(n.v).replace(".", ",") }); used = true; }
        else if (ctx.pend && ctx.pend.cat === "deti" && n.v < 10) { acts.push({ f: "deti", v: String(n.v) }); used = true; }
        else if (ctx.pend && ctx.pend.cat === "zamitnuto" && n.v < 20) { acts.push({ f: "zamitnuto", v: String(n.v) }); used = true; }
        return;
      }
      // peníze
      var v = Math.round(n.v), cat = "";
      if (/^ (měsíčně |čistého )?((z|ze) (podnik|živnost|pronájm|brigád|vedlejš|přivýděl)|podnikání )/.test(after) && !KW.partner.test(before)) { acts.push({ f: "prijem", v: String(v), add: true, src: incSrc(before, after) }); used = true; return; }
      var duch = /důchod\S* (stupeň\S+ )?((asi|na|za|je|má|bere|berou|pobírá|dostává|ve|výši|kolem|okolo|něco|přes|mu|jí|mi|chodí|to|dělá|měsíčně|takových|nějakých|zhruba|cca) )*$/.test(before), duchA = /^ (měsíčně |čistého )?(z|ze|s) (\S+ )?(invalid|starob|důchod|vdov|sirot)/.test(after);
      if ((duch || duchA) && !rent) { // „má invalidní důchod 12 000“, „má 20 000 z invalidního důchodu“
        var dp = KW.partner.test(before) || (duch && invD && !invK);
        if (dp) acts.push({ f: "prijem_dalsi", v: String(v) });
        else acts.push({ f: "prijem", v: String(v), add: true, src: duch ? srcIn(before.slice(before.lastIndexOf(" ", before.search(/důchod\S*(?!.*důchod)/) - 2))) : srcIn(" " + tk.slice(n.j, n.j + 5).join(" ") + " ") });
        used = true; return;
      }
      if (rent) {
        if (rent === "in" && KW.partner.test(before)) acts.push({ f: "prijem_dalsi", v: String(v) });
        else if (rent === "in") acts.push({ f: "prijem", v: String(v), add: true, src: "pronájem" });
        else { acts.push({ f: "vydaje_bydleni", v: String(v) }); if (rent === "?") acts.push({ note: "Pronájem " + String(v).replace(/\B(?=(\d{3})+$)/g, " ") + " Kč: nebylo jasné, jestli ho klient platí, nebo z něj má příjem. Zapsáno jako výdaj, zkontroluj." }); }
        used = true; return;
      }
      if (/^ (měsíčně |čistého )?(z |ze )?(zaměstnán|zaměstnan|zaměstnáv|zaměstnav)/.test(after) && !KW.inc.test(before) && !KW.spl.test(before) && !KW.partner.test(before)) cat = "prijem"; // „má 50 000 ze zaměstnání“
      else if (/^ (na |za )?bydlení (?!\d)/.test(after) && /výdaj|náklad/.test(before) && !KW.inc.test(before) && !KW.byd.test(before)) cat = "vydaje_bydleni"; // „výdaje jsou 15 000 bydlení“
      else if (/(nájem|nájm|bydlení|energi|inkas|záloh|elektřin|plyn).*(ostatní|jídl|na život|útrat|benzín|doprav|potravin)/.test(before)) cat = "vydaje_ostatni"; // rozhoduje kategorie blíž k částce
      else if (KW.byd.test(before)) cat = "vydaje_bydleni";
      else if (KW.ost.test(before)) cat = "vydaje_ostatni";
      else if (KW.inc.test(before) && KW.partner.test(before)) cat = "prijem_dalsi";
      else if (KW.inc.test(before)) { if (acts.some(function (a) { return a.f === "prijem"; }) || /další příjem|ještě příjem|vedlejš|přivyděl|navíc/.test(before)) { acts.push({ f: "prijem", v: String(v), add: true, src: incSrc(before, after) }); used = true; return; } cat = "prijem"; }
      else if (KW.limit.test(before)) cat = "zustatek";
      else if (KW.spl.test(before) && !ZUST2.test(before.slice(-25))) cat = "splatka";
      else if (!bank && !typ && !gen && v >= 10000 && /financ|chtěl|chce |chci |potřebuj|půjčit si|si půjčit/.test(before) && !ZUST2.test(before)) cat = "castka";
      else if (KW.zust.test(before)) cat = "zustatek";
      else if (/na ruku|čistého|čistýho|čistej/.test(after)) cat = "prijem";
      else if (/(^| )na $/.test(before) && v >= 10000 && known) cat = "zustatek";
      else if (KW.spl.test(after) && v < 40000) cat = "splatka";
      else if (/chce|potřebuj|navíc|navýš|nové peníze|přidat|půjčit si/.test(before)) cat = "";
      else if (ctx.pend && !(ctx.pend.cat === "splatka" && v >= 40000 && (bank || typ))) cat = ctx.pend.cat;
      else if (known) cat = v >= 40000 || (v >= 5000 && /Karta|Kontokorent/.test(typ)) ? "zustatek" : "splatka";
      if (!cat || /^(vek|deti|zamitnuto|urok|mesicu|zam|rent)$/.test(cat)) return;
      if ((cat === "zustatek" || cat === "splatka") && !known && /celkem|aktuálně dluž|dohromady|všechno dohromady/.test(s)) return;
      if (cat === "zustatek" || cat === "splatka") acts.push({ loan: "cur", f: cat, v: String(v) });
      else if (cat === "prijem") acts.push({ f: cat, v: String(v), src: incSrc(before, after), plus: /ještě|k tomu|navíc|taky|také|plus/.test(before) });
      else acts.push({ f: cat, v: String(v) });
      used = true;
    });

    // kontext pro odpověď v další větě (otázka bez čísla)
    var pend = null;
    if (!used) {
      var rk = rentKind(s);
      if (rk) { pend = "rent"; if (/ nebo /.test(s) && /plat/.test(s) && /příj/.test(s)) rk = "?"; }
      else if (KW.byd.test(s)) pend = "vydaje_bydleni";
      else if (KW.ost.test(s)) pend = "vydaje_ostatni";
      else if (KW.inc.test(s) && partner) pend = "prijem_dalsi";
      else if (KW.inc.test(s)) pend = "prijem";
      else if (/kolik.*(let|je vám)|věk|ročník/.test(s)) pend = "vek";
      else if (/jak dlouho.*(prac|zaměstn|firm|podnik)/.test(s)) pend = "zam";
      else if (/jak dlouho.*(splác|máte)|od kdy/.test(s)) pend = "mesicu";
      else if (KW.urok.test(s)) pend = "urok";
      else if (/kolik.*dět|děti/.test(s)) pend = "deti";
      else if (/zamít/.test(s)) pend = "zamitnuto";
      else if (KW.limit.test(s) || KW.zust.test(s)) pend = "zustatek";
      else if (KW.spl.test(s) && !/problém/.test(s)) pend = "splatka";
    }
    ctx.pend = pend ? { cat: pend, t: now, kind: rk } : (used ? null : ctx.pend);
    return acts;
  }

  /* ---------- rozdělení věty podle úvěrů ----------
     Najde zmínky o věřitelích a typech úvěrů, spáruje typ s věřitelem („hypotéku u České spořitelny“, „leasing 200 000 u Essoxu“)
     a větu rozřízne tak, aby každý úvěr měl vlastní úsek. */
  var TYPES = /kreditní kart\S*|kreditk\S*|kr[yi]tk\S*|kred[yi]tk\S*|kreditn\S*|kart[auy](?= |$)|\S*revolv\S*|rivolv\S*|velry\S*|kontokorent\S*|debet\S*|leasing\S*|lízing\S*|hypot[eé]\S*/g;
  var OTHER = /(úvěr|půjčk[auy])(?= |$)/g;
  var LEAD = /^(u|v|ve|na|od|a|mám|má|máte|máme|nemá|nemám|nemáme|bez|ani|žádnou|žádný|ještě|jeden|jednu|jedna|tam|pak|taky|také|teď|teďka|ten|ta|tu|té|toho|tom|si|jsem|vlastně|vzpomněl|vzpomněla|že|abyste|půjčk\S*|úvěr\S*|další|druhý|druhou|třetí|chtěl|chtěla|bych|by|chce|chci|nový|novou|refinancovat|aktuálně|platí|platím|podle|mě|jen|jenom|nějak\S*|zrovna|jedn\S*)$/;
  function mentions(low) {
    var list = [], m;
    BANKS.forEach(function (b) {
      var r = new RegExp(b[1].source, "g");
      while ((m = r.exec(low))) { if (!m[0].length) { r.lastIndex++; continue; } var at = m.index + (m[0].length - m[0].replace(/^[^0-9a-záčďéěíňóřšťúůýž]+/, "").length); if (bankIn(low.slice(Math.max(0, at - 9), at + m[0].length + 1)) === b[0] || !/spořitel/.test(m[0])) list.push({ at: at, end: m.index + m[0].length, bank: true }); }
    });
    PAY.lastIndex = 0; while ((m = PAY.exec(low))) list.push({ at: m.index, end: m.index + m[0].length, bank: false, pay: true });
    [TYPES, OTHER].forEach(function (r) { r.lastIndex = 0; while ((m = r.exec(low))) list.push({ at: m.index, end: m.index + m[0].length, bank: false, other: r === OTHER }); });
    list.sort(function (a, b) { return a.at - b.at || b.end - a.end; });
    list = list.filter(function (x, i) { return !i || x.at >= list[i - 1].end; });
    // obecné „úvěr / půjčka“ nech jen tam, kde jde o stávající úvěr: „má další půjčku“, „úvěr na 100 000 v ČSOB“
    return list.filter(function (x, i) {
      if (!x.other) return true;
      var prev = list[i - 1], next = list[i + 1], before = low.slice(prev ? prev.end : 0, x.at), near = before.split(" ").slice(-8).join(" ");
      if (/chtěl|chce |chci |nov[ýoá]|potřebuj/.test(near)) return false;
      if (next && !next.bank && !next.other && !next.pay && words(low.slice(x.end, next.at)).length <= 1 && !/ a /.test(low.slice(x.end, next.at))) return false; // „půjčku leasing“
      return hasLoan(" " + near + low.slice(x.at, x.end) + " ") || !!(next && next.bank && (/ (u|v|ve|od) (\S+ )?$/.test(low.slice(x.end, next.at)) || low.slice(x.end, next.at) === " "));
    });
  }
  function words(t) { return t.trim() ? t.trim().split(/\s+/) : []; }
  function chunks(text) {
    text = " " + fix(text).replace(/\s+/g, " ").trim() + " ";
    var low = text.toLowerCase(), list = mentions(low), k;
    for (k = 0; k < list.length; k++) {
      var t = list[k], prev = list[k - 1], next = list[k + 1];
      if (t.pay) { if (next && next.bank && words(low.slice(t.end, next.at)).length <= 5) next.pair = next.joined = true; else if (/^((mi|mu|jí|vám|mně) )?chod/.test(low.slice(t.at))) t.joined = true; continue; }
      if (t.bank || t.pair) continue;
      var gapP = prev && prev.bank && !prev.pair ? low.slice(prev.end, t.at).replace(/^\S*/, "") : null;
      var okP = gapP !== null && words(gapP).length <= 3 && !/\d| (a|ještě|další|taky|také|pak|půjčk\S*|úvěr\S*) /.test(" " + gapP + " ") && !/půjčk\S* (\S+ ){0,2}$|úvěr\S* (\S+ ){0,5}(u|v|ve|od) (\S+ )?$/.test(low.slice(0, prev.at));
      if (okP && words(gapP).length <= 1) { t.pair = prev.pair = true; t.joined = true; continue; }
      if (next && next.bank) {
        var gapN = low.slice(t.end, next.at);
        if ((words(gapN).length <= 8 || / (má|mám|máme|mají|je) (to|ho|ji) (u|v|ve|od) $/.test(gapN)) && (t.other || !words(gapN).length || (/ (u|v|ve|od) (\S+ )?$/.test(gapN) && !/půjčk|úvěr| (a|ještě|taky|také|pak|další) (\S+ )?(u|v|ve|od) (\S+ )?$/.test(gapN)))) { t.pair = next.pair = true; next.joined = true; if (t.other) next.pair = false; continue; }
      }
      if (okP) { t.pair = prev.pair = true; t.joined = true; }
    }
    var cut = [], last = 0;
    list.forEach(function (x, i) {
      if (x.joined) { last = x.end; return; }
      var c = x.at;
      for (;;) { var w = /(\S+) $/.exec(low.slice(last, c)); if (!w || !LEAD.test(w[1])) break; c -= w[0].length; }
      var ng = i && c === last + 1 && /^(nemá|nemám|nemáme) /.exec(low.slice(c)); // „hypotéku nemá, kreditku nemá“ – zápor patří k předchozímu
      if (ng && c + ng[0].length <= x.at) c += ng[0].length;
      // „něco přes 15 % u toho essoxu“ – krátký údaj před věřitelem patří k němu
      var pre = low.slice(0, c);
      if (!(i === 0 && x.bank && /(\d|tisíc\S*|milion\S*|procent\S*|%|kč|korun) $/.test(pre) && / (u|v|ve) (\S+ )?$/.test(low.slice(0, x.at)) && words(pre).length <= 8 && !/financ|chtěl|chce|potřebuj/.test(pre))) cut.push(c);
      last = x.end;
    });
    var out = [], from = 0;
    cut.forEach(function (c) { if (c - from > 1) { out.push(text.slice(from, c)); from = c; } });
    out.push(text.slice(from));
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  root.IVP = { tokens: tokens, numbers: numbers, parse: parse, bankIn: bankIn, chunks: chunks };

  /* ---------- napojení na formulář (jen v prohlížeči) ---------- */
  if (typeof document === "undefined") return;
  var $ = function (id) { return document.getElementById(id); };
  var f = $("f"), box = $("poslechBox");
  if (!f || !box) return;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, brave = !!navigator.brave, webOk = !!SR && !brave;

  box.innerHTML =
    '<section class="card poslech">' +
    '<h2><b>🎧</b> Poslech hovoru <small>(zkušebně · verze 18)</small></h2>' +
    '<p class="hint">Zachytí hovor (Propojení s telefonem) a tvůj mikrofon, přepisuje česky a rovnou vyplňuje pole. Vyplněná pole jsou žlutá – zkontroluj je. Co napíšeš ručně, nepřepíše. Klienta upozorni, že se hovor zpracovává.</p>' +
    '<div class="pl-row"><button type="button" id="plSys">Zvuk hovoru</button><button type="button" id="plMic">Můj mikrofon</button><button type="button" id="plStop" disabled>Zastavit</button>' +
    '<button type="button" id="plShow">Zobrazit přepis</button><button type="button" id="plCopy">Kopírovat přepis</button></div>' +
    '<div id="plLvl" class="pl-lvl"></div><p class="hint" id="plStatus"></p><p class="hint pl-int" id="plInt"></p>' +
    '<div id="plLog" class="pl-log" hidden></div><ul id="plDone" class="pl-done"></ul></section>';
  var st = function (t, err) { $("plStatus").textContent = t; $("plStatus").style.color = err ? "#b3261e" : ""; };
  if (!webOk) { st(brave ? "V Brave poslech nefunguje – otevři formulář v Edge nebo Chrome." : "Tenhle prohlížeč neumí rozpoznávání řeči – otevři formulář v Edge nebo Chrome.", true); $("plSys").disabled = $("plMic").disabled = true; }
  else st("Klikni na Zvuk hovoru (Celá obrazovka + Sdílet zvuk systému) a Můj mikrofon.");

  // ruční úprava pole = už ho nepřepisovat
  ["input", "change"].forEach(function (ev) { f.addEventListener(ev, function (e) { if (e.isTrusted && e.target.classList) e.target.classList.remove("ai"); }, true); });

  var ctx = { loan: null, pend: null }, lines = [], recs = {}, t0 = null;
  function loansAll() { return [].slice.call($("loans").querySelectorAll(".loan")); }
  function g(div, k) { return div.querySelector('[data-f="' + k + '"]'); }
  function emptyLoan(div) { return ["veritel", "zustatek", "splatka", "urok"].every(function (k) { return !g(div, k).value; }); }
  function noData(div) { return ["zustatek", "splatka", "urok"].every(function (k) { return !g(div, k).value; }); }
  function newLoan() { var e = loansAll().filter(emptyLoan)[0]; if (!e) { e = window.IVF.addLoan(); e.dataset.ai = "1"; } return e; }
  function curLoan(create) {
    var d = ctx.loan && loansAll().filter(function (x) { return x.dataset.id === ctx.loan; })[0];
    if (ctx.fresh) {
      var typ = ctx.fresh === "Hypotéka" ? ctx.fresh : ""; ctx.fresh = false;
      d = typ && loansAll().filter(function (x) { return g(x, "typ").value === typ; })[0];
      if (!d) { d = newLoan(); d.dataset.gen = "1"; if (typ) setEl(g(d, "typ"), typ, "Úvěr " + d.dataset.id + " typ", d.dataset.ai === "1"); }
      ctx.loan = d.dataset.id;
    }
    if (!d && create) { d = newLoan(); ctx.loan = d.dataset.id; }
    return d;
  }
  function setEl(el, v, label, force) {
    if (!el) return false;
    var cur = el.value;
    if (cur && !el.classList.contains("ai") && !force && el.dataset.calc !== "1" && !(el.id === "castka" && $("castka_src").value === "auto")) return false;
    if (el.tagName === "SELECT") { var ok = [].some.call(el.options, function (o) { return o.value === v || o.text === v; }); if (!ok) return false; }
    if (String(cur).replace(/\s/g, "") === String(v).replace(/\s/g, "")) return false;
    el.value = v; el.classList.add("ai");
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
    done(label + ": " + el.value);
    return true;
  }
  var LBL = { prijem: "Příjem", prijem_dalsi: "Další příjem", vydaje_bydleni: "Bydlení", vydaje_ostatni: "Ostatní výdaje", typ_prijmu: "Typ příjmu", typ_prijmu_jine: "Rozpis příjmu", typ_prijmu_dalsi: "Typ dalších příjmů", typ_prijmu_stupen: "Stupeň invalidního důchodu", typ_prijmu_dalsi_stupen: "Stupeň invalidního důchodu (další člen)", vyplata_banka: "Výplata chodí do", vek: "Věk",
    zam_mesicu: "V práci (měs.)", zkusebni: "Zkušební doba", hypo_ss: "Hypotéka", zamitnuto: "Zamítnutí", bydleni: "Bydlení (účel)", deti: "Děti", bonita: "Splácení",
    prijem_odkud: "Příjem", ucel: "Účel", castka: "Požadovaná částka", splatnost_let: "Splatnost (let)", termin: "Kdy to potřebuje", kalk_roky: "Kalkulačka – roky", pobyt: "Pobyt", pocet_osob: "Osob v domácnosti", veritel: "u koho", zustatek: "zbývá", splatka: "splátka", urok: "úrok", mesicu: "splácí (měs.)" };
  function apply(acts) {
    acts.forEach(function (a) {
      if (a.askEl) { if ($(a.askEl).value || ctx["q" + a.askEl]) return; ctx["q" + a.askEl] = true; }
      if (a.note) { done(a.note, true); return; }
      if (a.f === "typ_prijmu_stupen") (ctx.inc || []).forEach(function (x) { if (/^invalidní/.test(x.src)) x.src = "invalidní důchod " + a.v + ". stupně"; });
      if (a.loan === "bank") {
        var all = loansAll(), same = all.filter(function (x) { return g(x, "veritel").value && bankIn(g(x, "veritel").value.toLowerCase()) === a.bank; });
        var cur = same.filter(function (x) { return x.dataset.id === ctx.loan; })[0], d;
        if (a.typ) d = same.filter(function (x) { return g(x, "typ").value === a.typ; })[0] || // stejný věřitel i typ
          all.filter(function (x) { return !g(x, "veritel").value && g(x, "typ").value === a.typ; })[0] || // „kartu má u mBanky“ doplní dřív zmíněnou kartu
          same.filter(function (x) { return noData(x) && !g(x, "typ").classList.contains("ai"); })[0];
        else if (a.own && !cur) { cur = curLoan(false); d = cur && !g(cur, "veritel").value ? cur : same[0]; } // „má to u mBanky“
        else d = cur || same[0];
        var zu = function (x) { return Number(g(x, "zustatek").value.replace(/\D/g, "")); };
        if (a.nw && !a.typ && d && zu(d) && zu(d) !== a.nw) d = same.filter(function (x) { return zu(x) === a.nw; })[0]; // „ještě si vzal půjčku 20 000 u mBanky“ = další úvěr
        if (!d) d = newLoan();
        setEl(g(d, "veritel"), a.bank, "Úvěr " + d.dataset.id + " u koho");
        ctx.loan = d.dataset.id; ctx.fresh = false;
        if (a.typ) setEl(g(d, "typ"), a.typ, "Úvěr " + d.dataset.id + " typ", d.dataset.ai === "1");
        return;
      }
      if (a.loan === "new") { var n = window.IVF.addLoan(); n.dataset.ai = "1"; ctx.loan = n.dataset.id; if (a.typ) setEl(g(n, "typ"), a.typ, "Úvěr " + n.dataset.id + " typ", true); return; }
      if (a.loan === "cur" && !a.f) {
        if (typeof ctx.fresh === "string" && ctx.fresh !== a.typ) ctx.fresh = false;
        var c0 = curLoan(true);
        // jiný typ u úvěru, který už má údaje = nový úvěr (např. „ještě mám kreditku“)
        // „splátku 15 000“ – „u jakého produktu?“ – „u hypotéky“: typ patří k úvěru, o kterém se právě mluví
        var plain = !g(c0, "typ").classList.contains("ai") && g(c0, "typ").value === "Půjčka" && c0.dataset.ai === "1";
        if (plain && (a.ask || (!a.more && !g(c0, "veritel").value && !c0.dataset.gen))) { setEl(g(c0, "typ"), a.typ, "Úvěr " + c0.dataset.id + " typ", true); return; }
        var known = loansAll().filter(function (x) { return g(x, "typ").value === a.typ && !noData(x); });
        if (g(c0, "typ").value !== a.typ && !a.more && known.length === 1) { ctx.loan = known[0].dataset.id; return; } // návrat k už zmíněnému úvěru
        if (g(c0, "typ").value !== a.typ ? !noData(c0) || g(c0, "typ").classList.contains("ai") : a.more && !noData(c0)) { c0 = window.IVF.addLoan(); c0.dataset.ai = "1"; ctx.loan = c0.dataset.id; }
        if (a.typ) setEl(g(c0, "typ"), a.typ, "Úvěr " + c0.dataset.id + " typ", c0.dataset.ai === "1"); return;
      }
      if (a.f === "typ_prijmu" && a.weak && $("typ_prijmu").value) return; // „je zaměstnaný“ nepřepíše přesnější údaj (Kombinace, doba určitá)
      if (a.f === "deti") { ctx.deti = Number(a.v); return; }
      if (a.loan === "cur") { var c = curLoan(true); var lb = "Úvěr " + c.dataset.id + (g(c, "veritel").value ? " (" + g(c, "veritel").value + ")" : "") + " " + LBL[a.f]; setEl(g(c, a.f), a.v, lb); return; }
      if (a.f === "prijem") {
        var pi = $("prijem"), had = ctx.inc || [];
        if (a.src === "invalidní důchod" && $("typ_prijmu_stupen").value) a.src += " " + $("typ_prijmu_stupen").value + ". stupně";
        if (a.add && /důchod/.test(a.src) && had.some(function (x) { return x.src === a.src && x.v === a.v; })) return; // totéž řečené dvakrát
        if (pi.value && !pi.classList.contains("ai")) return;
        if (!a.add && a.plus && a.src && had.length && had.every(function (x) { return x.src !== a.src; })) a.add = true; // „a ještě podnikám, 20 000“
        if (!a.src && !a.add) { var tp = $("typ_prijmu").value; a.src = /^Zaměstnanec/.test(tp) ? "zaměstnání" : /^OSVČ/.test(tp) ? "podnikání" : /důchod/i.test(tp) ? "důchod" : ""; }
        ctx.inc = a.add && pi.value ? had.concat([a]) : [a];
      }
      if (a.add) { var pe = $(a.f), cv = Number(String(pe.value).replace(/\D/g, "")) || 0; if (pe.value && !pe.classList.contains("ai")) return; setEl(pe, String(cv + Number(a.v)), LBL[a.f]); return; }
      setEl($(a.f), a.v, LBL[a.f] || a.f, a.force);
    });
    // podezřele nízká splátka proti zůstatku (přeslechnutá částka)
    loansAll().forEach(function (x) {
      var z = Number(g(x, "zustatek").value.replace(/\D/g, "")), sp = Number(g(x, "splatka").value.replace(/\D/g, "")), key = z + "/" + sp;
      if (z && sp && sp < z * 0.005 && !/Hypotéka|Karta|Kontokorent/.test(g(x, "typ").value) && g(x, "splatka").classList.contains("ai") && x.dataset.low !== key) { x.dataset.low = key; done("Úvěr " + x.dataset.id + ": splátka " + g(x, "splatka").value + " Kč je na zůstatek " + g(x, "zustatek").value + " Kč nízká, zkontroluj ji.", true); }
    });
    // kombinovaný příjem: rozpis, z čeho a kolik
    if (ctx.inc && ctx.inc.length > 1) {
      var kinds = ctx.inc.map(function (x) { return x.src; }).filter(function (x, i, r) { return x && r.indexOf(x) === i; });
      if (kinds.length > 1) setEl($("typ_prijmu"), "Kombinace", LBL.typ_prijmu);
      if ($("typ_prijmu").value === "Kombinace") setEl($("typ_prijmu_jine"), ctx.inc.map(function (x) { return (x.src || "další příjem") + " " + String(x.v).replace(/\B(?=(\d{3})+$)/g, " "); }).join(" + "), LBL.typ_prijmu_jine);
    }
    // osob v domácnosti z dětí a partnera (děti jde vyplnit až při 2 a více osobách)
    if (ctx.deti != null || ctx.partner || ctx.sam || ctx.osob || ctx.dosp) {
      var dt = ctx.deti || 0, n2 = ctx.osob || (ctx.dosp || 1 + (ctx.partner ? 1 : 0)) + dt;
      if (n2 >= 2 || ctx.sam) setEl($("pocet_osob"), n2 >= 6 ? "6 a více" : String(n2), LBL.pocet_osob);
      if (ctx.deti != null && n2 >= 2) setEl($("deti"), String(Math.min(dt, 5)), LBL.deti);
    }
  }
  function done(t, warn) { var li = document.createElement("li"); li.textContent = (warn ? "⚠ " : "✓ ") + t; if (warn) li.style.color = "#b3261e"; $("plDone").insertBefore(li, $("plDone").firstChild); }
  function tm(at) { var s = Math.round((at - t0) / 1000); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
  function line(key, text) {
    var at = Date.now(); lines.push({ at: at, who: WHO[key], text: text });
    var p = document.createElement("p"); p.textContent = "[" + tm(at) + "] " + WHO[key] + ": " + text; $("plLog").appendChild(p); $("plLog").scrollTop = 1e9;
    try { chunks(text).forEach(function (c) { apply(parse(c, ctx, at)); }); } catch (e) { console.error(e); }
  }
  var interim = {};
  function showInt() { $("plInt").textContent = Object.keys(interim).filter(function (k) { return interim[k]; }).map(function (k) { return WHO[k] + ": " + interim[k] + "…"; }).join("   "); }
  /* Každý zdroj (K = hovor, J = mikrofon) má vlastní rozpoznávání i měřič hlasitosti. Když zvuk jde, ale text nechodí,
     rozpoznávání se samo restartuje. Když nepomůžou ani restarty, oba zdroje se spojí do jednoho přepisu (M). */
  var NAME = { K: "Zvuk hovoru", J: "Mikrofon", M: "Společný přepis" }, WHO = { K: "Klient", J: "Já", M: "Hovor" };
  var STUCK = 10, SILENT = 20, ac = null, src = {}, timer = null, lastTick = 0;
  function ev(text, err) { lines.push({ at: Date.now(), who: "Systém", text: text }); var p = document.createElement("p"); p.style.color = "#8a95a1"; p.textContent = "[" + tm(Date.now()) + "] " + text; $("plLog").appendChild(p); if (err) st(text, true); }
  function rec(key, track) {
    var on = true, ok = false, fails = 0, cur = null, o = { heard: 0, restarts: 0 };
    function go() {
      if (!on) return;
      var r = new SR(), began = Date.now(), bad = false; cur = r;
      r.lang = "cs-CZ"; r.continuous = true; r.interimResults = true;
      r.onresult = function (e) {
        if (cur !== r) return;
        if (o.bad) { o.bad = false; listening(); }
        ok = true; fails = 0; o.heard = 0; o.restarts = 0;
        var tmp = "";
        for (var i = e.resultIndex; i < e.results.length; i++) { var res = e.results[i], t = res[0].transcript.trim(); if (res.isFinal) { if (t) line(key, t); } else tmp += t + " "; }
        interim[key] = tmp.trim(); showInt();
      };
      r.onerror = function (e) {
        if (cur !== r || e.error === "no-speech" || e.error === "aborted") return;
        if (/not-allowed|language-not-supported/.test(e.error)) { on = false; ev(NAME[key] + ": prohlížeč rozpoznávání nepovolil („" + e.error + "“).", true); return; }
        bad = o.bad = true; if (!fails) ev(NAME[key] + ": rozpoznávání hlásí chybu „" + e.error + "“, zkouším znovu.", true);
      };
      r.onend = function () {
        if (cur !== r) return;
        if (interim[key]) { line(key, interim[key]); interim[key] = ""; } // rozdělaná věta se při konci neztratí
        showInt();
        if (!on || track.readyState !== "live") return;
        fails = bad ? fails + 1 : 0;
        setTimeout(function () { if (cur === r) go(); }, bad ? Math.min(10000, 1000 * fails) : Date.now() - began > 500 ? 0 : 1000);
      };
      try { r.start(track); } catch (x) {
        if (!ok && x.name !== "InvalidStateError") { on = false; ev("Prohlížeč neumí rozpoznávat zvuk hovoru (Edge / Chrome 135+): " + (x.message || x), true); return; }
        fails++; setTimeout(function () { if (cur === r) go(); }, 1000);
      }
    }
    o.restart = function () { var old = cur; if (interim[key]) { line(key, interim[key]); interim[key] = ""; showInt(); } cur = null; o.heard = 0; o.restarts++; try { old.abort(); } catch (x) {} setTimeout(go, 300); };
    o.stop = function () { on = false; var old = cur; if (interim[key]) line(key, interim[key]); interim[key] = ""; showInt(); cur = null; try { old.abort(); } catch (x) {} };
    go();
    return o;
  }
  function listening() { st("Poslouchám" + (src.K && src.J ? " hovor i mikrofon." : src.K ? " hovor." : " mikrofon.")); }
  function level(x) { var b = new Float32Array(x.an.fftSize), m = 0; x.an.getFloatTimeDomainData(b); for (var i = 0; i < b.length; i++) m += b[i] * b[i]; return Math.sqrt(m / b.length); }
  function tick() {
    var now = Date.now(), dt = Math.min(1.5, (now - lastTick) / 1000); lastTick = now;
    if (ac && ac.state === "suspended") ac.resume();
    var html = "", any = false;
    Object.keys(src).forEach(function (k) {
      var x = src[k], v = level(x), loud = v > 0.004, r = recs[k];
      if (loud) { any = true; if (x.told) listening(); x.quiet = 0; x.any = true; x.told = false; if (r) r.heard += dt; } else x.quiet += dt;
      if (!x.told && x.quiet > (x.any ? 60 : SILENT)) {
        x.told = true;
        if (k === "K") ev(x.any ? "Zvuk hovoru: už minutu je ticho. Jestli klienta slyšíš, jde zvuk mimo sdílený výstup počítače." : "Zvuk hovoru: zatím nic nepřichází. Jestli už hovor běží, zkontroluj, že klient hraje z počítače (ne z mobilu nebo přímo do sluchátek mobilu), a sdílej znovu: Celá obrazovka + zvuk systému.", true);
        else if (!x.any) ev("Mikrofon: nic nepřichází, zkontroluj, který mikrofon má prohlížeč vybraný.", true);
      }
      var w = Math.min(100, Math.round(v * 500));
      html += '<span class="pl-m">' + WHO[k] + ' <i><b style="width:' + w + '%"></b></i> ' + (x.quiet < 3 ? "slyším" : "ticho " + Math.round(x.quiet) + " s") + "</span>";
    });
    $("plLvl").innerHTML = html;
    if (recs.M && any) recs.M.heard += dt;
    Object.keys(recs).forEach(function (k) {
      var r = recs[k]; if (!r || r.heard < STUCK) return;
      if (r.restarts >= 2 && k !== "M" && src.K && src.J) { mix(); return; }
      if (r.restarts < 3) ev(NAME[k] + ": zvuk jde, ale text nechodí, restartuji rozpoznávání."); // dál už jen potichu
      r.restart();
    });
  }
  function mix() {
    ["K", "J"].forEach(function (k) { if (recs[k]) recs[k].stop(); delete recs[k]; });
    var d = ac.createMediaStreamDestination(); src.K.node.connect(d); src.J.node.connect(d);
    ev("Prohlížeč nezvládá přepisovat hovor a mikrofon zvlášť. Spojuji je do jednoho přepisu.", true);
    recs.M = rec("M", d.stream.getAudioTracks()[0]);
  }
  function halt(k) { // konec jednoho zdroje
    var x = src[k]; if (!x) return;
    delete src[k]; x.node.disconnect(); x.stream.getTracks().forEach(function (t) { t.stop(); });
    if (recs[k]) recs[k].stop(); delete recs[k];
    if (recs.M && !src.K && !src.J) { recs.M.stop(); delete recs.M; }
    $(k === "K" ? "plSys" : "plMic").disabled = !webOk;
    if (!src.K && !src.J) { clearInterval(timer); timer = null; $("plLvl").innerHTML = ""; $("plStop").disabled = true; if (ac) ac.close(); ac = null; }
  }
  function started(key, track, stream) {
    if (t0 === null) t0 = Date.now();
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    var x = { stream: stream, node: ac.createMediaStreamSource(new MediaStream([track])), an: ac.createAnalyser(), quiet: 0, any: false, told: false };
    x.an.fftSize = 8192; x.node.connect(x.an); src[key] = x;
    if (!timer) { lastTick = Date.now(); timer = setInterval(tick, 500); }
    track.addEventListener("ended", function () { if (src[key] !== x) return; halt(key); ev(NAME[key] + ": sdílení skončilo.", true); });
    $(key === "K" ? "plSys" : "plMic").disabled = true; $("plStop").disabled = false;
    listening();
    if (recs.M) { recs.M.stop(); delete recs.M; mix(); } else recs[key] = rec(key, track);
  }
  $("plSys").onclick = function () {
    navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor" }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: "include", windowAudio: "system", monitorTypeSurfaces: "include", selfBrowserSurface: "exclude" }).then(function (s) {
      var a = s.getAudioTracks()[0];
      if (!a) { s.getTracks().forEach(function (t) { t.stop(); }); st("Bez zvuku: vyber Celá obrazovka a zaškrtni „Sdílet také zvuk systému“.", true); return; }
      started("K", a, s);
    }).catch(function (e) { st("Zvuk hovoru se nepřipojil: " + (e.message || e), true); });
  };
  $("plMic").onclick = function () {
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) { started("J", s.getAudioTracks()[0], s); })
      .catch(function (e) { st("Mikrofon se nepřipojil: " + (e.message || e), true); });
  };
  $("plStop").onclick = function () { ["K", "J"].forEach(halt); interim = {}; showInt(); st("Zastaveno."); };
  $("plShow").onclick = function () { var l = $("plLog"); l.hidden = !l.hidden; this.textContent = l.hidden ? "Zobrazit přepis" : "Skrýt přepis"; };
  if ($("again")) $("again").addEventListener("click", function () { ctx = { loan: null, pend: null }; lines = []; $("plLog").innerHTML = ""; $("plDone").innerHTML = ""; f.querySelectorAll(".ai").forEach(function (el) { el.classList.remove("ai"); }); });
  $("plCopy").onclick = function () { navigator.clipboard.writeText(lines.map(function (l) { return "[" + tm(l.at) + "] " + l.who + ": " + l.text; }).join("\n")).then(function () { var old = $("plStatus").textContent, red = !!$("plStatus").style.color; st("Přepis zkopírovaný."); setTimeout(function () { if ($("plStatus").textContent === "Přepis zkopírovaný.") st(old, red); }, 2000); }); };
})(typeof window !== "undefined" ? window : globalThis);
