# CLAUDE.md — Planer posiłków i wspólna lista zakupów

Czytasz ten plik na początku każdej sesji. Gdy zapadnie nowa decyzja, dopisz ją w sekcji „Decyzje” na dole.

## Najpierw przeczytaj

- `docs/WIZJA.md` — co aplikacja ma robić (docelowo i w wersji 1)
- `docs/PLAN.md` — etapy, aktualny etap, „na później”
- `docs/MODEL-DANYCH.md` — struktura danych w Firestore

## O projekcie

Aplikacja webowa (PWA) dla mnie i mojej partnerki: baza naszych posiłków → plan tygodniowy → lista zakupów z zaznaczonych posiłków, ułożona według trasy w moim sklepie (Lidl) albo tematycznie. Wspólna lista na żywo — w sklepie się rozdzielamy i widzimy nawzajem, co już jest w koszyku.

To mój pierwszy projekt w Claude Code: **miękki start i nauka** przed większym projektem. Nie musi być gotowy na już. Ważniejsze: prosty, uporządkowany, działający.

## Stack (ustalony — nie zmieniaj bez pytania)

| Część | Technologia |
|---|---|
| Frontend | Vite + React (JavaScript, bez TypeScriptu na start) |
| Aplikacja na telefon | PWA (manifest + service worker, np. `vite-plugin-pwa`) |
| Hosting | GitHub Pages, wdrażanie przez GitHub Actions przy `push` na `main` |
| Baza danych | Firebase Firestore (darmowy plan Spark, z obsługą offline) |
| Logowanie | Firebase Auth — konto Google |
| Kopia zapasowa | GitHub Actions raz dziennie → JSON do osobnego prywatnego repozytorium |

**Twarde wymagania:**
- **100% darmowe.** Żadnych usług wymagających karty. Firebase tylko na planie Spark.
- **Minimalna zależność od dostawców.** Tylko GitHub i Google/Firebase. Żadnych dodatkowych usług zewnętrznych.
- **Działa bez Claude.** To ma być samodzielna aplikacja w internecie.
- **Głównie telefon.** Projektuj najpierw pod ekran telefonu (mobile-first), obsługa jedną ręką.
- **Działa offline** (w sklepie bywa słaby zasięg).

## Podział ról

- **Ja** projektuję, decyduję, testuję i zarządzam projektem.
- **Ty (Claude)** piszesz kod, a przy tym **tłumaczysz po polsku, co robisz i dlaczego** — krótko i prostym językiem. Uczę się przy okazji. Znam podstawy HTML/CSS/JS; Reacta, Firebase i PWA nie znam — tłumacz te rzeczy przy pierwszym użyciu.
- Pracuję na **Windowsie** — komendy podawaj pod PowerShell.
- Rozmawiamy po polsku. Kod (zmienne, funkcje, komponenty) po angielsku; **wszystko, co widać w aplikacji, po polsku**. Pola w bazie po polsku bez polskich znaków (np. `kategoria`, `doZakupow`) — zgodnie z `docs/MODEL-DANYCH.md`.

## Zasady porządku (najważniejsze)

Mam skłonność do bałaganu w projektach i do rozbudowywania wszystkiego za wcześnie. Pilnuj tego:

1. **Jeden etap naraz** z `docs/PLAN.md`. Pomysł spoza etapu → dopisz do „Na później” w `docs/PLAN.md`, nie wdrażaj.
2. **Najpierw działająca prosta wersja, potem dodatki.** Jeśli proponuję coś dużego w trakcie etapu — przypomnij mi tę zasadę.
3. **Nie twórz nowych plików ani folderów bez powodu.** Trzymaj się struktury niżej. Zmiana struktury → zapytaj.
4. **Żadnych plików tymczasowych ani kopii** (`_old`, `_v2`, `test2`). Historię trzyma Git.
5. **Małe commity z opisem po polsku** (np. „Dodaj widok planu tygodnia”). Proponuj commit po każdej skończonej zmianie.
6. **Nie dodawaj bibliotek bez pytania.** Przy każdej propozycji powiedz, po co jest i czy da się bez niej.
7. **Sekrety nigdy w repozytorium.** Konfiguracja Firebase w `.env.local` (jest w `.gitignore`), w GitHub Actions jako Secrets.

