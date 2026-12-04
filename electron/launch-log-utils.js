const fs = require('node:fs/promises')
const crypto = require('node:crypto')
const path = require('node:path')

const MAX_LOG_TAIL_BYTES = 64 * 1024
const MAX_RECENT_LOG_ENTRIES = 24

async function findLatestLaunchLog(candidatePaths) {
  const files = await Promise.all([...new Set(candidatePaths.filter(value => typeof value === 'string'))].map(async filename => {
    try {
      const stat = await fs.stat(filename)
      return stat.isFile() ? { path: filename, modified: stat.mtimeMs } : null
    } catch { return null }
  }))
  return files.filter(Boolean).sort((a, b) => b.modified - a.modified)[0] || null
}

function parseRecentLogEntries(text, redact = value => value) {
  return text.split(/\r?\n/).flatMap(line => {
    const match = /^\[([^\]]+)\] \[([^\]]+)\] (.+)$/.exec(line)
    if (!match || !Number.isFinite(Date.parse(match[1]))) return []
    const message = redact(match[3]).slice(0, 1200)
    const tone = match[2] === 'error' || /\b(?:fatal|exception)\b|^Ошибка/i.test(message) ? 'error'
      : /\bwarn(?:ing)?\b/i.test(message) ? 'warning' : 'info'
    return [{ id: crypto.createHash('sha256').update(line).digest('hex').slice(0, 20),
      timestamp: match[1], stream: match[2].slice(0, 40), message, tone }]
  }).slice(-MAX_RECENT_LOG_ENTRIES).reverse()
}

async function readRecentLaunchLog(candidatePaths, redact) {
  const latest = await findLatestLaunchLog(candidatePaths)
  if (!latest) return { entries: [], hasLog: false, updatedAt: null }
  let file
  try {
    file = await fs.open(latest.path, 'r')
    const stat = await file.stat()
    const size = Math.min(stat.size, MAX_LOG_TAIL_BYTES)
    const buffer = Buffer.alloc(size)
    const { bytesRead } = await file.read(buffer, 0, size, stat.size - size)
    let text = buffer.subarray(0, bytesRead).toString('utf8')
    if (stat.size > size) text = text.slice(text.indexOf('\n') + 1)
    return { entries: parseRecentLogEntries(text, redact), hasLog: true, updatedAt: stat.mtimeMs }
  } catch {
    return { entries: [], hasLog: false, updatedAt: null }
  } finally { await file?.close() }
}

async function readLogTail(filename) {
  let file
  try {
    file = await fs.open(filename, 'r')
    const stat = await file.stat()
    const size = Math.min(stat.size, MAX_LOG_TAIL_BYTES)
    const buffer = Buffer.alloc(size)
    const { bytesRead } = await file.read(buffer, 0, size, stat.size - size)
    const text = buffer.subarray(0, bytesRead).toString('utf8')
    const newline = text.indexOf('\n')
    return stat.size > size ? (newline < 0 ? '' : text.slice(newline + 1)) : text
  } catch { return '' }
  finally { await file?.close() }
}

function parseCrashNotifications(text, filename, redact = value => value) {
  const records = text.split(/\r?\n/).flatMap(line => {
    const match = /^\[([^\]]+)\] \[([^\]]+)\] (.+)$/.exec(line)
    return match && Number.isFinite(Date.parse(match[1])) ? [{ timestamp: match[1], stream: match[2], message: match[3] }] : []
  })
  const notifications = records.filter(record => record.stream === 'notification').flatMap(record => {
    try {
      const data = JSON.parse(record.message)
      if (typeof data.id !== 'string' || !data.id || typeof data.message !== 'string') return []
      return [{ id: data.id.slice(0, 100), timestamp: record.timestamp, stream: 'crash', tone: 'error',
        message: redact(data.message).slice(0, 1200), profileName: typeof data.profileName === 'string' ? data.profileName.slice(0, 100) : '',
        version: typeof data.version === 'string' ? data.version.slice(0, 50) : '', exitCode: Number.isInteger(data.exitCode) ? data.exitCode : null }]
    } catch { return [] }
  })
  if (notifications.length) return notifications
  // Older launch logs may contain both MCLC and child close events. They describe
  // one run, not two notifications. Ordinary output and clean exits stay silent.
  const failure = records.find(record => record.stream === 'error' && /^(?:Launcher launch error|Child process error):/.test(record.message))
    || records.find(record => record.stream === 'close' && /(?:closed with code|close event:)\s*(-?\d+)/i.test(record.message)
      && Number(record.message.match(/(?:closed with code|close event:)\s*(-?\d+)/i)[1]) !== 0)
  if (!failure) return []
  const details = records.filter(record => record.stream === 'error' || (record.stream === 'minecraft' && detectFatalLaunchOutput(record.message)))
  const message = details.length ? details.at(-1).message : failure.message
  return [{ id: crypto.createHash('sha256').update(`${filename}\n${text.match(/KuroLauncher launch ([^\r\n]+)/)?.[1] || failure.timestamp}`).digest('hex').slice(0, 32),
    timestamp: failure.timestamp, stream: 'crash', tone: 'error', message: redact(message).slice(0, 1200), profileName: '', version: '',
    exitCode: Number(failure.message.match(/(?:closed with code|close event:)\s*(-?\d+)/i)?.[1]) || null }]
}

