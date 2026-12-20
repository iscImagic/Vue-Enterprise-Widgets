export const widgetModule = {
  mount(element, options = {}) {
    const button = document.createElement('button')
    const counter = document.createElement('p')

    let count = options.config?.initialValue ?? 0

    button.textContent = 'Incrementar contador'
    counter.textContent = `Contador: ${count}`

    button.addEventListener('click', () => {
      count++
      counter.textContent = `Contador: ${count}`
    })

    element.append(button, counter)

    return {
      unmount() {
        element.replaceChildren()
      },
    }
  },
}
