import {
  Teleport as e,
  createApp as t,
  createBlock as n,
  createElementBlock as r,
  createElementVNode as i,
  defineComponent as a,
  openBlock as o,
  ref as s,
  unref as c,
  useId as l,
} from 'vue'
//#region src/widgets/overlay-demo/OverlayDemo.vue?vue&type=script&setup=true&lang.ts
var u = { class: 'overlay-demo' },
  d = ['popovertarget'],
  f = ['id'],
  p = /* @__PURE__ */ a({
    __name: 'OverlayDemo',
    props: { overlayRoot: {} },
    setup(t) {
      let a = s(null),
        p = l()
      function m() {
        a.value?.showModal()
      }
      function h() {
        a.value?.close()
      }
      return (s, l) => (
        o(),
        r('section', u, [
          i(
            'button',
            {
              type: 'button',
              class: 'overlay-demo__button',
              onClick: m,
            },
            'Abrir modal',
          ),
          i(
            'button',
            {
              type: 'button',
              class: 'overlay-demo__button',
              popovertarget: c(p),
            },
            ' Abrir popover ',
            8,
            d,
          ),
          i(
            'dialog',
            {
              ref_key: 'dialog',
              ref: a,
              class: 'overlay-demo__dialog',
            },
            [
              (l[0] ||= i('p', null, 'Modal del widget', -1)),
              i(
                'button',
                {
                  type: 'button',
                  class: 'overlay-demo__dialog-button',
                  onClick: h,
                },
                ' Cerrar modal ',
              ),
            ],
            512,
          ),
          i(
            'div',
            {
              id: c(p),
              class: 'overlay-demo__popover',
              popover: 'auto',
            },
            [...(l[1] ||= [i('p', null, 'Popover del widget', -1)])],
            8,
            f,
          ),
          (o(),
          n(
            e,
            { to: t.overlayRoot },
            [
              (l[2] ||= i(
                'p',
                { class: 'overlay-demo__teleport' },
                'Contenido teletransportado',
                -1,
              )),
            ],
            8,
            ['to'],
          )),
        ])
      )
    },
  }),
  m = {
    mount(e, n) {
      let r = n?.overlayRoot
      if (!r) throw Error('Widget "overlay-demo" requires an overlay root.')
      let i = t(p, { overlayRoot: r })
      return (
        i.mount(e),
        {
          unmount() {
            i.unmount()
          },
        }
      )
    },
  }
//#endregion
export { m as widgetModule }
