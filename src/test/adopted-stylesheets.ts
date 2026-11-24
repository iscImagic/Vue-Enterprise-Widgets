const adopted = new WeakMap<object, CSSStyleSheet[]>()

for (const prototype of [ShadowRoot.prototype, Document.prototype]) {
  if (Object.getOwnPropertyDescriptor(prototype, 'adoptedStyleSheets')?.get) continue

  Object.defineProperty(prototype, 'adoptedStyleSheets', {
    configurable: true,
    get(this: object) {
      return adopted.get(this) ?? []
    },
    set(this: object, sheets: CSSStyleSheet[]) {
      adopted.set(this, [...sheets])
    },
  })
}
