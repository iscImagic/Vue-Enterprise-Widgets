import { installWidgetArtifact } from './fetch-widget-artifact'

const source = process.env.WIDGET_ARTIFACT_DIR?.trim()

if (!source) {
  console.error('Set WIDGET_ARTIFACT_DIR.')
  process.exitCode = 1
} else {
  installWidgetArtifact(source)
  console.log(`Installed widget artifact from ${source}.`)
}
