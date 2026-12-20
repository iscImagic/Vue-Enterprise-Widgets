# ADR-001: Contrato de ciclo de vida de los widgets

- **Estado:** Aceptada
- **Contexto:** La plataforma debe permitir integrar widgets en diferentes CMS sin acoplar el runtime a la implementación interna de cada widget.

## Decisión

Cada widget implementará un contrato común con un método `mount(element, options)` y devolverá una instancia con un método `unmount()`.

Cada widget será responsable de crear, administrar y desmontar su propia aplicación Vue. El runtime interactuará con el widget mediante el contrato, sin depender de sus componentes internos.

## Consecuencias positivas

- El runtime puede montar y desmontar widgets mediante una interfaz uniforme.
- Los widgets mantienen separada su lógica de presentación.
- La arquitectura prepara el proyecto para distribuir widgets como bundles independientes.
- Es posible probar el runtime sin depender de la implementación visual de cada widget.

## Limitaciones y trabajo pendiente

- Los widgets todavía se encuentran dentro del mismo proyecto y no se publican como bundles independientes.
- La carga remota de módulos, el manejo de errores y la compatibilidad entre versiones de dependencias están pendientes.
- La independencia de los bundles deberá validarse mediante pruebas de compilación y carga.

## Evidencia actual

La calculadora se registró y montó correctamente en la aplicación Vue. La suma funcionó con una configuración inicial y no se observaron errores en la consola del navegador.
