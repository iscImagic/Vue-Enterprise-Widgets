# CMS Widget Platform

A framework-agnostic widget integration platform built with **TypeScript, Vite, and a shared public contract**. It enables independently developed frontend widgets to be registered, loaded, mounted, and unmounted through a common runtime.

The project currently demonstrates integration between **Vue 3 and React** widgets on the same page, without requiring framework-specific changes to the central runtime.

## Overview

CMS Widget Platform explores an architecture for distributing reusable frontend widgets to content management systems such as Sitefinity and WordPress.

The platform separates widget development from widget integration. Independent teams can build their widgets in separate projects, produce JavaScript bundles and associated CSS files, and register them through a shared manifest.

The runtime relies on a small public contract instead of depending directly on each widget's framework. Each widget is mounted inside its own Shadow DOM to isolate its styles from the host page and other widgets.

## Problem

When widgets are developed independently, each one may introduce its own build configuration, dependencies, integration logic, and release process.

As the number of widgets grows, this can lead to:

- Duplicated configuration and integration code.
- Inconsistent widget interfaces.
- More complex deployment processes.
- Increased maintenance overhead.
- Framework dependencies leaking into the central application.
- Greater risk of regressions when introducing new widgets.
- CSS conflicts between widgets and the host CMS.

## Proposed Solution

The platform provides a shared runtime and a public widget contract that define how widgets integrate with their host environment.

The architecture separates four responsibilities:

1. **Widget development:** teams implement widgets using their preferred frontend framework.
2. **Widget distribution:** each team produces a JavaScript bundle and, when needed, separate CSS files.
3. **Widget integration:** the central runtime discovers widgets through a manifest and manages their lifecycle.
4. **Style isolation:** the runtime creates an independent Shadow DOM for each widget and loads its declared styles inside it.

### Main goals

- Support independently developed widgets.
- Define a framework-agnostic integration contract.
- Load widgets dynamically through a manifest.
- Centralize widget registration and lifecycle management.
- Support configuration through HTML attributes and JSON.
- Isolate widget styles using Shadow DOM.
- Load CSS resources through manifest configuration.
- Validate widget registrations and handle mounting failures.
- Version each internal widget independently and publish its bundle under that version.
- Reject a widget whose runtime compatibility range does not match the current runtime.
- Load widget resources only from the page origin or from an explicit allowlist.
- Provide automated unit tests and Playwright tests for the demo page.
- Establish a foundation for independent versioning and automated releases.

## Architecture

```text
                    CMS / Host Page
                          |
                          v
                    Widget Manifest
                          |
                          v
                     Shared Runtime
                          |
                 +--------+--------+
                 |        |        |
                 v        v        v
             Vue Widget React   Other Frameworks
                 |        |        |
                 +--------+--------+
                          |
                    Public Contract
                          |
                          v
                  Widget Lifecycle
                          |
                          v
                    Shadow DOM
                    /         \
               CSS Styles   Framework App
```

The public contract defines how a widget is mounted and how its resources are released. The runtime does not need to know the framework used internally by a widget.

Each widget is registered by name and loaded from its configured JavaScript entry. Internal widgets are published at a versioned path, such as `/widgets/calculator/1.1.0/calculator.js`.

The runtime creates an independent Shadow Root for each widget instance. Its CSS resources are loaded inside that root, helping prevent global styles from the host page or other widgets from affecting its internal elements.

## Public Widget Contract

The shared contract is provided by the package:

`@cms-widget-platform/widget-contract`

Every compatible widget bundle must expose a named export called `widgetModule`.

The contract defines three interfaces:

- `WidgetMountOptions`: optional properties and widget-specific configuration.
- `WidgetInstance`: lifecycle handle returned by the widget.
- `WidgetModule`: interface implemented by every compatible widget.

Conceptually, a widget implements the following interface:

```typescript
export interface WidgetMountOptions {
  props?: Record<string, unknown>
  config?: Record<string, unknown>
  locale?: string
  dir?: 'ltr' | 'rtl' | 'auto'
  nonce?: string
  overlayRoot?: HTMLElement
}

export interface WidgetInstance {
  update?(options: WidgetMountOptions): void
  unmount(): void
}

export interface WidgetModule {
  mount(element: HTMLElement, options?: WidgetMountOptions): WidgetInstance
}
```

