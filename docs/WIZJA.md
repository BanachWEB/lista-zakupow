# Wizja aplikacji

## W jednym zdaniu

Planuję posiłki na tydzień, zaznaczam, z których chcę zrobić zakupy, i dostaję listę ułożoną pod mój sklep — wspólną z partnerką, synchronizowaną na żywo.

## Jak to ma działać

### 1. Baza posiłków
- Nasze regularne posiłki (z Fitatu): składniki z ilościami, liczba porcji, kalorie i makro na porcję.
- Dodawanie i edycja przepisów w aplikacji.

### 2. Plan tygodniowy
- Dni tygodnia × posiłki (śniadanie, obiad, kolacja, przekąska).
- Przy każdym zaplanowanym posiłku: **dla ilu osób** (np. obiad dla 2, kolacja do pracy dla 1).
- Domyślna liczba osób zależna od posiłku (śniadanie 2, obiad 2, kolacja 1) — zmieniana tylko gdy trzeba.
- Przykład: schab z kapustą na obiad pon i wt, 2 osoby → 4 porcje. Chili na kolację na 4 dni, 1 osoba → 4 porcje.

### 3. Ręczne wybieranie posiłków do zakupów
- **Lista NIE tworzy się automatycznie z całego tygodnia.** Zaznaczam na planie, z których posiłków ma powstać lista (np. pon–śr teraz, czw–nd później — żeby świeże rzeczy nie leżały tydzień).
- Posiłki, z których lista została już zrobiona, oznaczają się na planie jako „kupione”, żeby było widać, co zostało.

### 4. Lista zakupów
- Składniki z zaznaczonych posiłków zsumowane i przeliczone na porcje.
- **Przełącznik sortowania:** według trasy w sklepie (Lidl) albo tematycznie (warzywa, nabiał, mięso…).
- To, co mam w domu, odhaczam ręcznie przy tworzeniu listy.
- Możliwość dopisania rzeczy spoza przepisów.
- **Wspólna, na żywo:** w sklepie się rozdzielamy, każde ma listę na telefonie i widzi, co druga osoba już wzięła.

### 5. Dla dwóch osób
- Logowanie kontem Google, wspólne dane dla mnie i partnerki.
- Podział planu: wspólne / moje / jej — każdy posiłek ma „dla kogo”, widoczne kolorami na planie, z filtrem osób.

## Wersja 1 (MVP) — tylko to

1. Logowanie Google + wspólne dane dla dwóch osób
2. Baza przepisów (wczytana z `dane-startowe/` + dodawanie/edycja)
3. Plan tygodniowy z liczbą osób przy posiłku
4. Zaznaczanie posiłków do zakupów → lista
5. Lista: sortowanie trasa/tematycznie, odhaczanie na żywo, praca offline
6. Instalacja na telefonie (PWA) + hosting na GitHub Pages

## Później (nie w wersji 1)

- Kalorie i makro w planie (tylko dla mojej porcji)
- Przypomnienia, że coś się kończy (np. oliwa)
- Pamiętanie, co jest w domu
- Kilka sklepów z różnymi trasami
