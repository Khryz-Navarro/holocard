# Holocard

An interactive 3D holographic Pokémon card viewer built with React, three.js and Vite.

## Features

- Drag to rotate the card, scroll to zoom, and flip it to see the back
- Load any Pokémon by name or number (#1–1025), or pick one at random
- Switch between evolution forms
- Modern (silver) and classic (yellow) card eras
- Several holo foil styles, with adjustable foil intensity
- Shiny mode, a PSA 10 graded slab, a 3D pop-out effect, particles, floating motion and cursor tilt
- Edit the card's name, stage and moves
- Save the card front as a high-resolution transparent PNG

## Getting started

Requires Node.js.

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the production build
```

## Project structure

```
src/
  App.jsx      UI and settings panel
  engine.js    three.js scene, card rendering and controls
  data.js      type themes, holo styles and featured Pokémon
  index.css    styles (Tailwind CSS)
  assets/      card back image
```

## Data

Pokémon data and artwork come from [PokéAPI](https://pokeapi.co/). Pokémon is a trademark of Nintendo, Game Freak and The Pokémon Company. This is a fan project with no affiliation.