### Lifecycle

**Mount**

The runtime provides an HTML element and optional configuration. The widget initializes its framework application inside the container created within its Shadow Root.

Widget styles are loaded before the framework application is mounted.

**Unmount**

The widget releases its framework resources and removes its content. The runtime removes the widget from its mounted-widget registry, including when the widget's `unmount()` method throws.

Widgets should not remove content owned by the host page or other widgets.

**Update**

`update` is optional. When `data-widget-config`, `data-initial-value`, `lang`, `dir`, or `nonce` changes on a mounted host, the runtime calls `update` with the current options. A widget that does not implement `update` keeps its current state. The runtime does not mount it again.

`locale`, `dir`, and `nonce` come from the host element. When the host does not set one of them, the value comes from the document element.

**Events**

A widget notifies the host page with `emitWidgetEvent`. The event uses `bubbles: true` and `composed: true`, so it crosses the shadow root. The runtime does not listen to these events or dispatch them again.

The public contract remains framework-agnostic and does not expose Shadow DOM implementation details to individual widget projects.

## Framework Support

### Vue 3

The Vue example demonstrates a widget developed in a separate Vite project.

The widget uses Vue's `createApp()` to mount its component and `app.unmount()` to release it. Vue is included in the generated bundle, so the host page does not provide it.

### React

The React example demonstrates the same contract using React's `createRoot()` and `root.unmount()`.

React and React DOM are included in the example's generated bundle so the central runtime does not need to provide React through an import map.

### Framework independence

Both examples expose the same `widgetModule` interface. The central runtime loads them without framework-specific integration code.

This demonstrates compatibility between Vue and React; it does not imply that every framework or third-party library has already been tested.

## Manifest Configuration

The catalog that ships with the application is `public/widgets/manifest.json`. Every `entry` and stylesheet in that file is a same-origin path. `widget-demo.html` loads `demo/manifest.json` instead. That file repeats the deployed widgets and adds entries that exist only for the local demo. Vite does not copy `demo/manifest.json` into the production build.

Example of a deployed entry:

```json
{
  "version": "1.0.0",
  "widgets": [
    {
      "name": "calculator",
      "version": "1.1.0",
      "description": "Calculadora de suma",
      "entry": "/widgets/calculator/1.1.0/calculator.js",
      "styles": ["/widgets/calculator/1.1.0/calculator.css"],
      "compatibility": {
        "runtime": "^1.0.0"
      }
    }
  ]
}
```

Each entry identifies a widget by its name, its own SemVer version, and the URL of its JavaScript bundle. The catalog `version` at the top of the file is the manifest version. It is not the version of any individual widget.

`compatibility.runtime` is a required SemVer range. The manifest is rejected when it is missing or is not a valid range. The runtime version is `1.0.0`. A widget is mounted only when that version satisfies the range. `^1.0.0` matches the current runtime. `^2.0.0` does not.

The same widget name can appear more than once when each entry has a different version. `data-widget` selects the name. `data-widget-version` selects an exact version. Without that attribute, the runtime mounts the highest version compatible with the current runtime.

The optional `styles` property declares CSS resources associated with a widget. These styles are loaded inside the widget's Shadow Root before mounting.

Stylesheet loading is cached per Shadow Root to avoid unnecessary duplicate requests when a widget is mounted again in the same host element.

The manifest is the integration point between independently built widgets and the central runtime.

## Widget versioning

Each internal widget owns its version in `src/widgets/<widget>/package.json`. The platform version in the root `package.json` stays independent.

`npm run build:widget` does three things:

1. Vite reads those package versions and writes each bundle to `public/widgets/<widget>/<version>/`.
2. Vite writes the CMS runtime to `public/runtime/cms-runtime.js`. That file exports `registerWidgets` and `autoMountWidgets`.
3. `npm run generate:manifest` copies the same version into both manifests. It rewrites `entry` and `styles` in `public/widgets/manifest.json` to the versioned bundles. `demo/manifest.json` keeps its local source paths. It fails if a referenced file is missing, or if the deployed manifest contains a URL that is not a same-origin path. Entries that exist only in `demo/manifest.json` stay there.

External widgets keep the version declared in their own project. Their manifest entries are maintained directly and are not overwritten by the generator.

## Resource origins