## Struktura repozytorium (docelowa)

```
src/
  components/      komponenty React (jeden komponent = jeden plik)
  pages/           główne widoki: Plan, Lista, Przepisy, Produkty, Więcej
  lib/             firebase.js, nawigacja.js, obliczenia (np. sumowanie listy), pomocnicze funkcje
public/            ikony PWA
dane-startowe/     JSON do jednorazowego załadowania do Firestore (sklep, przepisy)
skrypty/           skrypt kopii zapasowej (uruchamiany z repozytorium lista-zakupow-dane)
docs/              WIZJA, PLAN, MODEL-DANYCH, referencje
.github/workflows/ wdrażanie na Pages (workflow kopii jest w lista-zakupow-dane)
```

## Logika listy zakupów (kluczowe)

- Liczba porcji do kupienia dla posiłku z planu = `osoby`. Składniki przepisu przeliczane: `ilosc_skladnika × osoby / przepis.porcje`.
- **Gotowanie na kilka dni** (wpisy z tym samym `gotowanieId`) liczy się **raz**, na całe gotowanie: `ilosc_skladnika × porcjeGotowania / przepis.porcje` — zamiast sumować `osoby` z każdego dnia (bo gotujemy cały garnek, resztki idą np. do zamrażarki).
- Pozycje z wielu posiłków **sumują się po produkcie** (ten sam `produktId`, ta sama jednostka). Pod pozycją widać, z jakich dań pochodzi (np. „jajka 15 ml · makaron 10 ml”).
- Lista ma **przełącznik sortowania**: według trasy w sklepie (kolejność sekcji) albo tematycznie (kategoria produktu).
- Produkty z `wDomu: true` mają dopisek „masz w domu?”.
- Można dopisać pozycje ręcznie (spoza przepisów).
- Odhaczona pozycja spada na dół do „Kupione”. Odhaczenie synchronizuje się na żywo na obu telefonach.
- Wygląd listy: `docs/referencja-wygladu-listy.html` (poprzednia wersja, która mi się sprawdza — zachowaj jej charakter).

## Decyzje

