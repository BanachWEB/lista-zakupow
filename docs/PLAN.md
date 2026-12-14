# Plan projektu

Zasada: **jeden etap naraz**. Etap jest skończony, gdy działa, jest przetestowany i zacommitowany.

## Etap 0 — Start ✅

- [x] Repozytorium `lista-zakupow` (publiczne — wymagane przez darmowe GitHub Pages) z tymi plikami
- [x] Projekt Vite + React, uruchomiony lokalnie (`npm run dev`)
- [x] Wdrażanie na GitHub Pages przez GitHub Actions — pusta aplikacja widoczna w internecie
- [x] Nauczyć się podstaw: `git status/add/commit/push`, `npm install`, `npm run dev`

## Etap 1 — Firebase i logowanie ✅

- [x] Projekt w Firebase (plan Spark), Firestore + Auth (Google)
- [x] Logowanie kontem Google w aplikacji
- [x] Gospodarstwo domowe: ja + partnerka, reguły bezpieczeństwa
- [x] Skrypt jednorazowego załadowania `dane-startowe/` do Firestore

## Etap 2 — Przepisy ✅

- [x] Lista przepisów + podgląd przepisu (składniki, porcje, makro)
- [x] Dodawanie i edycja przepisu
- [x] Edycja produktu: nazwa, sekcja, kategoria, „masz w domu?”, odznaczanie „do sprawdzenia” (miejsca zgadywane przy imporcie — 41 produktów)
- [x] Import przepisów z `dane-startowe/fitatu-eksport.json` (42 przepisy, już pobrane z Fitatu):
  - połączyć duplikaty składników w jeden produkt (np. 3 warianty jaj, kilka olejów, sosów sojowych, bulionów)
  - poprawić jednostki (tuńczyk/kiełbasa/serek zapisane w Fitatu w ml → g)
  - „Woda” oznaczyć jako niekupowaną (nie trafia na listę)
  - nowe produkty (np. ziemniaki, cukinia, papryka, awokado) przypisać do sekcji sklepu i kategorii — pytać mnie, gdy nie wiadomo, gdzie leżą
  - zastąpić tymczasowe przepisy z `dane-startowe/przepisy/` wersjami z Fitatu

## Etap 3 — Plan tygodniowy ✅

- [x] Widok tygodnia (dni × posiłki), przewijanie tygodni
- [x] Dodawanie przepisu do posiłku, liczba osób (z domyślnymi wartościami)
- [x] Zaznaczanie posiłków „do zakupów”
- [x] Dodawanie posiłku na kilka dni z rzędu (jedno gotowanie, resztki porcji)
- [x] Podział planu na domowników: „Dla kogo” (wspólne / osoba), kolory na planie, filtr osób
- [x] Rodzaj posiłku przepisu (śniadanie / obiad / kolacja / przekąska), cecha „do pracy” i filtr dań — w Przepisach i przy wyborze dania w planie

## Etap 4 — Lista zakupów ✅

- [x] Tworzenie listy z zaznaczonych posiłków (sumowanie, przeliczanie porcji)
- [x] Odhaczanie „mam w domu” przy tworzeniu listy, dopisywanie ręcznych pozycji
- [x] Sortowanie: trasa / tematycznie
- [x] Odhaczanie na żywo na dwóch telefonach, „Kupione” na dole
- [x] Oznaczanie posiłków w planie jako kupione

## Etap 5 — Kopia zapasowa ✅

Najpierw, bo chroni dane, które już wpisujemy (przepisy, produkty, plan).

- [x] GitHub Actions: codzienny eksport Firestore → JSON do prywatnego repozytorium `lista-zakupow-dane`

## Etap 6 — Działanie i wygląd ⬅️ teraz

Dopracowanie tego, jak wszystko działa i wygląda, zanim zajmiemy się instalacją na telefonie.

