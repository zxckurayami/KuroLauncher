const ONE_GB = 1024 * 1024 * 1024

function normalizeInstalledMemoryGB(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return 1

  // Windows can hide a part of physical RAM as hardware-reserved memory.
  // Rounding reports the nominal installed capacity (7.8 GiB -> 8 GB).
  return Math.max(1, Math.round(value / ONE_GB))
}

function normalizeAvailableMemoryGB(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.max(0, Math.floor(value / ONE_GB))
}

function parseMemoryGB(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(1, Math.floor(value))
  }

  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || /^(auto|global|launcher|settings)$/i.test(text)) return null

  const match = text.toUpperCase().match(/^(\d+)\s*(G|GB|M|MB)?$/)
  if (!match) return null

  const amount = Number(match[1])
  const unit = match[2] || 'G'
  if (unit === 'M' || unit === 'MB') {
    return Math.max(1, Math.floor(amount / 1024))
  }
  return Math.max(1, amount)
}

function normalizeRamPreference(value) {
  if (value === null || value === undefined) return 'global'
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `${Math.max(1, Math.floor(value))}G`
  }
  if (typeof value !== 'string') return 'global'

  const text = value.trim()
  if (!text) return 'global'

  const lower = text.toLowerCase()
  if (lower === 'global' || lower === 'launcher' || lower === 'settings') return 'global'
  if (lower === 'auto') return 'auto'

  const parsed = parseMemoryGB(text)
  return parsed === null ? 'global' : `${parsed}G`
}

function resolveRamPreference(profileRam, settingsRam) {
  const normalizedProfileRam = normalizeRamPreference(profileRam)
  const normalizedSettingsRam = normalizeRamPreference(settingsRam)

  if (normalizedProfileRam !== 'global') {
    return {
      requested: normalizedProfileRam,
      source: 'profile',
      profile: normalizedProfileRam,
      global: normalizedSettingsRam
    }
  }

  const requested = normalizedSettingsRam === 'global' ? 'auto' : normalizedSettingsRam
  return {
    requested,
    source: normalizedSettingsRam === 'global' ? 'auto' : 'launcher',
    profile: normalizedProfileRam,
    global: normalizedSettingsRam
  }
}

function calculateMemoryAllocation({
  profileRam,
  settingsRam,
  totalGB,
  freeGB,
  reserveGB = 3,
  boostRecommendedRam = null
}) {
  const basePreference = resolveRamPreference(profileRam, settingsRam)
  const normalizedTotalGB = Math.max(1, Math.round(Number(totalGB) || 1))
  const normalizedFreeGB = Math.max(0, Math.floor(Number(freeGB) || 0))
  const normalizedReserveGB = Math.max(0, Math.ceil(Number(reserveGB) || 0))
  const isAutomatic = basePreference.requested === 'auto'

  let requested = basePreference.requested
  let source = basePreference.source

  if (isAutomatic) {
    const boostGB = parseMemoryGB(boostRecommendedRam)
    if (boostGB !== null) {
      requested = `${boostGB}G`
      source = 'kuroboost'
    }
  }

  let effectiveGB
  if (!isAutomatic) {
    // An explicit profile or launcher value is authoritative. In particular,
    // do not silently turn a user-selected 8 GB into 4 GB on an 8 GB PC.
    effectiveGB = parseMemoryGB(requested) || 2
  } else {
    const hardMaxAllowed = Math.max(2, normalizedTotalGB - normalizedReserveGB)
    const requestedAutoGB = parseMemoryGB(requested)
    if (requestedAutoGB !== null) {
      effectiveGB = Math.max(2, Math.min(requestedAutoGB, hardMaxAllowed))
    } else {
      const autoFromFree = Math.floor(normalizedFreeGB * 0.5)
      const autoFromTotal = Math.floor(hardMaxAllowed * 0.75)
      effectiveGB = Math.max(2, Math.min(4, hardMaxAllowed, Math.max(autoFromFree, autoFromTotal)))
    }
  }

  return {
    ...basePreference,
    requested,
    source,
    automatic: isAutomatic,
    effectiveGB,
    max: `${effectiveGB}G`,
    // Xmx is the selected limit. A small Xms avoids committing the whole heap
    // at startup, which is especially important when the user selects all RAM.
    min: effectiveGB <= 1 ? `${effectiveGB}G` : '1G',
    totalGB: normalizedTotalGB,
    freeGB: normalizedFreeGB,
    exceedsSystemMemory: !isAutomatic && effectiveGB > normalizedTotalGB
  }
}

function inferRequiredJavaMajorFromVersionData(data) {
  if (data?.javaVersion && typeof data.javaVersion.majorVersion === 'number') {
    return data.javaVersion.majorVersion
  }
  if (data?.javaVersion && typeof data.javaVersion.component === 'string') {
    const match = data.javaVersion.component.match(/(\d+)/)
    if (match) return parseInt(match[1], 10)
  }

  // Older Mojang manifests often have no javaVersion field. The Minecraft
  // version fallback must decide between Java 8, 16, 17, and 21.
  return null
}

