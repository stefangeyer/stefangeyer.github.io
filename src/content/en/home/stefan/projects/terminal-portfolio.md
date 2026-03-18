---
title: Terminal Portfolio
description: This personal website rebuilt as a command-driven SvelteKit experience.
summary: A portfolio that behaves like a shell and treats content like a virtual filesystem.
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

This project turns the personal site into a terminal-led interface instead of a conventional landing page.

## Focus

- model content as real files
- use CLI commands as the primary navigation
- keep the experience playful without losing readability

## Technical notes

- SvelteKit for app structure
- Tailwind for styling primitives
- a custom terminal runtime for parsing, state, and fake executables
