# Model danych (Firestore)

Firestore to baza dokumentowa: **kolekcje** zawierają **dokumenty** (coś jak obiekty JSON). Wszystkie nasze dane leżą pod jednym „gospodarstwem domowym”, do którego należymy oboje — dzięki temu reguły bezpieczeństwa są proste: dostęp mają tylko członkowie gospodarstwa.

```
gospodarstwa/{gospodarstwoId}
  ├─ produkty/{produktId}
  ├─ przepisy/{przepisId}
  ├─ plan/{wpisId}
  └─ listy/{listaId}
       └─ pozycje/{pozycjaId}
```

## gospodarstwa/{gospodarstwoId}

```json
{
  "nazwa": "Dom",
  "czlonkowie": ["<uid moje>", "<uid partnerki>"],
  "osoby": { "<uid moje>": "Ja", "<uid partnerki>": "Partnerka" },
  "domyslneOsoby": { "sniadanie": 2, "obiad": 2, "kolacja": 1, "przekaska": 1 },
  "cele": { "<uid moje>": { "kcal": 2400, "bialko": 150, "tluszcz": 80, "wegle": 260 } },
  "kolory": { "<uid moje>": "niebieski", "<uid partnerki>": "pomaranczowy" },
  "widokPlanu": { "<uid moje>": "ja" },
  "sklep": {
    "nazwa": "Lidl",
    "sekcje": [
      { "id": "pieczywo", "nazwa": "Pieczywo" },
      { "id": "owoce-warzywa", "nazwa": "Owoce i warzywa" }
    ]
  }
}
```
- `sklep.sekcje` — kolejność w tablicy = kolejność trasy przez sklep. Źródło: `dane-startowe/sklep.json`.
- `cele` — cele dzienne każdej osoby (kcal, makro w gramach) do pasków postępu na planie; ustawiane w „Więcej → Cele dzienne”. Puste pole = `null` (bez paska).
- `kolory` — kolor każdej osoby na planie (id z `PERSON_COLORS` w `src/lib/plan.js`); każdy wybiera swój w „Więcej → Personalizacja”. Brak wpisu = po kolei niebieski i pomarańczowy.
- `widokPlanu` — który widok planu osoba widzi na start: `ja` (swój) albo `wszyscy` (oboje, domyślnie). Ustawiane w Personalizacji.
- `osoby` — imię na planie: przy pierwszym logowaniu z konta Google, potem można je zmienić w Personalizacji (logowanie go nie nadpisuje).
- Motyw (jasny/ciemny/jak w telefonie) nie jest w bazie — zapisuje się w pamięci przeglądarki na każdym urządzeniu (`src/lib/motyw.js`).

## produkty/{produktId}

```json
{
  "nazwa": "Ser feta",
  "sekcja": "nabial",
  "kategoria": "nabial",
  "wDomu": false,
  "opakowanie": { "rodzaj": "puszka", "ilosc": 400, "jednostka": "g" },
  "niepotwierdzone": false
}
```
- `produktId` — czytelny, np. `feta`, `pieczarki` (małe litery, bez polskich znaków, myślniki).
- `sekcja` — id sekcji sklepu (sortowanie według trasy).
- `kategoria` — do sortowania tematycznego. Dozwolone: `pieczywo`, `warzywa-owoce`, `nabial`, `mieso-ryby`, `wedliny`, `suche` (makaron, ryż, mąka…), `puszki-sloiki`, `tluszcze-przyprawy`, `mrozonki`, `napoje-przekaski`, `chemia`, `inne`.
- `wDomu` — zwykle mam w domu → dopisek „masz w domu?” na liście.
- `opakowanie` — opcjonalne: w czym produkt jest sprzedawany (`rodzaj`: puszka, sloik, opakowanie, butelka, karton, kubek, paczka) i ile w nim jest. Lista pokazuje wtedy liczbę opakowań zaokrągloną w górę („6 puszek”, pod spodem „2100 g”). Działa tylko, gdy `jednostka` zgadza się z jednostką w przepisach; liczone na żywo z produktu (uzupełnienie w sklepie od razu zmienia listę). Brak / `null` = same gramy.
- `niepotwierdzone` — miejsce w sklepie zgadywane.
- `niekupowany` (opcjonalne, `true`) — składnik przepisu, którego nie kupujemy (np. woda); nie trafia na listę.
- Produkt jest ogólny (np. „Ser feta”), bez marki — markę z Fitatu pamięta składnik przepisu (`nazwaFitatu`).
- Produkt ma we wszystkich przepisach **tę samą jednostkę** (np. jaja zawsze `szt`, olej zawsze `ml`) — inaczej pozycje nie zsumują się na liście.

