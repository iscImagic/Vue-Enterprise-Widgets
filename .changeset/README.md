# Changesets

Cada pull request que cambie un widget incluye un changeset. Ese archivo dice qué paquete de `src/widgets` cambia y si el salto es `patch`, `minor` o `major`. No edites la versión en el `package.json` del widget dentro de ese pull request.

Al integrar en `main`, Changesets abre un pull request de versión. Mezclarlo actualiza el `package.json` y publica Development. El acuerdo completo está en `src/docs/arquitectura-de-despliegue.md`.