Widget script and stylesheet URLs must use `http:` or `https:`. A relative or same-origin URL is allowed. A different origin is allowed only when `registerWidgets` receives it in `allowedExternalOrigins`. Stylesheet files are read with `fetch`, so another origin must allow this page to read the file.

```typescript
await registerWidgets('/demo/manifest.json', {
  allowedExternalOrigins: ['http://127.0.0.1:4174'],
})
```

The application itself calls `registerWidgets()` without arguments and loads `/widgets/manifest.json`.

If one widget fails to load, the runtime reports that widget and continues with the others. Only the widgets that loaded are registered.

The local vanilla example lives in `external-widgets/vanilla-widget` and is served separately:

```bash
npm run dev:external
```

## Shadow DOM and CSS Isolation

The runtime uses the browser's Shadow DOM API to create an isolated DOM tree for each widget.

This provides several benefits:

- Global CSS selectors from the host page do not directly affect internal widget elements.
- Widget styles do not directly affect other widgets or the host page.
- Each widget can maintain its own CSS resources.
- Different frameworks can coexist without sharing a global styling scope.

Each widget receives a container inside its Shadow Root. Each CSS file in the manifest is fetched once. The runtime adopts that same `CSSStyleSheet` in every instance that uses it. `@font-face` rules from those files are adopted on the document, because a shadow root does not apply them. A stylesheet served from another origin must allow this page to read it.

The runtime resets `color`, `font`, and `line-height` on the shadow host so the page does not paint the widget. Custom properties still pass through the host element.

## Automatic Mounting and Configuration

The runtime can discover HTML elements marked with `data-widget`.

Example:

```html
<div data-widget="calculator" data-initial-value="10"></div>

<div data-widget="external-react-widget" data-widget-config='{"theme":"dark"}'></div>
```

The widget name must match an entry in the manifest and the runtime's registered widget definitions. `data-widget-version` is optional and requests one exact version of that name.

Configuration can be supplied through HTML data attributes or as a JSON object in `data-widget-config`.

Invalid JSON and non-object JSON configurations are rejected.

The automatic mounting process is asynchronous because widget bundles and their CSS resources must be loaded before mounting.

`cms-host.html` has the shape of a CMS template: page content, one content slot, the runtime script, and `/widgets/manifest.json`. It does not start the Vue application. The slot already contains a `data-widget` element. Removing that element is how the template drops the block, and the runtime cleans the widget up. Putting the element back mounts it again. This page stands in for a template. It is not a Sitefinity or WordPress installation.

## Error Handling and Lifecycle Management

The runtime includes safeguards for common integration failures:

- Rejects attempts to mount multiple widgets on the same element.
- Rejects mounting when a widget is not registered.
- Rejects mounting when the widget's runtime compatibility range does not match the current runtime.
- Rejects widget script and stylesheet URLs that use a disallowed protocol or origin.
- Creates an independent Shadow Root for each widget instance.
- Loads declared CSS resources before mounting.
- Cleans up the widget container when mounting fails.
- Removes widget instances from mounted-widget tracking structures during cleanup.
- Continues attempting to unmount other widgets when one widget fails.
- Allows an element to be reused after a mounting failure or cleanup.
- Includes unit tests for registration, mounting, configuration, compatibility, and lifecycle behavior.
- Includes Playwright tests that load the demo, check style isolation, unmount and remount the calculators, and exercise the CMS template stand-in.

The current implementation supports explicit cleanup through the returned cleanup function and `unmountAllWidgets()`. `autoMountWidgets()` also watches the root it receives. A `[data-widget]` element added inside that root is mounted. A mounted element removed from the page is cleaned up. Calling `autoMountWidgets()` again does not mount an element that already hosts a widget. Explicit cleanup leaves the host in place and does not mount it again.

## Project Structure

The central project contains the runtime, contract, widget implementations, tests, and public distribution files.

```text
Vue-Enterprise-Widgets/
├── packages/
│   └── widget-contract/
│       ├── src/
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── demo/
│   └── manifest.json
├── public/
│   └── widgets/
│       ├── manifest.json
│       ├── calculator/<version>/
│       ├── contact-form/<version>/
│       ├── external-contact-widget.js
│       ├── external-contact-widget.css
│       └── external-react-widget.js
├── external-widgets/
│   └── vanilla-widget/
├── scripts/
│   └── generate-widget-manifest.ts
├── src/
│   ├── runtime/
│   └── widgets/
│       ├── calculator/package.json
│       └── contact-form/package.json
├── cms-host.html
├── widget-demo.html
├── vite.config.ts
└── package.json
```

