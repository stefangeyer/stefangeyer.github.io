---
title: Terminal Portfolio
description: Diese persoenliche Website als kommando-gesteuerte SvelteKit-Erfahrung.
summary: Ein Portfolio, das wie eine Shell funktioniert und Inhalte als virtuelles Dateisystem behandelt.
template: project
order: 10
tags:
  - web
  - oss
  - design
links:
  - label: Source
    href: https://github.com/stefangeyer
    kind: external
---

Dieses Projekt verwandelt die persoenliche Website in ein terminalartiges Interface statt in eine klassische Landingpage.

## Fokus

- Inhalte als echte Dateien modellieren
- CLI-Befehle als primaere Navigation verwenden
- spielerisch bleiben, ohne Lesbarkeit zu verlieren

## Technische Notizen

- SvelteKit fuer die App-Struktur
- Tailwind fuer Styling-Bausteine
- eine eigene Terminal-Runtime fuer Parsing, State und Fake-Executables
