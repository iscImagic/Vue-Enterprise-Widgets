# Prueba de Netlify Blobs

Esta prueba comprueba que un bundle compilado puede vivir en Netlify Blobs y servirse desde el mismo origen de Development. QA y Production no entran en esta prueba.

El store site-wide se llama `widget-releases`. La clave de un archivo es `<widget>/<versión>/<archivo>`, por ejemplo `calculator/1.2.0/calculator.js`. Una versión publicada no se pisa.

## Qué tiene que estar publicado

Development necesita la Edge Function `widget-blobs`. `npm run publish:manifest` la copia a `dist/release` junto con `netlify.toml`. El deploy actual de Development incluye esa carpeta.

Si un archivo no está en Blobs, la función deja pasar el archivo estático del deploy. `/widgets/manifest.json` sigue saliendo del deploy.

## Subir un bundle

En la carpeta del bundle tienen que estar `<widget>.js` y, si aplica, `<widget>.css`.

En PowerShell:

```powershell
$env:NETLIFY_SITE_ID = "<site id de Development>"
$env:NETLIFY_AUTH_TOKEN = "<token>"
npm run upload:widget-blob -- --name calculator --version 1.2.0 --dir public/widgets/calculator/1.2.0
```

No pegues el token en el chat ni lo subas al repositorio. El script se detiene si esa versión ya existe en el store.

El `public/widgets/calculator/1.2.0/` local puede ser un resto viejo. Para la prueba usa el bundle real publicado, o el resultado de `npm run build:widget` sobre el commit de esa versión.

## Cómo verificar

1. En Netlify, abre **Data & storage → Blobs** del sitio de Development y confirma las claves subidas.
2. Abre `https://widgets.example.com/widgets/calculator/1.2.0/calculator.js`, usando la URL de Development.
3. En las cabeceras de esa respuesta tiene que aparecer `X-Widget-Source: blob`.
4. Recarga la página del CMS o el demo y confirma que el widget sigue montando.

Si la cabecera no aparece, Development todavía está sirviendo el archivo estático: falta publicar la Edge Function o subir el blob.