The Vue and React external examples are developed in separate projects. Their generated bundles and associated CSS files are copied into the central project's `public/widgets/` directory for the current integration demonstration.

The exact project structure may evolve as distribution and deployment workflows are improved.

## Technology Stack

### Core

- TypeScript
- Vite
- JavaScript
- Vue 3
- React
- Shadow DOM

### Testing and Code Quality

- Vitest
- Playwright
- ESLint
- Prettier
- Husky
- lint-staged
- semver, for runtime compatibility ranges

### Future Evaluation

- Google Tag Manager integration
- CI/CD and automated distribution
- Publishing each widget as an independently released package

## Development and Validation

Run the following commands from the central project root:

```bash
npm run type-check
npm run test:unit -- --run
npm run test:e2e
npm run build
npm run build:widget
```

These commands validate TypeScript, execute the unit tests, run the Playwright demo tests, build the central application, and generate the versioned widget bundles and their manifest entries.

To run the local demonstration:

```bash
npm run dev
```

Open `widget-demo.html` using the local Vite development server. Open `cms-host.html` to see the same runtime inside a static template.

Each external widget project must also be built independently.

### External Widget Integration Workflow

1. Create a separate project using the desired frontend framework.
2. Install `@cms-widget-platform/widget-contract`.
3. Implement and export `widgetModule`.
4. Configure Vite to generate an ES module bundle.
5. Generate the widget's CSS resources when required.
6. Bundle the widget's framework inside its JavaScript file. The host page does not provide Vue or React.
7. Copy the generated JavaScript and CSS files into `public/widgets/` for the current local demonstration, or serve them from an allowed origin.
8. Add the widget entry, version, optional styles, and `compatibility.runtime` to `public/widgets/manifest.json` when the bundle is served from this origin. Add it only to `demo/manifest.json` when it exists for the local demo.
9. If the bundle is served from another origin, pass that origin in `allowedExternalOrigins`.
10. Add a matching `data-widget` element to the demo page.
11. Verify mounting, interaction, style isolation, and cleanup in the browser.

For the current local setup, the public contract package is built and packaged as a local `.tgz` archive before being installed into the external projects.

## Current Limitations

The following capabilities remain outside the current implementation:

- A complete publishing workflow that releases each external bundle on its own.
- Automated deployment and distribution.
- Production CMS integration validation.
- End-to-end coverage beyond the local demo page, and performance testing.
- Complete isolation of inherited CSS properties and custom properties.

The current implementation demonstrates CSS loading and Shadow DOM isolation, but not every widget has a dedicated visual design yet.

## Roadmap

- [x] Define the public widget contract.
- [x] Implement dynamic widget loading through a manifest.
- [x] Implement runtime registration and lifecycle management.
- [x] Build and integrate an external Vue widget.
- [x] Build and integrate an external React widget.
- [x] Add unit tests for runtime behavior and failure handling.
- [x] Add manifest-based CSS loading.
- [x] Implement Shadow DOM-based style isolation.
- [x] Support asynchronous widget mounting and stylesheet loading.
- [x] Version internal widgets from their own `package.json` and write versioned bundles.
- [x] Check each widget's runtime compatibility range before mounting.
- [x] Restrict widget resource URLs to the page origin or an allowlist.
- [x] Add Playwright tests for demo loading, style isolation, and calculator remounting.
- [ ] Add dedicated styles to the remaining example widgets.
- [ ] Implement automatic cleanup for removed DOM containers.
- [ ] Publish external bundles through an independent release workflow.
- [ ] Evaluate CI/CD and automated deployments.
- [ ] Validate integration with a real CMS environment.

## Status

**Work in progress — versioned widgets, runtime compatibility, and demo end-to-end tests.**

The current proof of concept runs Vue, React, and a plain JavaScript widget through a shared contract and manifest. Internal widgets are built into versioned directories from their own `package.json`. The runtime checks compatibility before mounting, isolates styles with Shadow DOM, and loads remote resources only from allowed origins. Playwright covers the demo page.

The next iterations will focus on the remaining widget styles, lifecycle automation, independent publishing, and production readiness.
