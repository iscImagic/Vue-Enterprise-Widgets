export const WIDGET_ARTIFACT_NAME = 'widgets-build'
export const CI_WORKFLOW_PATH = '.github/workflows/ci.yml'

export interface WorkflowRunSummary {
  id: number
  head_sha: string
  head_branch: string
  event: string
  status: string
  conclusion: string | null
  path: string
  html_url: string
}

export interface ArtifactSummary {
  name: string
  expired: boolean
}

export function parseRunId(value: string | undefined): string {
  const runId = value?.trim() ?? ''

  if (!/^\d+$/.test(runId)) {
    throw new Error('Set a numeric GitHub Actions run id.')
  }

  return runId
}

export function assertPromotableWidgetRun(
  run: WorkflowRunSummary,
  artifacts: ArtifactSummary[],
): { sha: string } {
  if (run.path !== CI_WORKFLOW_PATH) {
    throw new Error(`Workflow run ${run.id} belongs to ${run.path}, not ${CI_WORKFLOW_PATH}.`)
  }

  if (run.head_branch !== 'main') {
    throw new Error(`Workflow run ${run.id} is from branch "${run.head_branch}", not main.`)
  }

  if (run.event !== 'push') {
    throw new Error(`Workflow run ${run.id} was triggered by "${run.event}", not a push to main.`)
  }

  if (run.status !== 'completed') {
    throw new Error(`Workflow run ${run.id} is still ${run.status}. Wait until CI finishes.`)
  }

  if (run.conclusion !== 'success') {
    throw new Error(
      `Workflow run ${run.id} finished with conclusion "${run.conclusion ?? 'unknown'}".`,
    )
  }

  const artifact = artifacts.find((item) => item.name === WIDGET_ARTIFACT_NAME)

  if (!artifact) {
    throw new Error(`Workflow run ${run.id} does not include the ${WIDGET_ARTIFACT_NAME} artifact.`)
  }

  if (artifact.expired) {
    throw new Error(`The ${WIDGET_ARTIFACT_NAME} artifact from workflow run ${run.id} has expired.`)
  }

  return { sha: run.head_sha }
}