async function readCrashNotifications(gameDirectories, redact) {
  const directories = [...new Set(gameDirectories)]
  const latest = await findLatestLaunchLog(directories.map(directory => path.join(directory, 'logs', 'kuro-launcher.log')))
  const records = await Promise.all(directories.flatMap(directory => ['kuro-launcher.log', 'kuro-notifications.log']
    .map(async name => {
      const filename = path.join(directory, 'logs', name)
      return parseCrashNotifications(await readLogTail(filename), filename, redact)
    })))
  const unique = new Map(records.flat().map(record => [record.id, record]))
  const entries = [...unique.values()].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, MAX_RECENT_LOG_ENTRIES)
  return { entries, hasLog: Boolean(latest), updatedAt: entries.length ? Date.parse(entries[0].timestamp) : null }
}

function detectFatalLaunchOutput(text) {
  return /Exception in thread ["'](?:main|Render thread)["']|Could not find or load main class|---- Minecraft Crash Report ----|A fatal error has been detected by the Java Runtime|Crash report (?:has been )?saved to|Minecraft has crashed/i.test(text)
}

function isCrashExit({ code, signal, crashSummary, hasFatalOutput }) {
  return code !== 0 || Boolean(signal || crashSummary || hasFatalOutput)
}

async function summarizeCrashReport(gameDirectory, startedAt = 0) {
  try {
    const directory = path.join(gameDirectory, 'crash-reports')
    const entries = await fs.readdir(directory, { withFileTypes: true })
    const reports = await Promise.all(entries.filter(entry => entry.isFile() && /\.txt$/i.test(entry.name)).map(async entry => {
      const filename = path.join(directory, entry.name)
      try { return { path: filename, modified: (await fs.stat(filename)).mtimeMs } } catch { return null }
    }))
    const latest = reports.filter(report => report && report.modified >= startedAt).sort((a, b) => b.modified - a.modified)[0]
    if (!latest) return null
    const lines = (await fs.readFile(latest.path, 'utf8')).split(/\r?\n/)
    const details = [lines.find(line => line.startsWith('Description:'))?.replace(/^Description:\s*/, '').trim(),
      lines.find(line => line.trim().startsWith('Caused by:'))?.trim(),
      lines.find(line => /^\w[\w.$]+(?:Exception|Error):/.test(line.trim()))?.trim()].filter(Boolean)
    return { path: latest.path, message: details.length ? [...new Set(details)].join(' | ') : path.basename(latest.path) }
  } catch { return null }
}

// Only known log files are removed, never whole game folders or linked targets.
async function clearGameLogs(gameDirectories, io = fs) {
  const result = { ok: true, deletedFiles: 0, truncatedFiles: 0, failedFiles: 0 }
  const hasLinkedParent = async directory => {
    let parent = path.dirname(directory)
    while (parent !== path.dirname(parent)) {
      if ((await io.lstat(parent)).isSymbolicLink()) return true
      parent = path.dirname(parent)
    }
    return false
  }
  for (const gameDirectory of new Set(gameDirectories.map(directory => path.resolve(directory)))) {
    try {
      const stat = await io.lstat(gameDirectory)
      if (!stat.isDirectory() || stat.isSymbolicLink() || await hasLinkedParent(gameDirectory)) {
        result.failedFiles++
        continue
      }
    } catch (error) {
      if (error.code !== 'ENOENT') result.failedFiles++
      continue
    }
    for (const [folder, pattern] of [['logs', /\.log(?:\.\d+)?(?:\.gz)?$/i], ['crash-reports', /\.txt$/i]]) {
      const directory = path.join(gameDirectory, folder)
      let entries
      try {
        const stat = await io.lstat(directory)
        if (!stat.isDirectory() || stat.isSymbolicLink()) { result.failedFiles++; continue }
        entries = await io.readdir(directory, { withFileTypes: true })
      } catch (error) {
        if (error.code !== 'ENOENT') result.failedFiles++
        continue
      }
      for (const entry of entries) {
        if (!entry.isFile() || !pattern.test(entry.name)) continue
        const filename = path.join(directory, entry.name)
        try {
          const stat = await io.lstat(filename)
          if (!stat.isFile() || stat.isSymbolicLink()) continue
          try {
            await io.unlink(filename)
            result.deletedFiles++
          } catch (error) {
            // Minecraft may keep latest.log locked on Windows. Empty its contents
            // without stopping the game; subsequent records are genuinely new logs.
            if (!['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || !/\.log$/i.test(entry.name) || stat.nlink !== 1) throw error
            await io.truncate(filename, 0)
            result.truncatedFiles++
          }
        } catch (error) { if (error.code !== 'ENOENT') result.failedFiles++ }
      }
    }
  }
  result.ok = result.failedFiles === 0
  return result
}

module.exports = { MAX_LOG_TAIL_BYTES, MAX_RECENT_LOG_ENTRIES, findLatestLaunchLog,
  parseRecentLogEntries, readRecentLaunchLog, clearGameLogs, parseCrashNotifications,
  readCrashNotifications, detectFatalLaunchOutput, isCrashExit, summarizeCrashReport }