function inferJavaCompatibilityRangeFromVersionId(versionId) {
  const value = String(versionId || '').trim()

  // Classic, Indev, Infdev, Alpha and Beta all use the legacy Java runtime.
  // These IDs intentionally do not resemble release numbers.
  if (/^(?:rd-|c\d|inf-|in-|a\d|b\d)/i.test(value)) {
    return { minMajor: 8, maxMajor: 15 }
  }

  const weeklySnapshot = value.match(/^(\d{2})w(\d{2})[a-z]/i)
  if (weeklySnapshot) {
    const year = Number.parseInt(weeklySnapshot[1], 10)
    const week = Number.parseInt(weeklySnapshot[2], 10)
    if (year <= 20) return { minMajor: 8, maxMajor: 15 }
    if (year === 21 && week < 37) return { minMajor: 16, maxMajor: 16 }
    if (year <= 23) return { minMajor: 17, maxMajor: 20 }
    return { minMajor: 21, maxMajor: null }
  }

  const match = value.match(/^(\d+)\.(\d+)(?:\.(\d+))?/)
  if (!match) return { minMajor: 17, maxMajor: null }

  const major = parseInt(match[1], 10) || 0
  const minor = parseInt(match[2], 10) || 0
  const patch = parseInt(match[3] || '0', 10) || 0

  if (major !== 1) {
    return major >= 26
      ? { minMajor: 25, maxMajor: null }
      : major > 1
        ? { minMajor: 21, maxMajor: null }
      : { minMajor: 17, maxMajor: null }
  }
  if (minor <= 16) return { minMajor: 8, maxMajor: 15 }
  if (minor === 17) return { minMajor: 16, maxMajor: 16 }
  if (minor < 20 || (minor === 20 && patch <= 4)) return { minMajor: 17, maxMajor: 20 }
  return { minMajor: 21, maxMajor: null }
}

function getJavaCompatibilityRangeForRequiredMajor(requiredMajor) {
  const major = Number(requiredMajor)
  if (!Number.isInteger(major) || major <= 0) return null
  if (major <= 8) return { minMajor: major, maxMajor: 15 }
  if (major === 16) return { minMajor: 16, maxMajor: 16 }
  if (major === 17) return { minMajor: 17, maxMajor: 20 }
  return { minMajor: major, maxMajor: null }
}

function mergeJavaCompatibilityRanges(primaryRange, fallbackRange) {
  const normalizedPrimary = primaryRange || {}
  const normalizedFallback = fallbackRange || {}
  const primaryMin = typeof normalizedPrimary.minMajor === 'number' ? normalizedPrimary.minMajor : null
  const fallbackMin = typeof normalizedFallback.minMajor === 'number' ? normalizedFallback.minMajor : null
  const fallbackMax = typeof normalizedFallback.maxMajor === 'number' ? normalizedFallback.maxMajor : null

  // Metadata or bytecode is authoritative. If a name heuristic describes a
  // disjoint generation, keep the detected Java generation instead of raising
  // an Alpha/Beta client from Java 8 to Java 17.
  if (primaryMin !== null && (
    (fallbackMin !== null && fallbackMin > primaryMin) ||
    (fallbackMax !== null && fallbackMax < primaryMin)
  )) {
    const detectedRange = getJavaCompatibilityRangeForRequiredMajor(primaryMin)
    return {
      minMajor: primaryMin,
      maxMajor: typeof normalizedPrimary.maxMajor === 'number'
        ? normalizedPrimary.maxMajor
        : detectedRange?.maxMajor ?? null
    }
  }

  const minMajor = Math.max(
    typeof normalizedPrimary.minMajor === 'number' ? normalizedPrimary.minMajor : 0,
    typeof normalizedFallback.minMajor === 'number' ? normalizedFallback.minMajor : 0
  )
  const maxCandidates = [normalizedPrimary.maxMajor, normalizedFallback.maxMajor]
    .filter((value) => typeof value === 'number')
  const maxMajor = maxCandidates.length > 0 ? Math.min(...maxCandidates) : null

  if (typeof maxMajor === 'number' && maxMajor < minMajor) {
    if (typeof normalizedPrimary.minMajor === 'number') {
      return {
        minMajor: normalizedPrimary.minMajor,
        maxMajor: typeof normalizedPrimary.maxMajor === 'number' ? normalizedPrimary.maxMajor : null
      }
    }
    return { minMajor, maxMajor: null }
  }

  return { minMajor, maxMajor }
}

module.exports = {
  ONE_GB,
  normalizeInstalledMemoryGB,
  normalizeAvailableMemoryGB,
  parseMemoryGB,
  normalizeRamPreference,
  resolveRamPreference,
  calculateMemoryAllocation,
  inferRequiredJavaMajorFromVersionData,
  inferJavaCompatibilityRangeFromVersionId,
  getJavaCompatibilityRangeForRequiredMajor,
  mergeJavaCompatibilityRanges
}