- [x] Przejść przez aplikację ekran po ekranie i zebrać uwagi (plan, lista, przepisy, produkty, formularze)
- [x] Poprawić wygląd i wygodę, po kolei:
  - [x] Fundamenty: przycisk Wstecz, menu z ikonami i „Więcej”, przyklejone przyciski, większe przyciski, bezpieczny obszar ekranu
  - [x] Lista zakupów: dopisywanie przy dolnej krawędzi, „Cofnij” po odhaczeniu, tworzenie listy z grupą „sprawdź w domu”, pusty stan z przyciskiem do planu
  - [x] Plan: pasek tygodnia i widok dnia
  - [x] Plan: kcal i makro przy posiłku, podsumowanie dnia dla każdej osoby z paskami postępu względem celów dziennych (cele w „Więcej”; przeniesione z „Na później”, 2026-12-11)
  - [x] Plan w nowym wyglądzie: nagłówek z datą i kółkami osób, pierścień kcal, kolorowe makro, osobne karty posiłków, emoji dań
  - [x] Ten sam wygląd (karty, emoji, kolory) na liście zakupów i w przepisach
  - [x] Przepisy i produkty: wyszukiwarka, dodawanie produktu, bogatsze wiersze, makro w podglądzie zaokrąglone i z przecinkiem
  - [x] Wykończenie: komunikaty z „Cofnij” zamiast okienek, Produkty/Więcej/formularze w nowym wyglądzie (przełączniki), ekran logowania i startowy, posiłek w planie w panelu od dołu, delikatne animacje (wyłączone przy ograniczonym ruchu)
- [x] Poprawki przed dietą od stycznia (uwagi z 2026-12-14):
  - [x] Panel posiłku nie skacze przy zmianie osób/dni — napis pod „Na ile dni” ma stałą wysokość (`PlanEntryForm.jsx`)
  - [x] Kropka przy dacie w pasku tygodnia: brak = nic, pusta = coś zaplanowane, pełna = śniadanie, obiad i kolacja zaplanowane dla każdej osoby z widoku (A, B albo obie przy A+B; wspólny posiłek liczy się obu; przekąski nie liczą się) (`PlanPage.jsx`)
  - [x] Pierścień kcal pokazuje, ile jest zaplanowane („1450 z 2000 kcal”), a nie ile zostało; czerwony po przekroczeniu zostaje (`DayNutrition.jsx`)
  - [x] Komunikat z „Cofnij” znika szybciej (6 s → 4 s; błędy 9 s)
