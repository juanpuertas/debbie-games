# ¡Reviéntalo!

Juego incremental en 3D para teléfono: revienta granos, saca puntos negros y pelos encarnados, afeita la zona y vence al jefe. Hecho con React y Three.js.

## Correrlo

```bash
npm install
npm run dev
```

Abre en el teléfono, conectado al mismo wifi, la dirección "Network" que aparece en la terminal. Para la versión final, `npm run build` deja los archivos en `dist/`.

## Cómo se juega

- **Aprieta:** mantén presionado. Con dos dedos aprietas casi el doble.
- **Arrastra:** puntos negros y pelos encarnados.
- **Toca rápido:** granos ciegos. **Frota:** costras.
- **Aprieta y suelta:** granos sensibles.
- **Afeita** en el nivel 3 de cada zona: limpia, echa crema, pasa la navaja, enjuaga y pon loción. Ir muy rápido corta; al levantar el dedo se limpia la navaja.
- **Jefe** en el nivel 5 de cada zona, con 30 segundos para vencerlo.

## Dónde está cada cosa

| Archivo | Contenido |
| --- | --- |
| `src/game/config.js` | Zonas, tipos de grano, mejoras, precios y dificultad |
| `src/game/engine.js` | Bucle principal, toques y mecánicas de los granos |
| `src/game/shave.js` | Afeitado |
| `src/game/skin.js` | Shader de la piel, espuma y agua |
| `src/game/fluids.js` | Gotas y cordones con física |
| `src/game/audio.js` | Sonido ASMR sintetizado |
| `src/ui/` | Interfaz en React |

El progreso se guarda en el navegador (`localStorage`).