## przepisy/{przepisId}

```json
{
  "nazwa": "Makaron z gorgonzolą",
  "skrot": "makaron",
  "porcje": 4,
  "posilki": ["obiad", "kolacja"],
  "doPracy": true,
  "emoji": "🍲",
  "naPorcje": { "kcal": 650, "bialko": 25, "tluszcz": 30, "wegle": 70 },
  "skladniki": [
    { "produktId": "gorgonzola", "ilosc": 200, "jednostka": "g", "nazwaFitatu": "Gorgonzola piccante Lidl" }
  ],
  "dlaKogo": "wspolne",
  "zrodlo": "fitatu"
}
```
- Składniki są **wewnątrz** dokumentu przepisu (w Firestore to normalne — przepis czyta się jednym zapytaniem).
- `skrot` — krótka nazwa dania pokazywana pod produktem na liście.
- `posilki` — do jakich posiłków pasuje danie (`sniadanie`, `obiad`, `kolacja`, `przekaska`; można kilka). Filtr w zakładce Przepisy i przy wyborze dania w planie. Brak pola / pusta tablica = „bez rodzaju”.
- `doPracy` — danie nadaje się do zjedzenia w pracy (cecha dania, nie pora dnia — może być śniadaniem, obiadem albo kolacją). Przycisk „Do pracy” w filtrze. Nie zmienia wierszy planu.
- `emoji` — ikona dania na planie (opcjonalna). Brak = zgadywana z nazwy przepisu albo rodzaju posiłku (`recipeEmoji` w `src/lib/plan.js`).
- `jednostka`: `g`, `ml`, `szt`, `opak`.
- `nazwaFitatu` — oryginalna nazwa z Fitatu (do weryfikacji połączenia z produktem).
- `dlaKogo`: `wspolne` albo uid osoby.

## plan/{wpisId}

```json
{
  "data": "2026-12-07",
  "posilek": "obiad",
  "przepisId": "schab-kapusta",
  "osoby": 2,
  "doZakupow": true,
  "kupione": false,
  "listaId": null,
  "dlaKogo": "wspolne"
}
```
- `posilek`: `sniadanie`, `obiad`, `kolacja`, `przekaska`.
- `osoby` — ile porcji tego dnia (domyślnie z `domyslneOsoby`).
- Trzy stany zakupów (ikona na planie): `doZakupow: true` = w koszyku (czeka na „Utwórz listę”) → `listaId` = jest na tej liście → `kupione: true` = na liście odhaczono wszystkie składniki tego dania (✓).
- `listaId` ustawia utworzenie listy (lista bierze posiłki z `doZakupow: true` i `listaId: null`), więc ten sam posiłek nie trafi na drugą listę.
- `kupione` ustawia otwarta lista: po każdej zmianie odhaczeń wyrównuje posiłki ze swoim `listaId` (odznaczenie składnika cofa ✓). Dopasowanie po `zrodla[].przepisId` (starsze listy: po `skrot`).
- Zmiana dania albo liczby osób w posiłku z `listaId` (lista aktywna) poprawia jego listę jednym zapisem (`adjustListForEntry` w `src/lib/lista.js`): składniki starego dania znikają albo się zmniejszają, nowego dochodzą (do niekupionej pozycji tego produktu albo jako nowa pozycja), a gdy coś doszło — `kupione: false`. Już odhaczone pozycje zostają i liczą się na poczet nowego dania (do kupienia tylko różnica). Przy gotowaniu na kilka dni zmiana osób listy nie rusza (garnek kupuje się raz), a inne danie dochodzi jako zwykły posiłek.
- `gotowanieId` (opcjonalne) — wspólne dla wpisów dodanych naraz „na kilka dni z rzędu” (jedno gotowanie, np. chili na 3 kolacje). Wpisy bez tego pola to pojedyncze posiłki.
- `porcjeGotowania` (tylko z `gotowanieId`) — ile porcji ugotujemy: cały przepis (`przepis.porcje`), a gdy zjemy więcej — tyle, ile zjemy. Reszta (np. 2 porcje chili) zostaje, np. do zamrażarki.
- Zaznaczenie `doZakupow` przy gotowaniu zmienia się naraz dla wszystkich jego wpisów.

