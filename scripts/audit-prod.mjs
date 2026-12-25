#!/usr/bin/env node
// From the zhioua-os starter base. `pnpm run audit:prod` runs `pnpm audit --prod --json` (stdin closed, a timeout) and
// prints exactly one state:
//   CLEAN        pnpm audit exited 0 and the report holds all five counts at zero and no advisory (exit 0);
//   ADVISORIES   pnpm audit exited 0 or 1 and the report holds counts above zero: the counts, then each advisory's
//                package, severity, title and URL (exit 3);
//   UNVERIFIED   any other exit (a null one included), no output, not JSON, an error object, a report short of the
//                full shape, a timeout or a failed start (exit 2): no advisory data was read, so nothing is claimed.
// Exit 1 is left to pnpm's own failures (a missing script, a crash), so it never reads as a state. The supported
// shape is the npm audit report pnpm prints: `metadata.vulnerabilities` with info, low, moderate, high and critical
// as non-negative integers, and `advisories` as an object (required: a report without it is UNVERIFIED). It is not
// part of `verify`: a gate must not hinge on an advisory feed.
import { spawn } from 'node:child_process'
import { clearTimeout, setTimeout } from 'node:timers'
import { pnpmCommand } from './verify.mjs'

export const TIMEOUT = 120_000
const LEVELS = ['info', 'low', 'moderate', 'high', 'critical']
const NO_DATA = 'no advisory data was read'

// Runs `pnpm audit --prod --json` with stdin closed; resolves { code, stdout, timedOut, error }.
export function runAudit(pnpm, { timeout = TIMEOUT } = {}) {
  return new Promise((done) => {
    let stdout = ''
    let settled = false
    let timer = null
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      done({ code: null, stdout, ...result })
    }
    let child
    try {
      child = spawn(pnpm[0], [...pnpm.slice(1), 'audit', '--prod', '--json'], {
        stdio: ['ignore', 'pipe', 'inherit'],
        windowsHide: true,
      })
    } catch (error) {
      finish({ error: error.message })
      return
    }
    timer = setTimeout(() => {
      child.kill()
      finish({ timedOut: true })
    }, timeout)
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.on('error', (error) => finish({ error: error.message }))
    child.on('close', (code) => finish({ code }))
  })
}

// Report text shown as data: control characters replaced, absent fields named.
const shown = (value) =>
  [...String(value ?? 'unknown')]
    .map((char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 ? '?' : char))
    .join('')

// { state, exitCode, lines } for one audit run.
export function classify({ code = null, stdout = '', timedOut = false, error = null, timeout = TIMEOUT }) {
  const unverified = (why) => ({
    state: 'UNVERIFIED',
    exitCode: 2,
    lines: [`audit:prod UNVERIFIED: ${why}; ${NO_DATA}`],
  })
  if (error) return unverified(`pnpm audit did not start (${shown(error)})`)
  if (timedOut) return unverified(`pnpm audit timed out after ${timeout / 1000} s`)
  if (code !== 0 && code !== 1) return unverified(`pnpm audit exited ${shown(code)}`)
  const text = String(stdout).trim()
  if (!text) return unverified('pnpm audit printed nothing')
  let report
  try {
    report = JSON.parse(text)
  } catch {
    return unverified('pnpm audit did not print JSON')
  }
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    return unverified('the report is not a JSON object')
  }
  if (report.error !== undefined) {
    return unverified(`pnpm audit reported an error (${shown(JSON.stringify(report.error))})`)
  }
  const counts = report.metadata?.vulnerabilities
  if (!counts || !LEVELS.every((level) => Number.isInteger(counts[level]) && counts[level] >= 0)) {
    return unverified('the report holds no advisory counts (metadata.vulnerabilities)')
  }
  const advisories = report.advisories
  if (!advisories || typeof advisories !== 'object' || Array.isArray(advisories)) {
    return unverified('the report holds no advisories object')
  }
  const listed = Object.values(advisories)
  const total = LEVELS.reduce((sum, level) => sum + counts[level], 0)
  const summary = LEVELS.map((level) => `${level} ${counts[level]}`).join(', ')
  if (total === 0) {
    if (listed.length) return unverified('the counts are zero but the report lists advisories')
    if (code !== 0) return unverified('pnpm audit exited 1 on a report with no advisory')
    return { state: 'CLEAN', exitCode: 0, lines: [`audit:prod CLEAN (${summary})`] }
  }
  const lines = [`audit:prod ADVISORIES (${summary})`]
  for (const item of listed) {
    lines.push(`- ${shown(item?.module_name)} ${shown(item?.severity)}: ${shown(item?.title)} ${shown(item?.url)}`)
  }
  if (!listed.length) lines.push('- the report lists no advisory details')
  return { state: 'ADVISORIES', exitCode: 3, lines }
}

export async function main({ env = process.env, audit = runAudit, log = console.log } = {}) {
  const pnpm = pnpmCommand(env)
  if (!pnpm) {
    log(`audit:prod UNVERIFIED: run this as \`pnpm run audit:prod\` (npm_execpath is not set); ${NO_DATA}`)
    return 2
  }
  const result = classify(await audit(pnpm))
  for (const line of result.lines) log(line)
  return result.exitCode
}

if (import.meta.main) process.exitCode = await main()
