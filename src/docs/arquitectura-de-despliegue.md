# Arquitectura de despliegue

Changesets decide la versión de cada widget. GitHub Actions construye un solo artefacto después de que esa versión está en git y lo guarda con el `run id` de CI. Netlify publica ese artefacto. Sitefinity o WordPress siguen siendo la página: cargan el manifiesto del ambiente y montan el widget con `data-widget`.

El manifiesto del repositorio conserva rutas del mismo origen, como `/widgets/calculator/1.1.0/calculator.js`. El manifiesto que lee el CMS se genera en el despliegue y usa la URL absoluta de ese ambiente. Development, QA y Production reciben el mismo JavaScript y el mismo CSS. Lo que cambia entre ambientes es la URL base escrita en el manifiesto.

`develop` integra el trabajo. `main` es la rama de release. La versión no cambia en el pull request de la funcionalidad.

## Flujo

```mermaid
flowchart TD
  dev["Cambio en un widget"]
  pr["Pull request hacia develop"]
  changeset["Validar changeset"]
  pruebas["Lint, pruebas y build"]
  mergeDevelop["Merge a develop"]
  mergeMain["Merge de develop a main"]
  versionPr["Pull request de versión"]
  release["Merge del pull request de versión"]
  artefacto["Artefacto: bundles de esa versión"]
  devSite["Netlify Development"]
  qa["Netlify QA"]
  prod["Netlify Production"]
  cms["Sitefinity o WordPress"]

  dev --> pr
  pr --> changeset
  pr --> pruebas
  changeset --> mergeDevelop
  pruebas --> mergeDevelop
  mergeDevelop --> mergeMain
  mergeMain --> versionPr
  versionPr --> release
  release --> artefacto
  artefacto --> devSite
  artefacto --> qa
  artefacto --> prod
  devSite --> cms
  qa --> cms
  prod --> cms
```

Development se publica al mezclar el pull request de versión, o en el push a `main` cuando no quedan changesets. CI de ese push a `main` construye los widgets una sola vez y sube el artefacto `widgets-build`. Development espera ese CI, descarga el artefacto y publica. QA y Production se publican a mano con el mismo `run id`. En cada publicación se escribe el manifiesto de ese sitio con su URL base y se incluye el runtime compilado. El artefacto no lleva URLs absolutas.

## Sitios

Cada environment de GitHub define la variable `NETLIFY_BASE_URL` con la URL completa de ese sitio, por ejemplo `https://widgets.example.com`. El manifiesto publicado usa esa base. La calculadora `1.1.0` queda en `https://widgets.example.com/widgets/calculator/1.1.0/calculator.js`.

En local, `.env.release.local` guarda solo la URL de Development. Ese archivo no se versiona. `.env.release.example` muestra el formato.

## Responsabilidades

| Quién                   | Qué hace                                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tú                      | Cuentas de Netlify y los tres sitios. Decides cuándo QA y Production reciben el artefacto. En cada cambio de widget agregas el changeset. Revisas y mezclas el pull request de versión. En el CMS configuras la URL del manifiesto y el origen permitido.                                                                                    |
| El agente, en el código | Configura Changesets para los `package.json` de `src/widgets`, no para la versión de la aplicación. Agrega la validación del changeset al workflow del pull request. Agrega el script que convierte el manifiesto del repositorio en uno con URL absolutas. Deja el artefacto listo para que el deploy de cada ambiente solo cambie la base. |

## Pasos que ejecutas tú

Haz estos pasos antes de pedir la implementación. Anota las tres URL: el código las va a usar como base del manifiesto de cada ambiente.

