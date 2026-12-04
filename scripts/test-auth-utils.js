const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const path = require('node:path')
const { EventEmitter } = require('node:events')
const Handler = require('minecraft-launcher-core/components/handler')
const {
  createOfflineUUID, hasOnlineCredentials,
  getPublicAuthState, resolveMinecraftUsername, buildMinecraftAuthorization,
  normalizeUserProperties, createLocalAuthService
} = require('../electron/auth-utils')

function makeService(initial = {}) {
  let stored = structuredClone(initial)
  const service = createLocalAuthService({
    readAuth: async () => structuredClone(stored),
    writeAuth: async (value) => { stored = structuredClone(value) }
  })
  return { service, read: () => stored }
}

const online = {
  email: 'licensed@example.test', loggedIn: true,
  name: 'LicensedPlayer', uuid: '069a79f444e94726a5befca90e38aaf5',
  access_token: 'real-access-token', client_token: 'original-client-token',
  selected_profile: { id: '069a79f444e94726a5befca90e38aaf5', name: 'LicensedPlayer' }
}

test('offline UUID matches Java nameUUIDFromBytes, including version and variant bits', () => {
  assert.equal(createOfflineUUID('Notch'), 'b50ad385-829d-3141-a216-7e7d7539ba7f')
  assert.equal(createOfflineUUID('Steve'), '5627dd98-e6be-3c21-b8a8-e92344183641')
  assert.notEqual(createOfflineUUID('Steve'), createOfflineUUID('steve'))
  assert.throws(() => createOfflineUUID('Пользователь'))
})

test('local registration, token 0, logged-out and MCLC synthetic auth are never online', () => {
  assert.equal(hasOnlineCredentials({ ...online, loggedIn: false }), false)
  assert.equal(hasOnlineCredentials({ ...online, provider: 'local' }), false)
  assert.equal(hasOnlineCredentials({ ...online, access_token: '0' }), false)
  assert.equal(hasOnlineCredentials({ ...online, meta: { offline: true } }), false)
  assert.equal(hasOnlineCredentials({ ...online, access_token: online.uuid }), false)
  assert.equal(hasOnlineCredentials({ loggedIn: true, name: 'Player', uuid: 'fake', access_token: 'fake', client_token: 'fake' }), false)
  assert.equal(hasOnlineCredentials(online), true)
})

test('public auth state never exposes passwords, hashes or session tokens', () => {
  const state = getPublicAuthState({ ...online, password: 'hash', refresh_token: 'refresh-secret' })
  assert.deepEqual(Object.keys(state).sort(), ['email', 'loggedIn', 'name'])
  assert.deepEqual(getPublicAuthState({ ...online, loggedIn: false }), { email: '', loggedIn: false })
  assert.equal(getPublicAuthState({ email: 'Player@example.test', loggedIn: true }).name, 'Player')
  assert.equal(getPublicAuthState({ ...online, name: { invalid: true } }).name, '')
  assert.equal(getPublicAuthState(null).loggedIn, false)
})

test('online identity cannot be overridden by a launcher nickname or game profile UUID', () => {
  const auth = buildMinecraftAuthorization({
    auth: online, settings: { profileName: 'OtherPlayer' },
    explicitUsername: 'AnotherPlayer', profile: { username: 'ProfilePlayer', uuid: createOfflineUUID('OtherPlayer') }
  })
  assert.equal(auth.name, online.name)
  assert.equal(auth.uuid, online.uuid)
  assert.equal(auth.access_token, online.access_token)
  assert.equal(auth.meta.offline, false)
})

test('Microsoft session metadata and demo status are preserved', () => {
  const auth = buildMinecraftAuthorization({ auth: { ...online, provider: 'microsoft', meta: { type: 'msa', xuid: '123', clientId: 'client-id', demo: true } } })
  assert.equal(auth.meta.type, 'msa')
  assert.equal(auth.meta.xuid, '123')
  assert.equal(auth.meta.clientId, 'client-id')
  assert.equal(auth.meta.demo, true)
})

test('invalid online identity is rejected instead of silently launching as another player', () => {
  assert.throws(() => buildMinecraftAuthorization({ auth: { ...online, uuid: '00000000-0000-0000-0000-000000000000' } }))
  assert.throws(() => buildMinecraftAuthorization({ auth: { ...online, name: 'Имя' } }))
})

test('local launch discards stale online UUID, tokens, xuid and user properties', () => {
  const auth = buildMinecraftAuthorization({
    auth: { ...online, provider: 'local', meta: { type: 'msa', xuid: 'stale-xuid' }, user_properties: '{"old":true}' },
    settings: { profileName: 'OfflinePlayer' }, profile: { uuid: online.uuid }
  })
  assert.equal(auth.name, 'OfflinePlayer')
  assert.equal(auth.uuid, createOfflineUUID('OfflinePlayer'))
  assert.equal(auth.access_token, '0')
  assert.deepEqual(auth.meta, { type: 'mojang', xuid: '0', clientId: '0', demo: false, offline: true })
  assert.equal(auth.user_properties, '{}')
})

