const test = require('node:test')
const assert = require('node:assert/strict')
const {
  ONE_GB,
  normalizeInstalledMemoryGB,
  calculateMemoryAllocation,
  inferRequiredJavaMajorFromVersionData,
  inferJavaCompatibilityRangeFromVersionId,
  getJavaCompatibilityRangeForRequiredMajor,
  mergeJavaCompatibilityRanges
} = require('../electron/runtime-utils')

test('physical RAM is reported as nominal installed gigabytes', () => {
  assert.equal(normalizeInstalledMemoryGB(7.75 * ONE_GB), 8)
  assert.equal(normalizeInstalledMemoryGB(15.8 * ONE_GB), 16)
})

test('explicit launcher RAM remains exact even when KuroBoost is enabled', () => {
  const result = calculateMemoryAllocation({
    profileRam: 'global',
    settingsRam: '8G',
    totalGB: 8,
    freeGB: 2,
    boostRecommendedRam: '3G'
  })

  assert.equal(result.source, 'launcher')
  assert.equal(result.max, '8G')
  assert.equal(result.min, '1G')
  assert.equal(result.automatic, false)
})

test('profile RAM has priority over launcher RAM', () => {
  const result = calculateMemoryAllocation({
    profileRam: '6G',
    settingsRam: '8G',
    totalGB: 16,
    freeGB: 8,
    boostRecommendedRam: '4G'
  })

  assert.equal(result.source, 'profile')
  assert.equal(result.max, '6G')
})

test('KuroBoost can tune Auto RAM but stays inside the automatic safety reserve', () => {
  const result = calculateMemoryAllocation({
    profileRam: 'global',
    settingsRam: 'auto',
    totalGB: 8,
    freeGB: 2,
    reserveGB: 3,
    boostRecommendedRam: '8G'
  })

  assert.equal(result.source, 'kuroboost')
  assert.equal(result.max, '5G')
  assert.equal(result.automatic, true)
})

test('an explicit value above detected memory is preserved and flagged', () => {
  const result = calculateMemoryAllocation({
    profileRam: '12G',
    settingsRam: '4G',
    totalGB: 8,
    freeGB: 2
  })

  assert.equal(result.max, '12G')
  assert.equal(result.exceedsSystemMemory, true)
})

test('Minecraft releases map to their compatible Java generations', () => {
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('1.16.5'), { minMajor: 8, maxMajor: 15 })
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('1.17.1'), { minMajor: 16, maxMajor: 16 })
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('1.20.4'), { minMajor: 17, maxMajor: 20 })
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('1.20.5'), { minMajor: 21, maxMajor: null })
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('1.21.1'), { minMajor: 21, maxMajor: null })
  assert.deepEqual(inferJavaCompatibilityRangeFromVersionId('26.3'), { minMajor: 25, maxMajor: null })
})

test('classic, alpha, beta and old weekly snapshots use legacy Java', () => {
  for (const version of ['rd-132211', 'c0.30_01c', 'a1.2.6', 'b1.7.3', '13w38c']) {
    assert.deepEqual(inferJavaCompatibilityRangeFromVersionId(version), { minMajor: 8, maxMajor: 15 })
  }
})

test('authoritative Java majors produce bounded compatibility ranges', () => {
  assert.deepEqual(getJavaCompatibilityRangeForRequiredMajor(8), { minMajor: 8, maxMajor: 15 })
  assert.deepEqual(getJavaCompatibilityRangeForRequiredMajor(16), { minMajor: 16, maxMajor: 16 })
  assert.deepEqual(getJavaCompatibilityRangeForRequiredMajor(17), { minMajor: 17, maxMajor: 20 })
  assert.deepEqual(getJavaCompatibilityRangeForRequiredMajor(25), { minMajor: 25, maxMajor: null })
})

test('a legacy manifest without javaVersion does not get forced to Java 17', () => {
  const fallback = inferJavaCompatibilityRangeFromVersionId('1.16.5')
  const detected = inferRequiredJavaMajorFromVersionData({ id: '1.16.5' })

  assert.equal(detected, null)
  assert.deepEqual(fallback, { minMajor: 8, maxMajor: 15 })
})

test('authoritative Java metadata wins over a contradictory name heuristic', () => {
  const merged = mergeJavaCompatibilityRanges(
    { minMajor: 21, maxMajor: null },
    { minMajor: 17, maxMajor: 20 }
  )

  assert.deepEqual(merged, { minMajor: 21, maxMajor: null })

  const legacyMerged = mergeJavaCompatibilityRanges(
    { minMajor: 8, maxMajor: null },
    { minMajor: 17, maxMajor: null }
  )
  assert.deepEqual(legacyMerged, { minMajor: 8, maxMajor: 15 })

  const bytecodeFloorMerged = mergeJavaCompatibilityRanges(
    { minMajor: 8, maxMajor: 15 },
    { minMajor: 6, maxMajor: 15 }
  )
  assert.deepEqual(bytecodeFloorMerged, { minMajor: 8, maxMajor: 15 })
})
