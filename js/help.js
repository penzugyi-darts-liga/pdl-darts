function openHelpModal() {
  const sections = [
    {
      title: "Kezdőlap",
      intro: "Az alkalmazás indításakor a Kezdőlap fogad, amely egy gyors áttekintést ad a liga legfrissebb eseményeiről és a saját teljesítményedről (beállítástól függően).",
      bullets: [
        ["Gyorsmenü", "A képernyő tetején található négy gombbal (Tabella, Ranglista, Fordulók, Menü) azonnal a legfontosabb felületekre ugorhatsz."],
        ["Személyes statisztikák", "Ha a 'Liga Beállításokban' megadtad a saját nevedet vagy csapatodat, itt megjelenik a dedikált kártyád. Ezen láthatod az aktuális helyezésed, az átlagodat, valamint az utolsó 5 meccsed formáját. A kártyára bökve a megfelelő lista nyílik meg."],
        ["A Hét Játékosai", "Ez a szekció mindig az utolsóként lejátszott forduló legkiemelkedőbb egyéni teljesítményeket mutatja meg. Úgymint a legmagasabb meccsátlagot, a legtöbb szerzett extra pontot, a legtöbb 140+ dobást és a legtöbb 100 feletti kiszállót."],
        ["Liga Legjobbjai (Top 3)", "Folyamatosan követheted az eddigi szezon összesített egyéni pontversenyének dobogósait. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."],
        ["Csapattársak rangsora", "Ebben a szekcióban a kiválasztott játékos csapatán belüli csapattársak aktuális teljesítményét és belső helyezését követheted nyomon. A felületen megtekintheted a kerettagok összesített egyéni pontszámait, valamint a lejátszott mérkőzéseik pontos legarányait és különbségeit. Ha ráböksz, rögtön a teljes Egyéni Ranglista nyílik meg."]
      ]
    },
    {
      title: "1. Szezon váltása (Archívum)",
      intro: "A Szezon váltása funkció lehetővé teszi, hogy a bajnokság korábbi és aktuális évadjainak adatait bármikor elérd és áttekintsd anélkül, hogy a korábbi évek eredményei elvesznének.",
      bullets: [
        ["Évjáratok közötti váltás", "A jobb felső fogaskerék menüben a 'Szezon váltása' lehetőségre koppintva felugrik az elérhető bajnoki évek listája, ahol egyszerűen rábökhetsz a megtekinteni kívánt évre."],
        ["Azonnali adatfrissülés", "A kiválasztást követően az alkalmazás automatikusan újratölti az adatokat a háttérben. A Tabella, az Egyéni Ranglista, a Rekordok és a Fordulók azonnal az adott év eredményeihez igazodnak."],
        ["Megőrzött évek", "A lezárult szezonok nem törlődnek, archívumként bármikor visszanézhetők a korábbi fordulók végeredményei, az akkori dobóátlagok és az egyéni dicsőséglista."],
        ["Központi vezérlés", "Az éppen aktuális szezont a rendszer a háttérben automatikusan kezeli, így új év kezdetekor az alkalmazás újratelepítése nélkül is rögtön a legfrissebb bajnokság fogadja a játékosokat."]
      ]
    },
    {
      title: "2. Fordulók",
      intro: "A Fordulók menüpontban követheted nyomon a bajnokság teljes, hivatalos menetrendjét. Ez a felület arra szolgál, hogy előre lásd az idény alakulását és felkészülj a közelgő fordulókra.",
      bullets: [
        ["Párosítások", "A rendszer fordulókra bontva, átláthatóan listázza az összes mérkőzést, egyértelműen jelölve a hazai és a vendég csapatokat."],
        ["Dátumok", "Minden forduló kártyájánál pontosan láthatod a mérkőzések kitűzött dátumát, így sosem maradsz le egyetlen összecsapásról sem."],
        ["Szabadnaposok", "Mivel a ligában (a beállításoktól függően) páratlan számú csapat is indulhat, a menetrendből az is rögtön kiderül, hogy az adott játéknapon éppen melyik csapat pihenőnapos."],
        ["Átlátható nézet", "A képernyő tetején található fülek (\"Aktuális\" és \"Véget ért\") segítségével különválasztva böngészheted a még hátralévő és a már lezárult fordulókat."],
        ["Tervezhetőség", "A görgethető listában nemcsak az aktuális vagy a múltbéli, hanem a jövőbeli párosításokat is végigböngészheted a szezon legvégéig."]
      ]
    },
    {
      title: "3. Mérkőzések",
      intro: "A Mérkőzések menüpontban találod a már lejátszott fordulók hivatalos eredményeit. Itt tudod visszanézni a korábbi összecsapások minden apró részletét:",
      bullets: [
        ["Végeredmények", "A kártyákon láthatod a hazai és a vendég csapatok közötti pontos végeredményt (a megnyert szettek arányát)."],
        ["Részletes jegyzőkönyvek", "Ha rákoppintasz egy mérkőzésre, a kártya lenyílik, és megmutatja a csapatok tagjai közötti párosításokat, valamint azok pontos legarányait (pl. 2:1)."],
        ["Meccsátlagok", "Az egyéni összecsapások mellett a rendszer megjeleníti mindkét játékos adott mérkőzésen nyújtott dobóátlagát is."]
      ]
    },
    {
      title: "4. Csapat Tabella",
      intro: "A Csapat Tabella menüpontban a bajnokságban résztvevő csapatok aktuális rangsorát követheted nyomon. Lista a megszerzett pontok, majd a szett- és legkülönbségek alapján áll fel.",
      bullets: [
        ["Helyezések", "A tabella automatikusan felosztja a mezőnyt Felsőházra, Alsóházra, és külön jelöli a kieső helyen álló csapatot a liga beállításainak megfelelően."],
        ["Trend jelzők", "A csapatok helyezése melletti színes kis nyilak (+ / -) mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
        ["Nézetváltó kapcsolók", "A jobb felső sarokban található kapcsolókkal szabhatod testre, hogy milyen információkat szeretnél látni:\n  - Alap / Részletes kapcsoló:\n      Alap nézet: Hagyományos táblázatos formát mutatja: Mérkőzés (M), Győzelem (GY), Döntetlen (D), Vereség (V), Szettkülönbség (SZ), Legkülönbség (L) és Pont (P). Ha itt ráböksz egy csapatra, a lenyíló fülön a csapat teljes mérkőzéstörténetét (eddigi meccsek és eredmények) láthatod.\n      Részletes nézet: Egy bővített, nagyobb kártyás megjelenítést ad a legfontosabb statisztikákkal. Ha ebben a nézetben koppintasz a csapatra, a lenyíló fülön a játékoskeret (csapattagok listája) jelenik meg.\n  - Aktuális / Alapszakasz kapcsoló (csak rájátszás idején): Ha a szezon végén elindítod a rájátszást, megjelenik ez a plusz kapcsoló. Ezzel bármikor egy kattintással visszanézheted a lezárt alapszakasz végeredményét, vagy visszaválthatsz az éppen zajló rájátszás aktuális tabellájára."],
        ["Pontozási rendszer", "Minden megnyert bajnoki mérkőzésért 2 pont, a döntetlenért pedig 1 pont jár a csapatoknak. A vesztesek nem kapnak pontot."]
      ]
    },
    {
      title: "5. Egyéni Ranglista",
      intro: "Az Egyéni Ranglista menüpontban követheted a játékosok formáját és egyéni teljesítményét. Lista a pontozási rendszer alapján szerzett pontok, a legkülönbség, majd a dobóátlag alapján áll fel.",
      bullets: [
        ["Kategóriák (Szűrés)", "A képernyő tetején található fülekkel (\"Férfi\", \"Női\", \"Összes\") könnyedén szűrheted a listát. Így egyetlen gombnyomással megtekintheted a teljes mezőnyt, vagy külön-külön elemezheted a férfi és a női játékosok rangsorát. \"Névsor\" pedig az eddig játszott játékosok listáját mutatja."],
        ["Trend jelzők", "A játékosok helyezése melletti színes kis nyilak (+ / -) és számok itt is azt mutatják, hogyan változott a pozíciójuk az előző fordulóhoz képest."],
        ["Helyezés alakulása diagram", "A lenyitott kártyában látható görbe mutatja, hogyan változott a játékos ranglistás helyezése fordulóról fordulóra. A piros pötty azt jelzi, hogy a játékos az adott fordulóban nem játszott."],
        ["Nézetváltó kapcsoló (\"Extrák / Meccsek\")", "A jobb felső sarokban található kapcsolóval szabályozhatod, hogy a játékosok kártyáját lenyitva (rákoppintva) milyen részleteket szeretnél látni:\n  - Extrák nézet: Ha ráböksz egy játékos nevére, a kártya lenyílik, és színes jelvényeken, egyben látod a játékos eddigi extra teljesítményeinek darabszámát: a győzelmeket, a 170+ és 140+ dobásokat, valamint a magas (100+ és 70+) kiszállókat.\n  - Meccsek nézet: Ha átváltod a kapcsolót, a lenyíló kártya a fenti jelvények helyett a játékos teljes mérkőzéstörténetét mutatja meg. Listázva, egymás alatt látszik, hogy melyik fordulóban, ki ellen játszott, mi lett a pontos legarány, és mennyi volt az azon a konkrét meccsen dobott egyéni átlaga."],
        ["Pontozási rendszer", "Az egyéni ranglista pontszámai az alábbi teljesítményekből adódnak össze:\n  - Győzelem: Minden megnyert egyéni bajnoki mérkőzésért 1 pont jár.\n  - 170+ dobás:   2 pont/db\n  - 100+ kiszálló: 2 pont/db\n  - 140+ dobás:   1 pont/db\n  - 70+ kiszálló:   1 pont/db"]
      ]
    },
    {
      title: "6. Rekordok",
      intro: "A Rekordok menüpontban a liga eddigi legkiemelkedőbb teljesítményeit böngészheted. A felületen a legmagasabb átlagoktól kezdve a legtöbb extrát dobó játékosokig és csapatokig mindent megtalálsz.",
      bullets: [
        ["Egyéni és Csapat fülek", "A képernyő tetején található kapcsolókkal pillanatok alatt válthatsz a játékosok (\"Egyéni\") és a csapatok (\"Csapat\") összesített csúcsai között."],
        ["Kereső funkció (Nagyító ikon)", "Az \"Egyéni\" fülön a jobb felső sarokban lévő nagyítóra bökve gyorsan rákereshetsz név szerint bármelyik játékosra. A kiválasztott játékosnál egy egyedi, részletes összesítő kártya, valamint az eddigi összes mérkőzésének története jelenik meg egy helyen."],
        ["Kategóriák szűrése", "A lenyíló menü (alapértelmezetten \"Legtöbb győzelem\") segítségével kiválaszthatod, melyik rekordtípust szeretned megtekinteni. A súlyozott győzelmi arány (Bayes-i átlag) egy igazságosabb rangsor, amely a győzelmi arány mellett a lejátszott meccsek számát is értékeli. Így a tartósan stabil teljesítmény megelőzhet egy kevés meccsből álló hibátlan mérleget. Egyéni nézetben listázhatod a legtöbb extra dobást (170+, 140+), a magas kiszállókat (DO 100+, DO 70+), valamint az abszolút és a legmagasabb meccsátlagokat is.\n A \"Csapat\" fülre váltva a lenyíló menü automatikusan a csapatszintű extrákra szűkül."],
        ["Részletes adatok (Lenyíló kártyák)", "Nemcsak a számszerű végeredményt látod! Ha rákoppintasz egy játékos vagy egy csapat kártyájára, az lenyílik, és pontosan megmutatja, hogy az adott rekordot melyik fordulóban és ki ellen szerezték."],
        ["Csapaton belüli bontás", "Ha a \"Csapat\" fülön nyitsz le egy kártyát, a forduló és az ellenfél mellett egy részletes lista is megjelenik, amely pontosan megmutatja, hogy a csapat extra teljesítményét mely játékosok, és fejenként hány darabbal dobták össze."],
        ["Trend jelzők", "A helyezések melletti kis színes nyilak (+ / -) mutatják, hogy az adott játékos vagy csapat javított, rontott, vagy tartja a pozícióját a ranglistán az előző fordulóhoz képest."]
      ]
    },
    {
      title: "7. Összecsapás (VS)",
      intro: "Az alábbi modulban két csapat erejét mérheted össze head-to-head alapon.",
      bullets: [
        ["Csapatválasztás", "A képernyő tetején található két legördülő menü segítségével választhatod ki a hazai és a vendég csapatot. Alapértelmezés szerint a mezők üresek, hogy te dönthesd el, kit szeretnél elemezni."],
        ["Csapatszintű adatok", "A választók alatt egy központi kártyán láthatod a csapatok legfontosabb mutatóit:\n  - Helyezés és Bajnoki Pontok: Hol állnak a tabellán és hány pontot gyűjtöttek eddig.\n  - Csapatátlag: A csapat összes játékosának eddigi dobóátlaga.\n  - Forma: Az utolsó 5 mérkőzés eredménye (GY-D-V) színes jelölésekkel, hogy lásd, ki érkezik jobb passzban az összecsapásra."],
        ["Játékosok összehasonlítása", "A csapatadatok alatt két oszlopban jelennek meg a kerettagok a hivatalos ranglistás helyezésük szerint. Minden játékos kártyáján látható a helyezése, a győzelmeiért járó pontjai, az extra teljesítménye (170+, 140+, magas kiszállók) és a pontos meccsátlaga."],
        ["Mire jó ez?", "Segít összeállítani a saját csapatod taktikáját, vagy megtippelni, hogy az ellenfél melyik játékosa jelentheti a legnagyobb veszélyt a következő fordulóban."]
      ]
    },
    {
      title: "8. Rájátszás",
      intro: "Az alapszakasz lezárultával a bajnokság a rájátszással folytatódik. A rendszer az alapszakasz végeredménye és a megadott beállítások alapján automatikusan két ágra bontja a mezőnyt, és egy új tabellát hoz létre.",
      bullets: [
        ["Ágak kialakítása (Felsőház és Alsóház)", "  - Kiesők kezelése: A Liga Beállításokban megadott számu helyezett csapat a rájátszásban már nem vesz részt, kiesnek a további küzdelmekből.\n  - Elosztás elve: A versenyben maradt csapatokat a rendszer megfelezi az alapszakaszban elért helyezésük alapján. A mezőny első fele a Felsőházba (ők küzdenek a bajnoki címért), a második fele pedig az Alsóházba kerül.\n  - Páratlan továbbjutó: Ha a versenyben maradt csapatok száma páratlan (pl. 7 csapat), a rendszer matematikailag a Felsőházat részesíti előnyben. Ilyenkor a Felsőházba kerül a plusz egy csapat (tehát 4 csapat megy a Felsőházba, 3 pedig az Alsóházba)."],
        ["Rájátszás indítása és pontozási módok", "Amikor a főmenüben a \"Rájátszás indítása\" gombra koppintva lezárod az alapszakaszt, a rendszer megkérdezi, hogy milyen pontozási elvvel induljon az új szakasz. Négy lehetőség közül választhatsz:\n  - Összes pontátvitel (szett/leg is): A csapatok minden eddig megszerzett bajnoki pontját, győzelmét, valamint a teljes szett- és legkülönbségét magukkal viszik.\n  - Csak pontátvitel: A csapatok megtartják az alapszakaszban szerzett pontjaikat, viszont a szett- és legarányok, valamint a mérkőzésszámok nullázódnak.\n  - Bónusz pontrendszer: A rájátszást minden csapat 0 pontról és 0-s arányokkal kezdi, kivéve az alapszakasz dobogósait: az 1. helyezett 3 bónuszpontot, a 2. helyezett 2 bónuszpontot, a 3. helyezett pedig 1 bónuszpontot kap indulásként jutalmul.\n  - Tiszta lappal: Teljes nullázás. A Felsőház és az Alsóház minden csapata egyaránt 0 pontról, 0-s szett- és legaránnyal kezdi meg a rájátszást, így mindenki azonos esélyekkel indul a saját ágán."]
      ]
    },
    {
      title: "9. Beállítások",
      intro: "A jobb felső sarokban található fogaskerék ikonra koppintva érheted el az alkalmazás adminisztrációs és technikai felületét. Itt kezelheted a liga alapvető szabályait, a vizuális megjelenést és a háttéradatokat.",
      bullets: [
        ["Adatok frissítése", "Ennek a funkciónak a segítségével újratöltheted a legfrissebb mérkőzésadatokat a szerverről."],
        ["Szezon váltása", "Itt választhatsz a korábbi vagy aktuális szezonok archívumai között. A kiválasztott évre kattintva a rendszer azonnal betölti az adott bajnokság adatait."],
        ["Liga Beállítások", "Itt szabhatod testre a bajnokság alapvető paramétereit. Megadhatod a bajnokságban résztvevő csapatok pontos számát, és beállíthatod, hogy a szezon végén hány csapat számítson kiesőnek. A beállítások csak a saját eszközödön jelennek meg, más eszközökre nincs hatással."],
        ["Kiemelt játékos vagy csapat", "Ezzel a funkcióval személyre szabhatod az alkalmazást. A kiválasztott nevet követően az összes felületen (Csapat Tabella, Egyéni Ranglista, Rekordok) színes kerettel fogja automatikusan kiemelni a kártyát. Ha csapat nevet adsz meg, akkor a csapatban játszó játékosok nevei is kiemelésre kerülnek, így a listákat görgetve azonnal megtalálod a fontos statisztikákat."],
        ["Offline mód", "Az alkalmazás képes internetkapcsolat nélkül is működni. Minden sikeres adatletöltés után a rendszer elmenti a legfrissebb állapotot. Ha nincs internet elérés, az applikáció automatikusan ezeket a mentett adatokat tölti be, így a tabella és a statisztikák bárhol, bármikor elérhetőek maradnak."],
        ["Adatjavító", "Lehetőséged van az esetleges hibás adatok korrigálására. Ennek használatával biztosíthatod, hogy a statisztikák és a rekordok mindig pontosak legyenek. (Excel exportálása lehetőséggel elküldöd egy adott szerverre és ott kerül manuális javításra)"],
        ["Rájátszás törlése (Visszaállítás)", "HA az alapszakasz lezárása után elindítottad a rájátszást, de valamilyen okból vissza szeretnéd állítani (például rossz pont továbbviteli módot választottál, vagy csak véletlenül indítottad el), itt egyetlen gombnyomással törölheted azt. A funkció visszavonja a rájátszás beállításait, és visszaállítja a tabellát az alapszakasz eredeti, lezárás előtti állapotára."],
        ["Excel exportálása", "Készíthetsz egy teljes, részletes statisztikai mentést .xlsx (Excel) formátumban, amelyet továbbküldhetsz vagy archiválhatsz."],
        ["Felület (Témaválasztó)", "Itt válthatsz az alkalmazás különböző színvilágai között (Alap, Pasztell kék, Bézs, Éjszakai, Neumorph), hogy megtaláld a számodra leginkább szemkímélő vagy legesztétikusabb megjelenést.\n A 'Neumorph' stílus modern, térhatású dizájnt kölcsönöz a felületnek, amely különösen jól érvényesül nappali fényviszonyok mellett.\n Továbbá itt aktíválhatod a programba integrált Darts számláló megjelenítését is."]
      ]
    }
  ];

  const bodyHtml = `
    <div class="help-intro-txt">Ez a leírás segít neked eligazodni az alkalmazás funkciói között illetve a pontos szabályokról.</div>
    ${sections.map(sec => {
      const bulletsHtml = (sec.bullets || []).map(([bTitle, bDesc]) => {
        const rawStr = String(bDesc || "");
        const firstBreak = rawStr.indexOf("\n");
        if (firstBreak === -1) {
          return `
            <div class="help-bullet-item">
              <div><span class="help-bullet-title">• ${esc(bTitle)}:</span>${esc(rawStr)}</div>
            </div>
          `;
        }
        const mainPart = rawStr.slice(0, firstBreak).trim();
        const subPart = rawStr.slice(firstBreak + 1).trim();
        return `
          <div class="help-bullet-item">
            <div><span class="help-bullet-title">• ${esc(bTitle)}:</span>${esc(mainPart)}</div>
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