- [x] Lista: sortowanie „Przepisy” (grupa na danie) — 2026-12-14
- [x] „Więcej → Personalizacja”: kolor, imię na planie, plan na start (mój / oboje), motyw — 2026-12-14
- [x] Plan dnia w kafelkach: B+A w dwóch kolumnach (kolumna = osoba, wspólne w obu), jedna osoba w siatce 2×2; „+” w kafelku podpowiada tę osobę — 2026-12-14
- [x] Plan: przycisk „Dodaj wszystko do listy” — zaznacza koszyk przy wszystkich niekupionych posiłkach od dziś (wszystkie tygodnie), z „Cofnij” — 2026-12-14 (`Toast.jsx`)
- [ ] Kilka list naraz i prawdziwe „kupione” na planie (rozplanowane 2026-12-14). Np. osobna lista na jutro i na piątek, bez kupowania w przód.
  Ustalone: posiłki na listę wybiera się jak dotąd koszykiem na planie; ten sam produkt na dwóch listach jest osobno na każdej; posiłek dostaje ✓, gdy na jego liście odhaczono wszystkie jego składniki.
  - [x] **Krok 1 — trzy stany posiłku na planie** (zrobione 2026-12-14; w chwili zmiany nie było otwartej listy, więc nie trzeba było nic poprawiać) (naprawia mylący ✓, działa już z jedną listą):
    - koszyk = zaznaczony do zakupów, ikona listy = jest na liście, ✓ = składniki kupione;
    - utworzenie listy ustawia tylko `listaId`, a nie `kupione`;
    - pozycja listy pamięta, z których przepisów jest (`zrodla[].przepisId`);
    - odhaczenie na liście ostatniego składnika dania daje ✓ jego posiłkom, odznaczenie cofa ✓ (pozycje dopisane ręcznie się nie liczą);
    - jednorazowo poprawić posiłki z obecnej otwartej listy (dziś mają `kupione: true`);
    - „Dodaj wszystko do listy” pomija posiłki, które już są na liście.
  - [x] **Krok 2 — kilka otwartych list:** (zrobione 2026-12-14; nazwa listy podpowiada się jak dotąd, „Zakupy 19 gru”, i można ją zmienić)
    - zakładka Lista pokazuje spis otwartych list (nazwa, ile kupione z ilu) i „Nowa lista”, gdy w koszyku są posiłki;
    - spis jest zawsze, także przy jednej liście (zmiana decyzji 2026-12-14; wcześniej jedna lista otwierała się od razu);
    - przy tworzeniu nazwa listy z podpowiedzią z dat posiłków (np. „wt 15 – śr 16 gru”), do zmiany;
    - każda lista ma swój adres (`#/lista/<id>`), więc „Wstecz” wraca do spisu;
    - ikona listy przy posiłku na planie otwiera jego listę.
  - [x] **Krok 3 — zamykanie i usuwanie listy** (zrobione 2026-12-14):
    - „Zakończ zakupy” chowa listę ze spisu; gdy coś jest nieodhaczone — panel z wyborem:
      - „Dokupię później”: nieodhaczone rzeczy przechodzą na inną otwartą listę (ten sam produkt się sumuje) albo na nową „Do dokupienia”; z nimi przechodzą posiłki, do których należą (✓ dopiero po kupieniu), reszta posiłków dostaje ✓;
      - „Zakończ bez nich” (zamiennik albo bez tego): wszystkie posiłki listy dostają ✓;
    - „Usuń listę” (np. utworzona przez pomyłkę) — znika z pozycjami, jej posiłki wracają do koszyka; z „Cofnij”.
  - [x] Zaktualizować `MODEL-DANYCH.md`
  - [ ] Test na dwóch telefonach
- [x] Zdecydować o drugiej jednostce z przelicznikiem — 2026-12-11: na razie tylko opcjonalne opakowanie w produkcie (puszka 400 g → lista liczy puszki); pełna druga jednostka w przepisach zostaje w „Na później”

## Etap 7 — PWA i offline

Odłożone na później (decyzja 2026-12-11). Do tego czasu aplikacja działa w przeglądarce telefonu, ale potrzebuje internetu.

- [ ] Manifest + ikony + service worker, instalacja na telefonie
- [ ] Praca offline (Firestore offline persistence)
- [ ] Test w sklepie

## Na później

(pomysły spoza bieżącego etapu — zapisujemy tutaj, nie wdrażamy od razu)

- Automatyczne układanie planu albo podpowiadanie, co wstawić w dany posiłek (np. pod kcal i makro)
- Przypomnienia o kończących się produktach (np. oliwa)
- Pamiętanie zapasów w domu
- Kilka sklepów z różnymi trasami
- Zamrażarka: pamiętanie porcji, które zostały z gotowania (np. 2 porcje chili), i dodawanie ich do planu bez kupowania
- Druga jednostka produktu z przelicznikiem (np. bajgle: kupujemy w szt., 1 szt. = 85 g) — przepisy mogą mieć g albo szt., lista przelicza i sumuje. Na razie zrobione tylko opakowania na liście (etap 6); pełna druga jednostka w przepisach — jeśli będzie potrzebna.
- Łączenie filtrów dań (np. „śniadanie, które nadaje się do pracy”).
- Forum dla domowników: wątki z planami i przemyśleniami (np. „co jemy w styczniu”), odpowiedzi pod wątkiem. Na Firestore, bez dodatkowych usług.
- Kcal i makro liczone ze składników: produkty z wartościami na 100 g (np. ze zdjęcia etykiety), przepis liczy się sam, zmiana porcji przelicza kcal. Duża praca z danymi (100+ produktów) — wracamy do tego tylko, jeśli przepisywanie kcal z Fitatu okaże się męczące (decyzja 2026-12-14).
