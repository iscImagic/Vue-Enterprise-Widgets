import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const widgets = ['calculator', 'contact-form', 'overlay-demo']
const viteBin = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))

for (const widget of widgets) {
  const result = spawnSync(process.execPath, [viteBin, 'build', '--mode', 'widget'], {
    stdio: 'inherit',
    env: { ...process.env, WIDGET: widget },
  })

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}
