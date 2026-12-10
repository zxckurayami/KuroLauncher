// Read-only public advisory check for the exact crates.io versions in Cargo.lock.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
async function main() {
  const graph = execFileSync('cargo', ['tree', '--manifest-path', path.join(__dirname, '../src-tauri/Cargo.toml'), '--target', 'x86_64-pc-windows-msvc', '--edges', 'normal,build', '--prefix', 'none', '--format', '{p}', '--offline'], { encoding: 'utf8', windowsHide: true })
  const active = new Set(graph.split(/\r?\n/).map(line => line.match(/^([^ ]+) v([^ ]+)/)).filter(Boolean).map(match => `${match[1]}@${match[2]}`))
  const packages = fs.readFileSync(path.join(__dirname, '../src-tauri/Cargo.lock'), 'utf8')
    .split('[[package]]').slice(1).filter(entry => entry.includes('registry+'))
    .map(entry => ({ name: entry.match(/name = "([^"]+)"/)[1], version: entry.match(/version = "([^"]+)"/)[1] })).filter(pkg => active.has(`${pkg.name}@${pkg.version}`))
  const response = await fetch('https://api.osv.dev/v1/querybatch', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ queries: packages.map(pkg => ({ package: { name: pkg.name, ecosystem: 'crates.io' }, version: pkg.version })) })
  })
  if (!response.ok) throw new Error(`OSV returned HTTP ${response.status}`)
  const data = await response.json()
  if (!Array.isArray(data.results) || data.results.length !== packages.length) throw new Error('Incomplete OSV response')
  const affected = data.results.flatMap((result, index) => result.vulns?.length ? [{ ...packages[index], advisories: result.vulns.map(item => item.id) }] : [])
  console.log(JSON.stringify({ source: 'https://osv.dev', scope: 'Windows x64 normal/build dependency graph', checkedAt: new Date().toISOString(), checked: packages.length, affected }, null, 2))
  if (affected.length) process.exitCode = 1
}
main().catch(error => { console.error(error); process.exitCode = 1 })
