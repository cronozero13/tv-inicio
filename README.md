# Inicio — launcher de vidrio para Samsung The Frame

Módulo de [TizenBrew](https://github.com/reisxd/TizenBrew) con una pantalla de inicio estilo Apple
(tarjetas de vidrio, fondo animado suave, navegación fluida con el control).
Abre las **apps oficiales** de la TV, así que Netflix, Disney+, etc. funcionan igual que siempre (DRM, calidad y cuentas intactas).

Basado en [dayltan-sudo/samsung-tv-launcher](https://github.com/dayltan-sudo/samsung-tv-launcher) (MIT).

## Instalar

En TizenBrew: **Module Manager → Add GitHub Module** → escribe

```
<tu-usuario>/tv-inicio@v1.0.0
```

y abre **Inicio** desde la pantalla de TizenBrew.

## Qué trae

- GeForce NOW destacado, Netflix, Disney+, YouTube, Spotify, Prime Video, HBO Max y Apple TV.
- Fila **Más apps**: aparece sola con cualquier app que instales desde la tienda Samsung.
- Reloj, fecha y saludo según la hora, con intro animada.
- **Logos reales**: los de Simple Icons (se cargan desde jsDelivr, no se guardan aquí) y, para el resto, el ícono que la propia TV tiene instalado.
- **7 fondos animados originales** (Degradado, Aurora boreal, Galaxia, Océano de noche, y estilo anime: Sakura al atardecer, Tokio de noche, Cielo lo-fi). Botón ⚙️ arriba a la derecha.
- **Luz ambiental** del color de la app enfocada, parallax del fondo y sonidos suaves.
- **Modo cine**: tras 90 s sin tocar nada, la interfaz se va y queda el fondo con un reloj gigante.
- **Modo Arte** (The Frame) y **Inicio Samsung** para salir.

## Cambiar cosas

- Saludo con tu nombre o modo liviano: `CONFIG` al inicio de `main.js`.
- Apps fijas e IDs: `PINNED` en `service.js`.
- Colores y orden: `MAIN` y `ROW2` en `main.js`.

## Seguridad

El servicio solo escucha en `127.0.0.1` (no es visible desde la red) y solo abre apps que están instaladas en la TV.
No envía datos a ningún lado.

## Licencia

MIT. Ver `LICENSE`.
