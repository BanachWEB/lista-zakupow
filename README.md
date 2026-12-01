# Planer posiłków i wspólna lista zakupów

Aplikacja na telefon (PWA): baza posiłków → plan tygodniowy → wspólna lista zakupów ułożona według trasy w sklepie, synchronizowana na żywo między dwiema osobami.

**Stack:** Vite + React · PWA · Firebase (Firestore + Auth) · GitHub Pages · GitHub Actions. Całość za 0 zł.

## Dokumentacja

| Plik | Co tam jest |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | zasady pracy, stack, logika listy — czyta Claude Code |
| [`docs/WIZJA.md`](docs/WIZJA.md) | co aplikacja ma robić, wersja 1 i „później” |
| [`docs/PLAN.md`](docs/PLAN.md) | etapy projektu |
| [`docs/MODEL-DANYCH.md`](docs/MODEL-DANYCH.md) | struktura danych w Firestore |
| [`docs/PROMPT-FITATU.md`](docs/PROMPT-FITATU.md) | prompt do przeniesienia przepisów z Fitatu |
| [`docs/referencja-wygladu-listy.html`](docs/referencja-wygladu-listy.html) | wzór wyglądu listy |
| `dane-startowe/` | trasa przez sklep, produkty, przepisy; `fitatu-eksport.json` — 42 przepisy pobrane z Fitatu (surowe, do uporządkowania w etapie 2) |

## Jak zacząć (Windows)

**Potrzebujesz:** konto GitHub, Git, Node.js (wersja LTS), Claude Code.

1. Na GitHubie utwórz nowe **publiczne** repozytorium `lista-zakupow`, bez README (darmowe GitHub Pages wymaga publicznego repozytorium; twoje dane nie będą w nim trzymane — leżą w Firebase).
2. Rozpakuj ten folder, otwórz w nim terminal (PowerShell) i wpisz:
   ```
   git init
   git add .
   git commit -m "Start projektu: dokumentacja i dane startowe"
   git branch -M main
   git remote add origin https://github.com/TWOJ-LOGIN/lista-zakupow.git
   git push -u origin main
   ```
3. W tym samym folderze uruchom `claude` i napisz:
   > Przeczytaj CLAUDE.md i wszystkie pliki w docs/. Zaczynamy etap 0 z docs/PLAN.md. Najpierw powiedz mi krótko, jak rozumiesz projekt, potem prowadź mnie krok po kroku.

Konto Firebase zakładasz dopiero w etapie 1 — Claude Code poprowadzi cię przez to.
