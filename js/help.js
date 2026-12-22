function openHelpModal() {
  const sections = [
    {
      title: "Kezdőlap",
      intro: "Az alkalmazás indításakor a Kezdőlap fogad, amely gyors áttekintést ad a liga legfrissebb eseményeiről és a saját teljesítményedről (beállítástól függően).",
      bullets: [
        ["Gyorsmenü", "A képernyő tetején található négy gombbal (Ranglista, Tabella, Fordulók, Menü) azonnal a legfontosabb felületekre ugorhatsz, a Főoldal gombbal pedig bármikor visszatérhetsz ide."],
        ["Lapozás a nézetek között", "Mobilon és tableten a képernyőt jobbra vagy balra húzva is kényelmesen lépkedhetsz a főbb nézetek között."],
        ["Darts Számláló gomb", "Ha a Beállításokban bekapcsoltad, közvetlenül a Kezdőlapról elindíthatod a beépített 501-es számlálót."],
        ["Személyes statisztikák", "Ha a Beállításokban megadtad a saját nevedet vagy csapatodat, itt megjelenik a dedikált kártyád. Ezen láthatod az aktuális helyezésed, az átlagodat, valamint az utolsó 5 meccsed formáját. A kártyára bökve a megfelelő lista nyílik meg."],
        ["A Hét Játékosai", "Ez a szekció mindig az utolsóként lejátszott forduló legkiemelkedőbb egyéni teljesítményeit mutatja meg: a legmagasabb meccsátlagot, a legtöbb szerzett extra pontot, a legtöbb 140+ dobást és a legtöbb 100 feletti kiszállót."],
        ["Liga Legjobbjai (Top 3)", "Folyamatosan követheted az eddigi szezon összesített egyéni pontversenyének dobogósait. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."],
        ["Csapattársak rangsora", "Ebben a szekcióban a kiválasztott játékos csapatán belüli csapattársak aktuális teljesítményét és belső helyezését követheted nyomon. A felületen megtekintheted a kerettagok összesített egyéni pontszámait, valamint a lejátszott mérkőzéseik pontos legarányait és különbségeit. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."]
      ]
    },
    {
      title: "1. Szezon váltása (Archívum)",
      intro: "A Szezon váltása funkció lehetővé teszi, hogy a bajnokság korábbi és aktuális évadjainak adatait bármikor elérd és áttekintsd anélkül, hogy a korábbi évek eredményei elvesznének.",
      bullets: [
        ["Évjáratok közötti váltás", "A jobb felső fogaskerék menüben a 'Szezon váltása' lehetőségre koppintva felugrik az elérhető bajnoki évek listája, ahol egyszerűen rábökhetsz a megtekinteni kívánt évre."],
        ["Azonnali adatfrissülés", "A kiválasztást követően az alkalmazás automatikusan újratölti az adatokat a háttérben. A Tabella, az Egyéni Ranglista, a Rekordok, a Mérkőzések és a Versenynaptár azonnal az adott év eredményeihez igazodnak."],
        ["Lezárt szezonok kezelése", "A korábbi, már lezárult szezonok (pl. 2026) archívumként bármikor visszanézhetők, azonban a Fordulók (élő meccsvezetés) felület ott inaktív. Ha ilyenkor ráböksz, a program felajánlja az azonnali váltást az aktuális szezonra."]
      ]
    },
    {
      title: "2. Versenynaptár",
      intro: "A Versenynaptár menüpontban (a Menü felületről elérve) követheted nyomon a bajnokság teljes, hivatalos menetrendjét. Ez a felület arra szolgál, hogy előre lásd az idény alakulását és felkészülj a közelgő játéknapokra.",
      bullets: [
        ["Párosítások", "A rendszer fordulókra bontva, átláthatóan listázza az összes mérkőzést, egyértelműen jelölve a hazai és a vendég csapatokat."],
        ["Dátumok", "Minden forduló kártyájánál pontosan láthatod a mérkőzések kitűzött dátumát, így sosem maradsz le egyetlen összecsapásról sem."],
        ["Szabadnaposok", "Mivel a ligában páratlan számú csapat is indulhat, a menetrendből rögtön kiderül, hogy az adott játéknapon éppen melyik csapat pihenőnapos."],
        ["Tervezhetőség", "A görgethető listában nemcsak az aktuális vagy a múltbéli, hanem a jövőbeli párosításokat is végigböngészheted a szezon legvégéig."]
      ]
    },
    {
      title: "3. Fordulók (Élő meccsvezetés és rögzítés)",
      intro: "A Fordulók menüpont a bajnoki mérkőzések élő, digitális jegyzőkönyvezésére szolgál. Itt tudjátok lépésről lépésre rögzíteni a 12 részmeccsből álló csapatmérkőzéseket közvetlenül telefonról vagy tabletről.",
      bullets: [
        ["PIN-kódos belépés", "A felület PIN-kóddal védett, hogy csak az arra jogosult csapatkapitányok és írók rögzíthessenek hivatalos eredményeket."],
        ["1. lépés – Szakasz és Forduló választása", "Először válaszd ki a Szakaszt (Alapszakasz vagy Rájátszás), majd a Fordulót. A listában a már teljesen lejátszott fordulók nem jelennek meg, így mindig csak az aktuális vagy még nyitott játéknapokat látod."],
        ["2. lépés – Párosítás és Csapatok", "A 'Párosítások' lenyíló menüből egy kattintással kiválaszthatod a hivatalos menetrend szerinti meccset — ekkor a Hazai és a Vendég csapat mező automatikusan kitöltődik (szükség esetén külön-külön is kiválaszthatók). A rendszer azonnal betölti mindkét csapat hivatalos játékoskeretét."],
        ["3. lépés – Blokkok kezelése (1–4., 5–8., 9–12.)", "A 12 részmeccs három, egyenként 4 meccses blokkra van bontva ('1. blokk (1–4.)', '2. blokk (5–8.)', '3. blokk (9–12.)'). A blokkválasztóval lépkedhetsz közöttük."],
        ["4. lépés – Közös névsor és cserék", "Az adott blokkhoz tartozó kezdőjátékosokat és esetleges cseréket itt tudod beállítani. A névsor automatikusan szinkronizálódik a többi készülékkel, így ha több táblán játszotok párhuzamosan, mindenki ugyanazt a felállást látja."],
        ["5. lépés – Részmeccs indítása és azonnali szinkron", "Bármelyik nyitott részmeccsre rábökve elindul a beépített számláló a kiválasztott játékosokkal. Amint egy részmeccs véget ér és elmented, az eredmény, az átlagok és az extrák pár másodpercen belül megjelennek a többi készüléken is, miközben a rendszer a háttérben véglegesíti a jegyzőkönyvet."]
      ]
    },
    {
      title: "4. Mérkőzések",
      intro: "A Mérkőzések menüpontban találod a már lejátszott fordulók hivatalos eredményeit. Itt tudod visszanézni a korábbi összecsapások minden apró részletét:",
      bullets: [
        ["Szűrés ágra és fordulóra", "A tetején található fordulóválasztóval egyetlen konkrét játéknapra szűkítheted a listát. Rájátszás idején külön gombokkal válthatsz az Összes, a Felső ág és az Alsó ág mérkőzései között."],
        ["Végeredmények", "A kártyákon láthatod a hazai és a vendég csapatok közötti pontos végeredményt (a megnyert szettek arányát)."],
        ["Részletes jegyzőkönyvek", "Ha rákoppintasz egy mérkőzésre, a kártya lenyílik, és megmutatja a csapatok tagjai közötti egyéni és páros párosításokat, valamint azok pontos legarányait (pl. 2:1)."],
        ["Meccsátlagok", "Az egyéni összecsapások mellett a rendszer megjeleníti mindkét játékos adott mérkőzésen nyújtott dobóátlagát is (ez szezononként ki- és bekapcsolható a Beállításokban)."]
      ]
    },
    {
      title: "5. Csapat Tabella",
      intro: "A Csapat Tabella menüpontban a bajnokságban résztvevő csapatok aktuális rangsorát követheted nyomon. A lista a megszerzett pontok, majd a szett- és legkülönbségek alapján áll fel.",
      bullets: [
        ["Helyezések", "A tabella automatikusan felosztja a mezőnyt Felső ágra, Alsó ágra, és külön jelöli a kieső helyen álló csapatot a liga beállításainak megfelelően."],
        ["Trend jelzők", "A csapatok helyezése melletti színes kis nyilak (+ / -) mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
        ["Nézetváltó kapcsolók", "A jobb felső sarokban található kapcsolókkal szabhatod testre, hogy milyen információkat szeretnél látni:\n  - Alap / Részletes kapcsoló:\n      Alap nézet: Hagyományos táblázatos formát mutatja: Mérkőzés (M), Győzelem (GY), Döntetlen (D), Vereség (V), Szettkülönbség (SZ), Legkülönbség (L) és Pont (P). Ha itt ráböksz egy csapatra, a lenyíló fülön a csapat teljes mérkőzéstörténetét (eddigi meccsek és eredmények) láthatod.\n      Részletes nézet: Bővített, kártyás megjelenítést ad a legfontosabb statisztikákkal. Ha ebben a nézetben koppintasz a csapatra, a lenyíló fülön a játékoskeret (csapattagok listája) jelenik meg.\n  - Rájátszás kapcsoló (csak rájátszás idején): Ha a szezon végén elindult a rájátszás, megjelenik ez a plusz kapcsoló. Ezzel bármikor egy kattintással visszanézheted a lezárt alapszakasz végeredményét, vagy visszaválthatsz az éppen zajló rájátszás aktuális tabellájára."],
        ["Pontozási rendszer", "Minden megnyert bajnoki mérkőzésért 2 pont, a döntetlenért pedig 1 pont jár a csapatoknak. A vesztesek nem kapnak pontot."]
      ]
    },
    {
      title: "6. Egyéni Ranglista",
      intro: "Az Egyéni Ranglista menüpontban követheted a játékosok formáját és egyéni teljesítményét. A lista a pontozási rendszer alapján szerzett pontok, a legkülönbség, majd a dobóátlag alapján áll fel.",
      bullets: [
        ["Kategóriák (Szűrés)", "A képernyő tetején található fülekkel ('Férfi', 'Női', 'Összes') könnyedén szűrheted a listát. A 'Névsor' fül az eddig játszott játékosok listáját mutatja."],
        ["Gyorskereső", "A keresőmezőbe gépelve név vagy csapat alapján azonnal szűrheted a listát, a felugró ajánlólistából pedig egy koppintással kiválaszthatod a keresett játékost."],
        ["Trend jelzők", "A játékosok helyezése melletti színes kis nyilak (+ / -) és számok itt is azt mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
        ["Helyezés alakulása diagram", "A lenyitott kártyában látható görbe mutatja, hogyan változott a játékos ranglistás helyezése fordulóról fordulóra. A piros pötty azt jelzi, hogy a játékos az adott fordulóban nem játszott."],
        ["Nézetváltó kapcsoló ('Extrák / Meccsek')", "A jobb felső sarokban található kapcsolóval szabályozhatod, hogy a játékosok kártyáját lenyitva milyen részleteket szeretnél látni:\n  - Extrák nézet: Ha ráböksz egy játékos nevére, a kártya lenyílik, és színes jelvényeken egyben látod a győzelmeket, a 170+ és 140+ dobásokat, valamint a magas (100+ és 70+) kiszállókat.\n  - Meccsek nézet: Ha átváltod a kapcsolót, a lenyíló kártya a játékos teljes mérkőzéstörténetét mutatja meg: melyik fordulóban, ki ellen játszott, mi lett a pontos legarány, és mennyi volt az azon a meccsen dobott egyéni átlaga."],
        ["Pontozási rendszer", "Az egyéni ranglista pontszámai az alábbi teljesítményekből adódnak össze:\n  - Győzelem: Minden megnyert egyéni bajnoki mérkőzésért 1 pont jár.\n  - 170+ dobás: 2 pont/db\n  - 100+ kiszálló: 2 pont/db\n  - 140+ dobás: 1 pont/db\n  - 70+ kiszálló: 1 pont/db"]
      ]
    },
    {
      title: "7. Rekordok",
      intro: "A Rekordok menüpontban a liga eddigi legkiemelkedőbb teljesítményeit böngészheted. A felületen a legmagasabb átlagoktól kezdve a legtöbb extrát dobó játékosokig és csapatokig mindent megtalálsz.",
      bullets: [
        ["Egyéni és Csapat fülek", "A képernyő tetején található kapcsolókkal pillanatok alatt válthatsz a játékosok ('Egyéni') és a csapatok ('Csapat') összesített csúcsai között."],
        ["Játékos keresése", "Az 'Egyéni' fülön a típusválasztó alatti keresőmezőben gyorsan rákereshetsz név szerint bármelyik játékosra. A kiválasztott játékosnál egy részletes összesítő kártya jelenik meg."],
        ["Kategóriák szűrése", "A lenyíló menü (alapértelmezetten 'Legtöbb győzelem') segítségével kiválaszthatod, melyik rekordtípust szeretnéd megtekinteni. A súlyozott győzelmi arány (Bayes-i átlag) egy igazságosabb rangsor, amely a győzelmi arány mellett a lejátszott meccsek számát is értékeli. Így a tartósan stabil teljesítmény megelőzhet egy kevés meccsből álló hibátlan mérleget. A 'Csapat' fülre váltva a lista automatikusan a csapatszintű rekordokra (pl. Legjobb párosok, csapat extrák) szűkül."],
        ["Részletes adatok (Lenyíló kártyák)", "Ha rákoppintasz egy játékos vagy egy csapat kártyájára, az lenyílik, és pontosan megmutatja, hogy az adott rekordot melyik fordulóban és ki ellen szerezték."],
        ["Csapaton belüli bontás", "Ha a 'Csapat' fülön nyitsz le egy kártyát, a forduló és az ellenfél mellett egy részletes lista is megjelenik, amely megmutatja, hogy a csapat extra teljesítményét mely játékosok, fejenként hány darabbal dobták össze."],
        ["Trend jelzők", "A helyezések melletti kis színes nyilak (+ / -) mutatják, hogy az adott játékos vagy csapat javított, rontott, vagy tartja a pozícióját az előző fordulóhoz képest."]
      ]
    },
    {
      title: "8. Összecsapás (VS)",
      intro: "Az alábbi modulban két csapat erejét mérheted össze head-to-head alapon.",
      bullets: [
        ["Csapatválasztás", "A képernyő tetején található két választógomb segítségével választhatod ki a hazai és a vendég csapatot."],
        ["Csapatszintű adatok", "A választók alatt egy központi kártyán láthatod a csapatok legfontosabb mutatóit:\n  - Helyezés és Bajnoki Pontok: Hol állnak a tabellán és hány pontot gyűjtöttek eddig.\n  - Csapatátlag: A csapat összes játékosának eddigi dobóátlaga.\n  - Forma: Az utolsó 5 mérkőzés eredménye (GY-D-V) színes jelölésekkel, hogy lásd, ki érkezik jobb passzban az összecsapásra."],
        ["Játékosok összehasonlítása", "A csapatadatok alatt két oszlopban jelennek meg a kerettagok a hivatalos ranglistás helyezésük szerint. Minden játékos kártyáján látható a helyezése, a pontjai, az extra teljesítménye és a pontos átlaga."],
        ["Mire jó ez?", "Segít összeállítani a saját csapatod taktikáját, vagy megtippelni, hogy az ellenfél melyik játékosa jelentheti a legnagyobb veszélyt a következő fordulóban."]
      ]
    },
    {
      title: "9. Rájátszás",
      intro: "Az alapszakasz lezárultával a bajnokság a rájátszással folytatódik. A rendszer az alapszakasz végeredménye és a megadott beállítások alapján automatikusan két ágra bontja a mezőnyt, és egy új tabellát hoz létre.",
      bullets: [
        ["Ágak kialakítása (Felső ág és Alsó ág)", "  - Kiesők kezelése: A Beállításokban megadott számú utolsó helyezett csapat a rájátszásban már nem vesz részt, kiesnek a további küzdelmekből.\n  - Elosztás elve: A versenyben maradt csapatokat a rendszer megfelezi az alapszakaszban elért helyezésük alapján. A mezőny első fele a Felső ágra, a második fele pedig az Alsó ágra kerül.\n  - Páratlan továbbjutó: Ha a versenyben maradt csapatok száma páratlan (pl. 7 csapat), a plusz egy csapat a Felső ágra kerül (tehát 4 csapat a Felső ágon, 3 pedig az Alsó ágon folytatja)."],
        ["Rájátszás indítása és pontozási módok", "A rájátszás indításakor négy pontozási elv közül választhatsz:\n  - Összes pontátvitel (szett/leg is): A csapatok minden eddig megszerzett bajnoki pontját, győzelmét, valamint a teljes szett- és legkülönbségét magukkal viszik.\n  - Csak pontátvitel: A csapatok megtartják az alapszakaszban szerzett pontjaikat, viszont a szett- és legarányok, valamint a mérkőzésszámok nullázódnak.\n  - Bónusz pontrendszer: Minden csapat 0 pontról indul, kivéve az alapszakasz dobogósait: az 1. helyezett 3, a 2. helyezett 2, a 3. helyezett pedig 1 bónuszpontot kap indulásként.\n  - Tiszta lappal: Teljes nullázás, minden csapat 0 pontról és 0-s arányokkal kezdi a rájátszást."]
      ]
    },
    {
      title: "10. Darts Számláló",
      intro: "A programba épített 501-es Darts Számlálóval önálló gyakorló- vagy baráti meccseket is könnyedén vezethetsz, függetlenül a bajnoki fordulóktól.",
      bullets: [
        ["Elérés", "A Kezdőlapon található nagy Darts Számláló gombbal indíthatod el (a Beállításokban ki- és bekapcsolható, ha nincs rá szükséged)."],
        ["Statisztikák", "A számláló játék közben számolja a 3 nyilas átlagot, a magas dobásokat (140+, 170+) és a kiszállókat is."]
      ]
    },
    {
      title: "11. Beállítások és Eszközök",
      intro: "A jobb felső sarokban található fogaskerék ikonra koppintva érheted el az alkalmazás frissítési, megjelenési és adminisztrációs felületeit.",
      bullets: [
        ["Adatok frissítése", "Újratölti a legfrissebb mérkőzésadatokat és élő eredményeket a szerverről."],
        ["Program frissítése", "Törli a böngésző gyorsítótárát és betölti az alkalmazás legújabb verzióját."],
        ["Szezon váltása", "Itt válthatsz a korábbi és az aktuális szezonok között."],
        ["Beállítások – Megjelenés", "Három színvilág közül választhatsz: Alap (zöld-narancs), Sötét és Világos (Neumorph).\n Itt tudod ki- és bekapcsolni a Kezdőlapon megjelenő Darts számláló gombot, valamint az aktuális szezon mérkőzésátlagainak megjelenítését is."],
        ["Beállítások – Liga adatok", "Megadhatod a csapatok, fordulók és kiesők számát, valamint a Kiemelt játékost vagy csapatot. A kiemelt név minden listában (Tabella, Ranglista, Rekordok) színes kerettel jelenik meg, és a Kezdőlapon saját statisztikai kártyát kap. Ezek a beállítások csak a saját készülékedre vonatkoznak."],
        ["Beállítások – Eszközök (Adatjavító és Excel exportálása)", "A Beállítások ablak alján találod a két haladó eszközt:\n  - Adatjavító: Lehetőséget ad az esetleges hibás meccseredmények vagy átlagok korrigálására és a javítások Excelbe történő exportálására.\n  - Excel exportálása: Teljes, részletes statisztikai mentést készít .xlsx formátumban, amelyet archiválhatsz vagy továbbküldhetsz."],
        ["Rájátszás törlése", "Csak aktív rájátszás esetén jelenik meg a menüben. Egyetlen gombnyomással visszaállíthatod a tabellát az alapszakasz eredeti, lezárás előtti állapotára."]
      ]
    }
  ];

  const bodyHtml = `
    <div class="help-intro-txt">Ez a leírás segít neked eligazodni az alkalmazás funkciói között, illetve a pontos szabályokról.</div>
    ${sections.map(sec => {
      const bulletsHtml = (sec.bullets || []).map(([bTitle, bDesc]) => {
        const rawStr = String(bDesc || "");
        const firstBreak = rawStr.indexOf("\n");
        if (firstBreak === -1) {
          return `
            <div class="help-bullet-item">
              <div><span class="help-bullet-title">• ${esc(bTitle)}:</span> ${esc(rawStr)}</div>
            </div>
          `;
        }
        const mainPart = rawStr.slice(0, firstBreak).trim();
        const subPart = rawStr.slice(firstBreak + 1).trim();
        return `
          <div class="help-bullet-item">
            <div><span class="help-bullet-title">• ${esc(bTitle)}:</span> ${esc(mainPart)}</div>
            <div class="help-sub-lines">${esc(subPart)}</div>
          </div>
        `;
      }).join("");

      return `
        <div class="help-acc">
          <div class="help-acc-head">
            <span>${esc(sec.title)}</span>
            <span class="help-acc-arrow">▾</span>
          </div>
          <div class="help-acc-body">
            <div class="help-intro-txt">${esc(sec.intro)}</div>${bulletsHtml}
          </div>
        </div>
      `;
    }).join("")}
  `;

  openModal("Felhasználói Kézikönyv", bodyHtml);

  document.querySelectorAll(".help-acc-head").forEach(head => {
    head.addEventListener("click", () => {
      const box = head.closest(".help-acc");
      if (!box) return;
      box.classList.toggle("open");
      const isNowOpen = box.classList.contains("open");
      const arrow = head.querySelector(".help-acc-arrow");
      if (arrow) arrow.textContent = isNowOpen ? "▴" : "▾";
    });
  });
}