- 2026-12: Stack jak wyżej. Firestore zamiast Google Sheets (synchronizacja na żywo i offline wbudowane).
- 2026-12: Dane z Fitatu przenoszone jednorazowo (Fitatu nie ma API, eksport nie zawiera składników). Pobrane: `dane-startowe/fitatu-eksport.json` (42 przepisy, nazwy składników dokładnie z Fitatu).
- 2026-12: Od początku pole `dlaKogo` w danych (podział ja / partnerka / wspólne), choć w wersji 1 może nie być widoczne w interfejsie.
- 2026-12: Reguły Firestore w `firestore.rules` (w repo), publikowane ręcznie w konsoli Firebase (bez Firebase CLI). Gospodarstwo ma id `dom`.
- 2026-12: Skrypty administracyjne (ładowanie danych, później kopia zapasowa) na `firebase-admin` z kluczem `serviceAccount.json` (tylko lokalnie / w Secrets, nigdy w repo). uid członków w `.env.local` (`UID_JA`, `UID_PARTNERKA`).
- 2026-12: Logowanie przez `signInWithPopup` (przekierowanie nie działa dobrze, gdy aplikacja jest na github.io, a Auth na firebaseapp.com).
- 2026-12: Import z Fitatu przez `dane-startowe/mapowanie-fitatu.json` + `importuj-fitatu.js` (próba bez `--zapisz`). Produkty ogólne bez marek; każdy rodzaj ryżu i makaronu osobno; czosnek w główkach (8 ząbków = 1 szt); jaja, cebula, cytryna, papryka itp. w sztukach. Zgadywane miejsca w sklepie → `niepotwierdzone: true`.
- 2026-12: Posiłek można dodać od razu na kilka dni z rzędu (podpowiedź: porcje ÷ osoby). Takie wpisy to jedno „gotowanie” (`gotowanieId`, `porcjeGotowania`) — lista kupuje cały przepis raz. Pojedynczy dzień kupuje tylko część przepisu (osoby/porcje).
- 2026-12: Podział planu na domowników przeniesiony z „Na później” do wersji 1: wybór „Dla kogo” (wspólne / osoba) przy posiłku, kolor osoby na planie, filtr „Wszyscy / osoba”. Imiona w `gospodarstwo.osoby` wpisują się same z konta Google przy logowaniu. Lista zakupów pozostaje wspólna.
- 2026-12: Kopia zapasowa: workflow w prywatnym repozytorium `lista-zakupow-dane` (nie tutaj), bo GitHub wyłącza zaplanowane workflowy w publicznych repo po 60 dniach bez zmian. Codziennie 2:30 UTC pobiera `skrypty/kopia-zapasowa.js` z tego repo, zapisuje całą bazę do `kopia.json` i commituje tylko przy zmianach. Klucz w Secret `FIREBASE_SERVICE_ACCOUNT` tego prywatnego repo.
- 2026-12: Nawigacja przez adres po „#” (`src/lib/nawigacja.js`, bez biblioteki): każdy ekran ma adres (np. `#/przepisy/<id>/edycja`, `#/plan/<data>/<posiłek>/nowy`), więc „Wstecz” w telefonie cofa o ekran. Przyciski „Wróć”/„Anuluj” używają `goBack(fallback)`. Formularze wołają `useFormScreen()` — chowa dolne menu, przyciski w `.action-bar` przyklejone do dołu.
- 2026-12: Dolne menu: Plan, Lista, Przepisy, Więcej (ikony SVG w `Icon.jsx`, bez biblioteki). Produkty i konto (wylogowanie) są w „Więcej”.
- 2026-12: Kcal i makro w planie liczone jako jedna porcja przepisu na osobę (osoba zjada porcję, niezależnie od liczby osób i gotowania na kilka dni). Podsumowanie dnia dla każdej osoby (jej posiłki + wspólne) z paskami postępu względem celów dziennych `gospodarstwo.cele.<uid>` (kcal + makro w g). Cele ustawiane w „Więcej → Cele dzienne”: kcal + podział procentowy, gramy liczone same (B i W 4 kcal/g, T 9 kcal/g).
- 2026-12: Opakowania: produkt może mieć opcjonalne `opakowanie` (rodzaj, ilość, jednostka). Przepisy zostają w gramach; lista przelicza na liczbę opakowań w górę („6 puszek”, pod spodem gramy). Rozmiary opakowań uzupełniane stopniowo w edycji produktu.
- 2026-12-14: Kcal i makro dań pochodzą z Fitatu. Nowe danie najpierw powstaje w Fitatu (liczy kcal ze swojej bazy produktów), potem trafia do aplikacji z przepisanymi kcal/makro na porcję. Produkty w aplikacji nie mają wartości odżywczych (tylko nazwa i miejsce w sklepie). Danie robione „na zapas” (np. twarożek) = jeden przepis na całą partię, porcje szacowane i poprawiane po fakcie, w planie dodawane na kilka dni naraz.
- 2026-12-14: Lista ma trzecie sortowanie „Przepisy” (grupa na danie). Każdy wybiera swój kolor w „Więcej → Personalizacja” (`gospodarstwo.kolory`, paleta `PERSON_COLORS`); kolor drugiej osoby jest zablokowany, żeby na planie dało się Was odróżnić. W Personalizacji też: imię na planie (`osoby.<uid>`), plan na start (`widokPlanu.<uid>`), motyw — ten w `localStorage`, osobno na każdym urządzeniu. Kolory bez `light-dark()` (na Chrome na Androidzie motyw się nie przełączał): jasne w `:root`, ciemne w `:root[data-motyw='ciemny']`, atrybut ustawia `src/lib/motyw.js`.
- 2026-12-14: Kilka list zakupów naraz (np. na jutro i na piątek). Posiłki na listę dalej wybiera koszyk na planie. Posiłek na planie ma trzy stany: w koszyku → na liście (`listaId`) → kupione (✓ dopiero, gdy na liście odhaczono wszystkie jego składniki). Ten sam produkt na dwóch listach jest osobno na każdej (bez łączenia list). Plan prac w `docs/PLAN.md`, Etap 6.
