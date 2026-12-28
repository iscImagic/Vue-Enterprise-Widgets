import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertPromotableWidgetRun,
  CI_WORKFLOW_PATH,
  parseRunId,
  WIDGET_ARTIFACT_NAME,
  type ArtifactSummary,
  type WorkflowRunSummary,
} from './widget-artifact'

interface WorkflowRunsResponse {
  workflow_runs: WorkflowRunSummary[]
}

interface ArtifactsResponse {
  artifacts: ArtifactSummary[]
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim()

  if (!value) {
    throw new Error(`Set ${name}.`)
  }

  return value
}

function githubToken(): string {
  return process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || ''
}

async function githubJson<T>(path: string): Promise<T> {
  const token = githubToken()

  if (!token) {
    throw new Error('Set GITHUB_TOKEN.')
  }

  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  })

  if (response.status === 404) {
    throw new Error(`GitHub Actions resource was not found: ${path}`)
  }

  if (!response.ok) {
    throw new Error(`GitHub API request failed (${response.status}): ${path}`)
  }

  return (await response.json()) as T
}

export async function fetchWorkflowRun(
  repository: string,
  runId: string,
): Promise<WorkflowRunSummary> {
  try {
    return await githubJson<WorkflowRunSummary>(`/repos/${repository}/actions/runs/${runId}`)
  } catch (error) {
    if (error instanceof Error && error.message.includes('was not found')) {
      throw new Error(`Workflow run ${runId} was not found.`)
    }

    throw error
  }
}

export async function fetchRunArtifacts(
  repository: string,
  runId: string,
): Promise<ArtifactSummary[]> {
  const response = await githubJson<ArtifactsResponse>(
    `/repos/${repository}/actions/runs/${runId}/artifacts?per_page=100`,
  )

  return response.artifacts
}

export async function resolvePromotableWidgetRun(repository: string, runId: string) {
  const run = await fetchWorkflowRun(repository, runId)
  const artifacts = await fetchRunArtifacts(repository, runId)

  return {
    run,
    ...assertPromotableWidgetRun(run, artifacts),
  }
}

function sleep(ms: number) {
  return new Promise((resolveSleep) => {
    setTimeout(resolveSleep, ms)
  })
}

export async function waitForMainCiRun(repository: string, sha: string) {
  const deadline = Date.now() + 20 * 60 * 1000

  while (Date.now() < deadline) {
    const response = await githubJson<WorkflowRunsResponse>(
      `/repos/${repository}/actions/workflows/ci.yml/runs?head_sha=${sha}&event=push&branch=main&per_page=20`,
    )
    const runs = response.workflow_runs.filter((run) => run.path === CI_WORKFLOW_PATH)

    const successful = runs.find(
      (run) => run.status === 'completed' && run.conclusion === 'success',
    )

    if (successful) {
      const artifacts = await fetchRunArtifacts(repository, String(successful.id))
      const resolved = assertPromotableWidgetRun(successful, artifacts)

      return { run: successful, ...resolved }
    }

    const failed = runs.find((run) => run.status === 'completed' && run.conclusion !== 'success')
    const pending = runs.some((run) => run.status !== 'completed')

    if (failed && !pending) {
      throw new Error(
        `CI workflow run ${failed.id} for ${sha} finished with conclusion "${failed.conclusion ?? 'unknown'}".`,
      )
    }

    await sleep(20_000)
  }

  throw new Error(`Timed out waiting for the main CI run of ${sha}.`)
}

export function downloadWidgetArtifact(repository: string, runId: string, destination: string) {
  rmSync(destination, { recursive: true, force: true })
  mkdirSync(destination, { recursive: true })

  const result = spawnSync(
    'gh',
    [
      'run',
      'download',
      runId,
      '--repo',
      repository,
      '--name',
      WIDGET_ARTIFACT_NAME,
      '--dir',
      destination,
    ],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        GH_TOKEN: githubToken(),
      },
    },
  )

  if (result.status !== 0) {
    throw new Error(
      `Could not download the ${WIDGET_ARTIFACT_NAME} artifact from workflow run ${runId}.`,
    )
  }
}

export function installWidgetArtifact(source: string, publicDir = 'public') {
  const widgetsSource = resolve(source, 'widgets')
  const runtimeSource = resolve(source, 'runtime')
  const widgetsDestination = resolve(publicDir, 'widgets')
  const runtimeDestination = resolve(publicDir, 'runtime')

  rmSync(widgetsDestination, { recursive: true, force: true })
  rmSync(runtimeDestination, { recursive: true, force: true })
  mkdirSync(publicDir, { recursive: true })
  cpSync(widgetsSource, widgetsDestination, { recursive: true })
  cpSync(runtimeSource, runtimeDestination, { recursive: true })
}

function writeOutput(name: string, value: string) {
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`)
  }
}

async function main() {
  const repository = requiredEnv('GITHUB_REPOSITORY')
  const runId = parseRunId(process.env.WIDGET_RUN_ID)
  const destination = requiredEnv('WIDGET_ARTIFACT_DIR')
  const resolved = await resolvePromotableWidgetRun(repository, runId)

  downloadWidgetArtifact(repository, runId, destination)
  writeOutput('sha', resolved.sha)
  writeOutput('run_id', runId)

  console.log(`Using widget artifact from ${resolved.run.html_url} at ${resolved.sha}.`)
}

if (process.argv[1]?.includes('fetch-widget-artifact')) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
