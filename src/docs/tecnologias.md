# Tecnologías del proyecto

La plataforma separa tres piezas: la aplicación anfitriona, el runtime que monta widgets y los bundles que cada equipo publica. TypeScript describe el contrato. Vite construye la aplicación y los bundles. Vue es el framework de la anfitriona y de los widgets internos. El runtime no importa Vue para montar un widget: solo llama a `mount` y `unmount`.

## Cómo se entrelazan

```mermaid
flowchart TD
  codigo["TypeScript, Vue y CSS"]
  hooks["Husky, lint-staged y commitlint"]
  oxlint["Oxlint"]
  eslint["ESLint"]
  prettier["Prettier"]
  vitest["Vitest y jsdom"]
  vueTsc["vue-tsc"]
  viteApp["Vite: aplicación"]
  viteWidget["Vite: bundles de widgets"]
  playwright["Playwright"]
  acciones["GitHub Actions"]

  codigo --> hooks
  hooks --> eslint
  hooks --> prettier
  codigo --> oxlint
  codigo --> eslint
  codigo --> vitest
  codigo --> vueTsc
  vueTsc --> viteApp
  codigo --> viteWidget
  viteApp --> playwright
  acciones --> oxlint
  acciones --> eslint
  acciones --> vueTsc
  acciones --> viteApp
```

En local, un commit pasa por Husky: commitlint revisa el mensaje, y lint-staged ejecuta ESLint y Prettier sobre los archivos preparados. `npm run lint` corre Oxlint y después ESLint. `npm run build` type-checkea con vue-tsc y luego Vite empaqueta la aplicación. `npm run build:widget` usa el mismo Vite, en modo librería, para emitir `calculator.js` y `contact-form.js` en `public/widgets`. Esos archivos, más los bundles externos, los carga el runtime en el navegador con `import()`.

GitHub Actions, en cada push o pull request hacia `main` o `develop`, instala dependencias, ejecuta el lint y construye la aplicación.

## Aplicación y widgets

| Tecnología     | Función en este proyecto                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript     | Tipa el contrato, el manifiesto, el registro y los widgets. Los bundles externos solo tienen que cumplir las interfaces.                                                                  |
| Vue 3          | Dibuja la anfitriona en `App.vue`. La calculadora y el formulario de contacto crean su propia aplicación Vue dentro del elemento que les entrega el runtime.                              |
| Vite           | Sirve el desarrollo, empaqueta la aplicación y compila los widgets internos como módulos ES. Vue queda fuera del bundle del widget (`external: ['vue']`) para que el anfitrión lo aporte. |
| Tailwind CSS 4 | Estiliza la aplicación mediante `@tailwindcss/vite` y `src/assets/styles/main.css`. El runtime de widgets no depende de estas clases.                                                     |
| Pinia          | Está activado en `src/main.ts`. El store `src/stores/counter.ts` pertenece al esqueleto inicial y el flujo de widgets no lo usa.                                                          |
| Vue Router     | Está activado en `src/main.ts` con una lista de rutas vacía. El montaje de widgets no pasa por el router.                                                                                 |

`widget-demo.html` no arranca esa aplicación Vue. Importa el runtime directo y busca elementos con `data-widget`. Los widgets Vue de esa página resuelven `vue` con un import map hacia unpkg. El widget de React trae su propio runtime dentro del bundle.

## Contrato compartido

`packages/widget-contract` publica las interfaces `WidgetMountOptions`, `WidgetInstance` y `WidgetModule` para equipos que construyen widgets fuera de este repositorio. `src/runtime/widget-contract.ts` repite esas mismas interfaces y es el archivo que importan el runtime y los widgets de este repo. Un bundle compatible exporta `widgetModule` con `mount(element, options)` y devuelve `{ unmount() }`.

## Calidad

| Tecnología            | Función en este proyecto                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Oxlint                | Primer lint del comando `npm run lint`. Aplica reglas de corrección, incluidas las de Vitest, y omite `public/widgets` porque ahí viven los compilados. |
| ESLint                | Segundo lint. Revisa Vue, TypeScript y las pruebas de `src/**/__tests__`. El plugin de Oxlint evita duplicar reglas que Oxlint ya cubre.                |
| Prettier              | Formatea el código. `eslint-config-prettier` impide que ESLint discuta el formato.                                                                      |
| vue-tsc               | Comprueba los tipos de los componentes Vue antes del build de la aplicación.                                                                            |
| Vitest                | Pruebas unitarias del runtime y de `App.vue`, en jsdom. `@vue/test-utils` monta el componente de la anfitriona.                                         |
| Playwright            | Pruebas de extremo a extremo del flujo en el navegador. El workflow actual de CI no las ejecuta.                                                        |
| Husky y lint-staged   | Enganchan lint y formato al commit.                                                                                                                     |
| commitlint            | Exige mensajes Conventional Commits, con líneas de cuerpo de hasta 100 caracteres.                                                                      |
| npm-run-all2          | Encadena los scripts `lint:*` y paraleliza el type-check con el build.                                                                                  |
| Node.js 22.18 o 24.12 | Versión exigida en `package.json`. CI usa Node 24.                                                                                                      |
