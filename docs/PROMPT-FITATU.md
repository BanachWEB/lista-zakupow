# Prompt: pobranie przepisów z Fitatu (Claude w przeglądarce)

Skopiuj tekst poniżej linii i wklej do Claude in Chrome, gdy masz otwarte i zalogowane Fitatu (wersja w przeglądarce).

---

Jestem zalogowany na swoim koncie Fitatu. Chcę przenieść **moje własne przepisy/potrawy** (te, które sam utworzyłem) do pliku JSON. Fitatu nie ma API, a eksport nie zawiera składników, dlatego proszę o przepisanie danych ze stron.

**Zasady:**
- Czytaj tylko moje własne przepisy/potrawy. Niczego nie zmieniaj, nie usuwaj i nie dodawaj w Fitatu.
- Działaj spokojnie, przepis po przepisie, jak człowiek — bez masowych zapytań.
- **Przepisuj nazwy składników dokładnie tak, jak są w Fitatu** (z marką, gramaturą itp.). Niczego nie upraszczaj i nie tłumacz.
- Jeśli czegoś nie widać albo nie jesteś pewien — wpisz `null` i dodaj notatkę w polu `uwagi`. Nie zgaduj.

**Kroki:**
1. Znajdź miejsce, gdzie są moje własne przepisy/potrawy, i pokaż mi ich listę (same nazwy). Poczekaj, aż potwierdzę, które przenosimy.
2. Dla każdego potwierdzonego przepisu zbierz:
   - nazwę,
   - liczbę porcji (i wagę porcji, jeśli jest),
   - kalorie, białko, tłuszcz, węglowodany **na porcję**,
   - wszystkie składniki: nazwa dokładnie z Fitatu, ilość, jednostka (g, ml, szt. — jak podaje Fitatu; jeśli jest miara typu „łyżka”, zapisz też przeliczenie na gramy, jeśli Fitatu je pokazuje).
3. Po każdych 5 przepisach pokaż mi krótkie podsumowanie, żebym mógł sprawdzić, czy wszystko się zgadza.
4. Na końcu daj mi **jeden blok JSON** w formacie:

```json
[
  {
    "nazwa": "Placuszki na skyrze",
    "porcje": 1,
    "wagaPorcjiG": 153,
    "naPorcje": { "kcal": 0, "bialko": 0, "tluszcz": 0, "wegle": 0 },
    "skladniki": [
      { "nazwaFitatu": "Skyr naturalny Pilos", "ilosc": 150, "jednostka": "g", "miara": null }
    ],
    "uwagi": null
  }
]
```

Gdy skończysz, podaj też liczbę przeniesionych przepisów i listę tych, przy których coś było niejasne.

---

**Co dalej z tym JSON-em:** zapisz go jako `dane-startowe/fitatu-eksport.json` w repozytorium. W etapie 2 Claude Code połączy nazwy z Fitatu z produktami z `dane-startowe/sklep.json` i zapyta cię o te, których nie będzie umiał dopasować.
