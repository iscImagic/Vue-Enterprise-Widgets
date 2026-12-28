import { describe, expect, it } from 'vitest'
import {
  assertPromotableWidgetRun,
  parseRunId,
  type ArtifactSummary,
  type WorkflowRunSummary,
} from './widget-artifact'

const successfulRun: WorkflowRunSummary = {
  id: 42,
  head_sha: 'abc123',
  head_branch: 'main',
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  path: '.github/workflows/ci.yml',
  html_url: 'https://github.com/example/repo/actions/runs/42',
}

const artifact: ArtifactSummary = {
  name: 'widgets-build',
  expired: false,
}

describe('parseRunId', () => {
  it('accepts a numeric run id', () => {
    expect(parseRunId(' 51870074470 ')).toBe('51870074470')
  })

  it('rejects a missing or non-numeric run id', () => {
    expect(() => parseRunId(undefined)).toThrow('Set a numeric GitHub Actions run id.')
    expect(() => parseRunId('widgets-build')).toThrow('Set a numeric GitHub Actions run id.')
  })
})

describe('assertPromotableWidgetRun', () => {
  it('returns the commit of a successful main CI run that still has the artifact', () => {
    expect(assertPromotableWidgetRun(successfulRun, [artifact])).toEqual({ sha: 'abc123' })
  })

  it('rejects a run that is not the main CI push', () => {
    expect(() =>
      assertPromotableWidgetRun({ ...successfulRun, path: '.github/workflows/release.yml' }, [
        artifact,
      ]),
    ).toThrow('belongs to .github/workflows/release.yml')

    expect(() =>
      assertPromotableWidgetRun({ ...successfulRun, head_branch: 'develop' }, [artifact]),
    ).toThrow('from branch "develop"')

    expect(() =>
      assertPromotableWidgetRun({ ...successfulRun, event: 'pull_request' }, [artifact]),
    ).toThrow('triggered by "pull_request"')
  })

  it('rejects a run that has not finished successfully', () => {
    expect(() =>
      assertPromotableWidgetRun({ ...successfulRun, status: 'in_progress', conclusion: null }, [
        artifact,
      ]),
    ).toThrow('still in_progress')

    expect(() =>
      assertPromotableWidgetRun({ ...successfulRun, conclusion: 'failure' }, [artifact]),
    ).toThrow('finished with conclusion "failure"')
  })

  it('rejects a missing or expired artifact', () => {
    expect(() => assertPromotableWidgetRun(successfulRun, [])).toThrow(
      'does not include the widgets-build artifact',
    )

    expect(() =>
      assertPromotableWidgetRun(successfulRun, [{ name: 'widgets-build', expired: true }]),
    ).toThrow('has expired')
  })
})
