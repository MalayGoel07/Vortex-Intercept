# Vortex-Intercept

A browser-based storm-driving simulation built with Three.js and Rapier. Drive across a procedural landscape while a moving tornado affects the vehicle and its surroundings.

## Requirements

- Node.js 18 or newer
- A modern browser with WebGL support

## Getting started

```sh
npm install
npm run dev
```

Open the local URL printed by Vite to play.

## Controls

| Key | Action |
| --- | --- |
| W / Up Arrow | Accelerate |
| S / Down Arrow | Reverse / brake |
| A / Left Arrow | Steer left |
| D / Right Arrow | Steer right |
| Space | Brake |
| R | Reset the vehicle |
| 1–3 | Select a Dominator vehicle |
| T | Spawn a tornado ahead |

## Build

```sh
npm run build
```

The production build is written to `dist/`.
