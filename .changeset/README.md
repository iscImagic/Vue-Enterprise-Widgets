# Changesets

Cada pull request que cambie un widget incluye un changeset. Ese archivo dice qué paquete de `src/widgets` cambia y si el salto es `patch`, `minor` o `major`. No edites la versión en el `package.json` del widget dentro de ese pull request.

Los widgets son paquetes privados. `.changeset/config.json` tiene `privatePackages.version` en `true` para que Changesets pueda versionarlos. `privatePackages.tag` queda en `false` porque no se publican en npm.

Al integrar en `main`, Changesets abre un pull request de versión. Mezclarlo actualiza el `package.json` y publica Development. Si no queda ningún changeset, el mismo push publica Development. Un changeset vacío no abre ese pull request y tampoco publica. El acuerdo completo está en `src/docs/arquitectura-de-despliegue.md`.
