# Dětské hry

Úvodní stránka s výběrem her: https://bochnicek.github.io/nasobkovy-skokan/

## Násobkový skokan

Plošinová hra na procvičování malé násobilky. Liška běží světem, přeskakuje překážky a brány otevírá skokem do kostky se správným výsledkem.

Hrát: https://bochnicek.github.io/nasobkovy-skokan/skokan/

- Násobilky ×1 až ×10 a Mix, 8 bran na úroveň, hvězdy za odpovědi napoprvé, bonus za sérii
- Čtyři světy (louka, poušť, zasněžené hory, noční les)
- Překážky: propasti, bodáky, schody, jezdící a padající plošinky, trampolíny, brouci, včelky a ježci (na ty neskákat!), srdíčka navíc
- Ovládání: šipky + mezerník, na mobilu a tabletu dotyková tlačítka (na výšku i na šířku)
- Jeden soubor `skokan/index.html`, bez závislostí

## Malý elektrikář

Dětská hra na zapojování elektrických obvodů podle schématu (baterie, žárovky, vypínače, LED, tranzistor, elektromagnet, blikač, časovač…).

Hrát: https://bochnicek.github.io/nasobkovy-skokan/maly-elektrikar/

## Kostkový stavitel

3D stavění z kostek na malém ostrově. Na ostrově poskakují kostky s čísly a nahoře je příklad z malé násobilky. Za ťuknutí na kostku se správným výsledkem dostane hráč nové kostky na stavění.

Hrát: https://bochnicek.github.io/nasobkovy-skokan/stavitel/

- 14 druhů kostek (tráva, kámen, prkna, cihly, sklo, voda, barevné…), stavění a bourání
- Výběr násobilek ×1 až ×10 v nastavení, body a série správných odpovědí
- Ovládání: jeden prst otáčí, dva prsty přibližují a posouvají, ťuknutí staví, podržení bourá
- Stavba se ukládá v prohlížeči (localStorage)
- Zdroj je `stavitel/src/main.js` (Three.js). `stavitel/game.js` je z něj sestavený přes esbuild:
  `npx esbuild stavitel/src/main.js --bundle --minify --format=iife --target=es2019,safari15 --outfile=stavitel/game.js` (s nainstalovaným balíčkem `three`)