1. Entra en [Netlify](https://app.netlify.com/) con la cuenta que usará el equipo.
2. Crea tres sitios vacíos, sin conectar todavía el repositorio de GitHub:
   - uno para Development
   - uno para QA
   - uno para Production
3. En cada sitio abre **Site configuration → Domain management** y copia la URL `*.netlify.app`. En el environment de GitHub de ese sitio crea la variable `NETLIFY_BASE_URL` con esa URL completa. No actives el deploy automático desde `main`: Production no debe publicarse en cada merge.
4. En GitHub, confirma que el trabajo diario entra por pull request a `develop` y que `develop` se integra a `main` cuando el conjunto está listo para un release. No cambies la versión de `src/widgets/<widget>/package.json` en el pull request de la funcionalidad.
5. Cuando el código exista, cada cambio de widget seguirá este ciclo:
   1. En la rama del pull request ejecutas el comando de changeset, eliges el widget y el tipo de cambio: `patch`, `minor` o `major`.
   2. Dejas el archivo generado dentro del pull request, junto con el botón o el input.
   3. Mezclas a `develop` solo si la validación, las pruebas y el build pasan.
   4. Integras `develop` en `main`. Changesets abre otro pull request que sube la versión en `src/widgets/<widget>/package.json`.
   5. Revisas ese pull request de versión y lo mezclas. CI de `main` construye el artefacto. Release espera ese CI y publica Development.
   6. Copias el `run id` de esa ejecución de CI, el número de la URL `/actions/runs/<id>`. Cuando QA deba recibirlo, ejecutas **Deploy widget release** con el ambiente `qa` y ese `run id`. Repites el gesto para Production con el mismo `run id`. Para volver a un build anterior, usas el `run id` de esa ejecución de CI, mientras el artefacto siga vigente.
   7. En el CMS de ese ambiente importas `https://widgets.example.com/runtime/cms-runtime.js`, apuntas `registerWidgets` al manifiesto de esa URL y agregas ese origen a `allowedExternalOrigins`. El HTML del widget sigue siendo `data-widget="calculator"`. Si hace falta fijar una versión, usas `data-widget-version`.

## Lo que ya hace el código

- `.changeset/config.json` versiona los paquetes de `src/widgets` y `packages`. La versión de la aplicación, en el `package.json` de la raíz, no entra en ese release.
- Un pull request hacia `develop` o `main` ejecuta `changeset status`. Si cambió un widget y no hay changeset, el workflow falla. El pull request de versión, en la rama `changeset-release/main`, no pasa por esa validación. El pull request de `main` hacia `develop` tampoco: ese PR solo alinea la versión ya publicada.
- `npm run build:widget` también genera `public/runtime/cms-runtime.js`. Ese archivo exporta `registerWidgets` y `autoMountWidgets` para que el CMS no importe TypeScript.
- `npm run publish:manifest` copia `public/widgets` a `dist/release/widgets`, copia el runtime a `dist/release/runtime` y reescribe el manifiesto con `NETLIFY_BASE_URL`. También escribe `_headers` para que otro origen pueda leer el runtime, el manifiesto y los widgets. Incluye la Edge Function que sirve archivos de Netlify Blobs en `/widgets/*`. No modifica `public/widgets/manifest.json`. En local lee esa variable desde `.env.release.local`.
- `npm run upload:widget-blob` sube el JS y el CSS de una versión al store `widget-releases`. Si esa clave ya existe, la subida se detiene. La prueba de Development está en `src/docs/prueba-de-blobs.md`.
- El push a `main` publica Development cuando no quedan changesets. Un changeset vacío no abre el pull request de versión y tampoco publica.
- El workflow **CI**, en un push a `main` y solo si lint, pruebas y build pasan, sube `public/widgets` y `public/runtime` como artefacto `widgets-build`. Lo conserva 90 días. El artefacto no contiene URLs de Netlify.
- Development, QA y Production descargan ese artefacto. No vuelven a compilar los widgets. **Release** espera el CI del mismo commit. **Deploy widget release** pide el ambiente y el `run id` de esa ejecución de CI. Si el `run id` no existe, no es de `main`, falló o el artefacto caducó, el workflow se detiene y no publica. El deploy usa `--cwd dist/release` porque Netlify solo detecta los paquetes de los widgets y del contrato, no el `package.json` de la raíz. `--no-build` publica el artefacto ya construido.

## Lo que falta en GitHub y Netlify

El workflow no puede publicar hasta que existan estos secretos:

1. En cada sitio de Netlify abre **Site configuration → Site details** y copia el **Site ID**.
2. En GitHub abre **Settings → Environments** y crea `development`, `qa` y `production`.
3. En cada environment crea el secreto `NETLIFY_SITE_ID` con el Site ID de ese sitio y la variable `NETLIFY_BASE_URL` con la URL completa de ese sitio.
4. En **Settings → Secrets and variables → Actions** crea `NETLIFY_AUTH_TOKEN`. En Netlify está en **User settings → Applications → Personal access tokens**. `GITHUB_TOKEN` no se crea: GitHub lo entrega en cada ejecución.

El manifiesto del repositorio sigue usando rutas del mismo origen. `npm run build` no publica en Netlify.
