import {
  createApp as e,
  createCommentVNode as t,
  createElementBlock as n,
  createElementVNode as r,
  defineComponent as i,
  openBlock as a,
  ref as o,
  toDisplayString as s,
  unref as c,
  useId as l,
  vModelText as u,
  withDirectives as d,
} from 'vue'
//#region src/widgets/calculator/CalculatorWidget.vue?vue&type=script&setup=true&lang.ts
var f = { class: 'calculator-widget' },
  p = { class: 'calculator-widget__form' },
  m = ['for'],
  h = ['id'],
  g = ['for'],
  _ = ['id'],
  v = {
    key: 0,
    class: 'calculator-widget__result',
  },
  y = /* @__PURE__ */ i({
    __name: 'CalculatorWidget',
    props: { initialValue: { default: 0 } },
    setup(e) {
      let i = e,
        y = l(),
        b = o(i.initialValue),
        x = o(0),
        S = o(null)
      function C() {
        S.value = b.value + x.value
      }
      return (e, i) => (
        a(),
        n('section', f, [
          (i[2] ||= r('h2', { class: 'calculator-widget__title' }, 'Calculadora', -1)),
          r('div', p, [
            r('label', { for: `${c(y)}-first` }, 'Primer número', 8, m),
            d(
              r(
                'input',
                {
                  id: `${c(y)}-first`,
                  'onUpdate:modelValue': (i[0] ||= (e) => (b.value = e)),
                  class: 'calculator-widget__input',
                  type: 'number',
                },
                null,
                8,
                h,
              ),
              [[u, b.value, void 0, { number: !0 }]],
            ),
            r('label', { for: `${c(y)}-second` }, 'Segundo número', 8, g),
            d(
              r(
                'input',
                {
                  id: `${c(y)}-second`,
                  'onUpdate:modelValue': (i[1] ||= (e) => (x.value = e)),
                  class: 'calculator-widget__input',
                  type: 'number',
                },
                null,
                8,
                _,
              ),
              [[u, x.value, void 0, { number: !0 }]],
            ),
            r(
              'button',
              {
                class: 'calculator-widget__button',
                type: 'button',
                onClick: C,
              },
              'Sumar',
            ),
          ]),
          S.value === null ? t('', !0) : (a(), n('p', v, 'Resultado: ' + s(S.value), 1)),
        ])
      )
    },
  }),
  b = {
    mount(t, n) {
      let r = Number(n?.config?.initialValue ?? 0),
        i = e(y, { initialValue: r })
      return (
        i.mount(t),
        {
          unmount() {
            i.unmount()
          },
        }
      )
    },
  }
//#endregion
export { b as widgetModule }
