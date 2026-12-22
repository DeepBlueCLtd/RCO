// Writes how many tests ran and failed to test-results/summary.json, for the
// pull request preview comment (.github/workflows/pr-preview.yml).
import fs from 'node:fs'
import path from 'node:path'
import type { FullConfig, Reporter, Suite } from '@playwright/test/reporter'

const FILE = path.join(__dirname, '..', 'test-results', 'summary.json')

export default class SummaryReporter implements Reporter {
  private suite?: Suite

  onBegin(_config: FullConfig, suite: Suite): void {
    this.suite = suite
  }

  onEnd(): void {
    const tests = this.suite?.allTests() ?? []
    const failed = tests.filter((t) => t.outcome() === 'unexpected').length
    fs.mkdirSync(path.dirname(FILE), { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify({ failed, total: tests.length }))
  }
}
