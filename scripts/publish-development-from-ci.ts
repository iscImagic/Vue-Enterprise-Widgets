import { spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  downloadWidgetArtifact,
  installWidgetArtifact,
  waitForMainCiRun,
} from './fetch-widget-artifact'

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim()

  if (!value) {
    throw new Error(`Set ${name}.`)
  }

  return value
}

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  })

  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed.`)
  }
}

async function publishDevelopmentFromCi() {
  const repository = requiredEnv('GITHUB_REPOSITORY')
  const sha = requiredEnv('GITHUB_SHA')
  const resolved = await waitForMainCiRun(repository, sha)
  const artifactDir = mkdtempSync(join(tmpdir(), 'widgets-build-'))

  downloadWidgetArtifact(repository, String(resolved.run.id), artifactDir)
  installWidgetArtifact(artifactDir)

  run('npm', ['run', 'publish:manifest'])
  run('npx', [
    '--yes',
    'netlify-cli',
    'deploy',
    '--prod',
    '--no-build',
    '--cwd',
    'dist/release',
    '--dir',
    '.',
    `--site=${requiredEnv('NETLIFY_SITE_ID')}`,
  ])

  console.log(`Published Development from CI run ${resolved.run.id}.`)
}

publishDevelopmentFromCi().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
