# Malý elektrikář 💡

Dětská hra na zapojování jednoduchých elektrických obvodů. Hráč vidí schéma, přetáhne
součástky z krabičky na stůl (baterie, žárovky různých barev, vypínače, přepínače, maják,
rezistory, diody, LED, tranzistor, elektromagnet se sponkou, ventilátor, tlačítko, bzučák,
blikač, časovač a relé)
a propojí jejich kontakty dráty. Obvod se počítá „naživo“: žárovky svítí podle skutečného
proudu, při zkratu se ozve varování a příliš velké napětí žárovku přepálí.

## Úkoly
1. První světlo – baterie a žárovka
2. Vypínač
3. Dvě žárovky za sebou (sériově)
4. Dvě žárovky vedle sebe (paralelně)
5. Barevná světla – každá barva svůj vypínač
6. Maják – otáčivé světlo
7. Hlavní vypínač
8. Dvě baterie za sebou
9. Světlo na schodech (schodišťové zapojení)
10. Dioda – jednosměrka
11. Svítivá dioda LED (s rezistorem, bez něj se spálí)
12. Elektromagnet přitahuje sponku
13. Ventilátor s kontrolkou
14. Tranzistor jako spínač
15. Blikající světlo (blikač)
16. Světlo s časovačem
17. Domovní zvonek (tlačítko, bzučák, LED)
18. Relé
+ Volná dílna bez úkolů se všemi součástkami a přehledem schematických značek

Na telefonu se dráty natahují klepnutím na kontakt a pak na druhý kontakt (nebo na součástku). Stůl jde přiblížit dvěma prsty, kolečkem myši nebo tlačítky ＋ －, posouvat tažením po prázdném místě a tlačítkem ⛶ roztáhnout přes celou obrazovku.

Postup se ukládá v prohlížeči (localStorage).

## Spuštění
Stačí otevřít `index.html` v prohlížeči. Nic se neinstaluje ani nesestavuje.

## Zveřejnění na Netlify
- **Nejrychleji:** na https://app.netlify.com/drop přetáhni celou složku `maly-elektrikar`.
- **Z GitHubu:** Add new site → Import from Git → vyber repozitář, nastav
  *Base directory* = `maly-elektrikar`, *Build command* nech prázdný, *Publish directory* = `maly-elektrikar`.
  Každý push pak web automaticky aktualizuje.

## Soubory
- `index.html`, `style.css` – vzhled
- `levels.js` – úkoly a jejich schémata (nový úkol = nový záznam v poli `LEVELS`)
- `game.js` – stůl, ovládání a výpočet obvodu (uzlová analýza)