## listy/{listaId}

```json
{
  "nazwa": "Zakupy pon–śr",
  "utworzono": "<timestamp>",
  "status": "aktywna",
  "sortowanie": "trasa"
}
```
- `status`: `aktywna` / `zakonczona`.
- `sortowanie`: `trasa` (sekcje sklepu) / `tematycznie` (kategorie) / `przepisy` (grupa na danie, według `zrodla[].skrot`; produkt z kilku dań jest w każdej grupie z ilością dla tego dania). Wspólne dla obu telefonów.

## listy/{listaId}/pozycje/{pozycjaId}

```json
{
  "produktId": "pieczarki",
  "nazwa": "Pieczarki",
  "ilosc": 750,
  "jednostka": "g",
  "zrodla": [ { "przepisId": "abc", "skrot": "jajka", "ilosc": 250 }, { "przepisId": "def", "skrot": "dodatkowo", "ilosc": 500 } ],
  "sekcja": "owoce-warzywa",
  "kategoria": "warzywa-owoce",
  "kupione": false,
  "kupilKto": null,
  "reczna": false
}
```
- **Każda pozycja to osobny dokument** — dzięki temu, gdy oboje odhaczamy różne rzeczy w tej samej sekundzie, zapisy się nie nadpisują.
- `sekcja`, `kategoria` i `wDomu` skopiowane z produktu w chwili tworzenia listy (lista działa offline bez dodatkowych zapytań).
- `ilosc` zaokrąglona w górę do pełnych jednostek (0,5 główki czosnku → 1 szt.); `zrodla[].ilosc` z dokładnością do 0,1.
- `kupilKto` — uid osoby, która odhaczyła pozycję.
- `reczna: true` — pozycja dopisana ręcznie, spoza przepisów. Może nie mieć produktu (`produktId: null`, wtedy grupa „Inne”) ani ilości (`ilosc`, `jednostka`: `null`).
- `zrodla[].przepisId` — z jakiego przepisu jest ta część ilości (od 2026-12-14; starsze pozycje mają tylko `skrot`).
- Aktywnych (`status: aktywna`) może być kilka list naraz, np. na jutro i na piątek. Ten sam produkt na dwóch listach jest osobno na każdej. Utworzenie listy ustawia jej posiłkom w planie `listaId`.
- `nazwa` — podpowiedź z dat posiłków („Zakupy 19 gru”), do zmiany przy tworzeniu.
- Zakończenie listy z nieodhaczonymi pozycjami: „Dokupię później” przenosi je na inną aktywną listę (niekupiony ten sam `produktId` + `jednostka` → suma `ilosc` i połączone `zrodla`) albo na nową „Do dokupienia”; posiłkom, do których należą, zmienia `listaId` na tamtą listę, pozostałym ustawia `kupione: true`. „Zakończ bez nich” — pozycje zostają nieodhaczone na zakończonej liście, wszystkie jej posiłki `kupione: true`.
- Usunięcie listy kasuje ją z pozycjami; jej posiłki dostają `listaId: null`, `kupione: false` (wracają do koszyka, bo `doZakupow` zostaje `true`).

## Reguły bezpieczeństwa (zasada)

Czytać i zapisywać `gospodarstwa/{id}` i wszystko pod spodem może tylko zalogowany użytkownik, którego `uid` jest w `czlonkowie`.