test('the launcher nickname is the local Minecraft nickname, without separate settings', () => {
  assert.equal(resolveMinecraftUsername({ settings: { profileName: 'UiPlayer' }, explicitUsername: 'CurrentUiPlayer' }), 'CurrentUiPlayer')
  assert.equal(resolveMinecraftUsername({ settings: { profileName: 'OldPlayer' } }), 'OldPlayer')
  assert.equal(resolveMinecraftUsername({ settings: { profileName: 'LauncherPlayer', minecraftUsername: 'DiscardedName', guestMinecraftUsername: 'DiscardedGuest' } }), 'LauncherPlayer')
  assert.equal(resolveMinecraftUsername({ auth: { email: 'LocalPlayer@example.test', loggedIn: true } }), 'LocalPlayer')
  assert.equal(resolveMinecraftUsername({ auth: { name: 'LoggedOut', loggedIn: false } }), 'KuroPlayer')
  const auth = buildMinecraftAuthorization({ settings: { profileName: 'LauncherPlayer' } })
  assert.equal(auth.name, 'LauncherPlayer')
  assert.equal(auth.uuid, createOfflineUUID('LauncherPlayer'))
})

test('malformed user properties cannot corrupt launch arguments', () => {
  assert.equal(normalizeUserProperties('bad json'), '{}')
  assert.equal(normalizeUserProperties(null), '{}')
  assert.equal(normalizeUserProperties(['bad']), '{}')
  assert.equal(normalizeUserProperties({ textures: ['skin'] }), '{"textures":["skin"]}')
})

test('register → logout → login keeps the local account and never stores plain passwords', async () => {
  const { service, read } = makeService()
  const registered = await service.register('LocalPlayer@example.test', 'local-password')
  assert.equal(registered.ok, true)
  assert.equal(read().provider, 'local')
  assert.match(read().password, /^scrypt:/)
  assert.equal(JSON.stringify(registered).includes('scrypt:'), false)
  await service.logout()
  assert.equal(read().loggedIn, false)
  assert.equal(read().email, 'LocalPlayer@example.test')
  assert.equal((await service.login('localplayer@example.test', 'local-password')).ok, true)
})

test('old SHA-256 local accounts migrate to salted scrypt after login', async () => {
  const password = 'existing-password'
  const { service, read } = makeService({ ...online, password: crypto.createHash('sha256').update(password).digest('hex') })
  const result = await service.login(online.email, password)
  assert.equal(result.ok, true)
  assert.equal(read().provider, 'local')
  assert.match(read().password, /^scrypt:/)
  assert.equal(read().access_token, undefined)
  assert.equal(read().selected_profile, undefined)
})

test('logout strips remote session secrets while retaining local credentials', async () => {
  const { service, read } = makeService({ ...online, password: 'local-hash', refresh_token: 'secret', meta: { type: 'msa' } })
  await service.logout()
  assert.deepEqual(Object.keys(read()).sort(), ['email', 'loggedIn', 'name', 'password', 'provider'])
  assert.equal(hasOnlineCredentials(read()), false)
})

test('empty or malformed credentials cannot create a fake online login or registration', async () => {
  const { service, read } = makeService()
  for (const [email, password] of [['Player', ''], ['', 'pass'], [null, 'pass'], ['Player', null], ['Has Space', 'pass'], ['Bad\u0000Login', 'pass']]) {
    assert.equal((await service.login(email, password)).ok, false)
    assert.equal((await service.register(email, password)).ok, false)
  }
  assert.deepEqual(read(), {})
})

test('null auth storage is treated as an empty local account, not a renderer crash', async () => {
  const { service } = makeService(null)
  assert.equal((await service.register('Player', 'pass')).ok, true)
})

test('failed login or repeated registration does not destroy the active local account', async () => {
  const { service, read } = makeService()
  await service.register('Player', 'pass')
  const before = structuredClone(read())
  assert.equal((await service.login('Player', 'wrong')).ok, false)
  assert.equal((await service.register('AnotherPlayer', 'pass')).ok, false)
  assert.deepEqual(read(), before)
})

test('concurrent registrations are serialized and cannot overwrite each other', async () => {
  const { service, read } = makeService()
  const results = await Promise.all([service.register('FirstPlayer', 'pass'), service.register('SecondPlayer', 'pass')])
  assert.equal(results.filter((value) => value.ok).length, 1)
  assert.equal(read().email, 'FirstPlayer')
})

test('actual MCLC Minecraft 1.20.1 arguments receive the correct local identity', async () => {
  const authorization = buildMinecraftAuthorization({ settings: { profileName: 'LocalPlayer' } })
  const client = new EventEmitter()
  client.options = {
    root: path.resolve('test-game-directory'), overrides: {}, authorization,
    version: { number: '1.20.1', type: 'release' }
  }
  const handler = new Handler(client)
  handler.version = { assets: '1.20', arguments: { game: [
    '--username', '${auth_player_name}', '--uuid', '${auth_uuid}',
    '--accessToken', '${auth_access_token}', '--userType', '${user_type}',
    '--xuid', '${auth_xuid}', '--clientId', '${clientid}'
  ] } }
  const args = await handler.getLaunchOptions()
  const value = (flag) => args[args.indexOf(flag) + 1]
  assert.equal(value('--username'), 'LocalPlayer')
  assert.equal(value('--uuid'), createOfflineUUID('LocalPlayer'))
  assert.equal(value('--accessToken'), '0')
  assert.equal(value('--userType'), 'mojang')
  assert.equal(value('--xuid'), '0')
  assert.equal(value('--clientId'), '0')
})
