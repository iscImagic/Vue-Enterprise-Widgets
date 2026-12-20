# Interacción entre archivos

Hay dos formas de llegar al mismo runtime. `index.html` abre la aplicación Vue y `App.vue` registra y monta los widgets a mano. `widget-demo.html` no usa esa aplicación: registra los widgets y deja que `autoMountWidgets` encuentre cada `data-widget` en el HTML.

Cada módulo de `src/runtime` tiene un `*.spec.ts` al lado que importa ese módulo y prueba su comportamiento. Esos specs no participan en el arranque de la página.

## Recorrido de un widget

```mermaid
flowchart TD
  indexHtml["index.html"]
  mainTs["src/main.ts"]
  appVue["src/App.vue"]
  demoHtml["widget-demo.html"]
  register["register-widgets.ts"]
  loadManifest["load-widget-manifest.ts"]
  validate["validate-widget-manifest.ts"]
  manifestTs["widget-manifest.ts"]
  manifestJson["public/widgets/manifest.json"]
  loader["widget-loader.ts"]
  registry["widget-registry.ts"]
  runtime["widget-runtime.ts"]
  autoMount["widget-auto-mount.ts"]
  contract["widget-contract.ts"]
  bundles["public/widgets/*.js"]

  indexHtml --> mainTs
  mainTs --> appVue
  appVue --> register
  appVue --> runtime
  demoHtml --> register
  demoHtml --> autoMount
  register --> loadManifest
  register --> loader
  register --> registry
  loadManifest --> manifestJson
  loadManifest --> validate
  validate --> manifestTs
  loader --> bundles
  loader --> contract
  autoMount --> runtime
  autoMount --> contract
  runtime --> registry
  runtime --> contract
  registry --> contract
```

1. `register-widgets.ts` pide el manifiesto. La URL por defecto es `/widgets/manifest.json`.
2. `load-widget-manifest.ts` hace `fetch`, y `validate-widget-manifest.ts` comprueba versión, nombres y rutas usando los tipos de `widget-manifest.ts`.
3. `widget-loader.ts` importa cada `entry` y exige un export `widgetModule` con `mount`. El tipo esperado vive en `widget-contract.ts`.
4. `widget-registry.ts` guarda el nombre, la descripción y el módulo. Si el lote trae un nombre vacío o repetido, no registra ninguno.
5. `widget-runtime.ts` busca el nombre en el registro, llama a `mount` y recuerda el elemento. `unmount` quita el widget de ese registro aunque el widget falle al desmontarse.
6. `App.vue` llama a `mountWidget` sobre los dos contenedores de la calculadora. `widget-auto-mount.ts` hace lo mismo con todos los `[data-widget]` y lee `data-widget-config` o `data-initial-value`.

`src/main.ts` también conecta Pinia, Vue Router y `src/assets/styles/main.css`. El router no declara rutas y el store `src/stores/counter.ts` no entra en este recorrido.

## De dónde salen los bundles

```mermaid
flowchart LR
  calcIndex["calculator/index.ts"]
  calcEntry["calculator/entry.ts"]
  formVue["ContactForm.vue"]
  formIndex["contact-form/index.ts"]
  formEntry["contact-form/entry.ts"]
  contract["src/runtime/widget-contract.ts"]
  pkg["packages/widget-contract"]
  calcJs["public/widgets/calculator.js"]
  formJs["public/widgets/contact-form.js"]
  externos["external-contact-widget.js y external-react-widget.js"]
  manifestJson["public/widgets/manifest.json"]

  calcIndex --> contract
  formIndex --> contract
  formVue --> formIndex
  calcIndex --> calcEntry
  formIndex --> formEntry
  calcEntry --> calcJs
  formEntry --> formJs
  pkg -.-> contract
  calcJs --> manifestJson
  formJs --> manifestJson
  externos --> manifestJson
```

`calculator/index.ts` y `contact-form/index.ts` implementan `WidgetModule`. Cada `entry.ts` reexporta ese objeto como `widgetModule`, que es el nombre que busca el loader. `npm run build:widget` compila esos dos entry points a `public/widgets`.

Los archivos `external-contact-widget.js` y `external-react-widget.js` no tienen fuente en este repositorio. Llegan ya compilados y el manifiesto los lista junto a los widgets internos. El paquete `packages/widget-contract` documenta el mismo contrato para esos equipos externos. La línea punteada indica que describe las mismas interfaces que `src/runtime/widget-contract.ts`; el runtime de este repo importa el archivo local, no el paquete.
