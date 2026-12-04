const crypto = require('node:crypto')
const { promisify } = require('node:util')
const scrypt = promisify(crypto.scrypt)

function normalizeMinecraftUsername(value) {
  if (typeof value !== 'string') return ''
  const name = value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16)
  return name.length >= 3 ? name : ''
}

function isMinecraftUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{3,16}$/.test(value)
}

function createOfflineUUID(name) {
  if (!isMinecraftUsername(name)) throw new Error('Ник Minecraft: 3–16 символов, латиница, цифры и _')
  // Java UUID.nameUUIDFromBytes, not raw MD5 and not UUID v3 with a DNS namespace.
  const bytes = crypto.createHash('md5').update(`OfflinePlayer:${name}`, 'utf8').digest()
  bytes[6] = (bytes[6] & 0x0f) | 0x30
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function hasOnlineCredentials(auth = {}) {
  auth ||= {}
  if (!auth.loggedIn || auth.provider === 'local' || auth.meta?.offline) return false
  const token = auth.access_token
  if (typeof token !== 'string' || !token || token === '0') return false
  // MCLC's getAuth(nickname, '') returns synthetic tokens, NOT an online session.
  if (token === auth.uuid || (token === auth.client_token && !auth.selected_profile)) return false
  return Boolean(auth.provider === 'microsoft' || auth.meta?.type === 'msa'
    || auth.selected_profile?.id)
}

function getLocalAccountName(auth = {}) {
  auth ||= {}
  return normalizeMinecraftUsername(auth.name)
    || normalizeMinecraftUsername(typeof auth.email === 'string' ? auth.email.split('@')[0] : '')
}

function getPublicAuthState(auth = {}) {
  auth ||= {}
  if (!auth.loggedIn) return { email: '', loggedIn: false }
  const online = hasOnlineCredentials(auth)
  return {
    email: typeof auth.email === 'string' ? auth.email : '',
    loggedIn: true,
    name: online ? (isMinecraftUsername(auth.name) ? auth.name : '') : getLocalAccountName(auth)
  }
}

function resolveMinecraftUsername({ auth = {}, settings = {}, profile = {}, explicitUsername = '' } = {}) {
  auth ||= {}
  if (hasOnlineCredentials(auth)) {
    if (!isMinecraftUsername(auth.name)) throw new Error('Повреждён ник онлайн-аккаунта. Войдите заново.')
    return auth.name
  }
  return normalizeMinecraftUsername(explicitUsername)
    || normalizeMinecraftUsername(settings.profileName)
    || (auth.loggedIn ? getLocalAccountName(auth) : '')
    || normalizeMinecraftUsername(profile.username)
    || 'KuroPlayer'
}

function normalizeUserProperties(value) {
  try {
    const properties = typeof value === 'string' ? JSON.parse(value) : value
    return properties && typeof properties === 'object' && !Array.isArray(properties) ? JSON.stringify(properties) : '{}'
  } catch {
    return '{}'
  }
}

function buildMinecraftAuthorization(options = {}) {
  const auth = options.auth || {}
  const name = resolveMinecraftUsername(options)
  if (hasOnlineCredentials(auth)) {
    const uuid = typeof auth.uuid === 'string' ? auth.uuid.replace(/-/g, '') : ''
    if (!/^[a-f0-9]{32}$/i.test(uuid) || /^0+$/.test(uuid)) {
      throw new Error('Повреждён UUID онлайн-аккаунта. Войдите заново.')
    }
    return {
      username: name, name, uuid: auth.uuid,
      access_token: auth.access_token,
      client_token: auth.client_token,
      user_properties: normalizeUserProperties(auth.user_properties),
      meta: { ...auth.meta, type: auth.provider === 'microsoft' || auth.meta?.type === 'msa' ? 'msa' : 'mojang', offline: false }
    }
  }
  return {
    username: name, name, uuid: createOfflineUUID(name),
    access_token: '0', client_token: '0', user_properties: '{}',
    meta: { type: 'mojang', xuid: '0', clientId: '0', demo: false, offline: true }
  }
}

function toLocalAccount(auth = {}) {
  auth ||= {}
  // Keep local credentials when logging out, but never keep a stale remote session.
  return {
    email: typeof auth.email === 'string' ? auth.email : '',
    password: typeof auth.password === 'string' ? auth.password : undefined,
    name: getLocalAccountName(auth), provider: 'local', loggedIn: false
  }
}

async function hashLocalPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const digest = await scrypt(password, salt, 64)
  return `scrypt:${salt}:${digest.toString('hex')}`
}

async function verifyLocalPassword(password, storedHash) {
  if (typeof storedHash !== 'string') return false
  let expected, actual
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    expected = Buffer.from(storedHash, 'hex')
    actual = crypto.createHash('sha256').update(password).digest()
  } else {
    const parts = storedHash.split(':')
    if (parts.length !== 3 || parts[0] !== 'scrypt' || !/^[a-f0-9]{32}$/i.test(parts[1]) || !/^[a-f0-9]{128}$/i.test(parts[2])) return false
    expected = Buffer.from(parts[2], 'hex')
    actual = await scrypt(password, parts[1], 64)
  }
  return crypto.timingSafeEqual(expected, actual)
}

function createLocalAuthService({ readAuth, writeAuth }) {
  const readState = async () => {
    const value = await readAuth()
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  }
  let pending = Promise.resolve()
  const serialize = (operation) => {
    const result = pending.then(operation)
    pending = result.catch(() => {})
    return result
  }
  const validInput = (email, password) => typeof email === 'string' && email.trim().length >= 3
    && email.trim().length <= 254 && !/[\s\u0000-\u001f\u007f]/.test(email.trim())
    && typeof password === 'string' && password.length > 0 && password.length <= 256
  const failure = (auth, message) => ({ ...getPublicAuthState(auth), ok: false, message })
  return {
    login: (email, password) => serialize(async () => {
      const auth = await readState()
      if (!validInput(email, password)) return failure(auth, 'Неверный email или пароль')
      if (typeof auth.email !== 'string' || auth.email.trim().toLowerCase() !== email.trim().toLowerCase()
        || !(await verifyLocalPassword(password, auth.password))) {
        return failure(auth, 'Неверный email или пароль')
      }
      const result = { ...toLocalAccount(auth), loggedIn: true }
      if (!auth.password.startsWith('scrypt:')) result.password = await hashLocalPassword(password)
      await writeAuth(result)
      return { ...getPublicAuthState(result), ok: true, message: 'Вход выполнен' }
    }),
    register: (email, password) => serialize(async () => {
      const auth = await readState()
      if (!validInput(email, password)) return failure(auth, 'Неверный email или пароль')
      if (auth.email) return failure(auth, 'Пользователь уже зарегистрирован')
      const result = {
        ...toLocalAccount({ email: email.trim() }),
        password: await hashLocalPassword(password), loggedIn: true
      }
      await writeAuth(result)
      return { ...getPublicAuthState(result), ok: true, message: 'Регистрация прошла успешно' }
    }),
    logout: () => serialize(async () => {
      await writeAuth(toLocalAccount(await readState()))
      return true
    })
  }
}

module.exports = {
  normalizeMinecraftUsername, isMinecraftUsername,
  createOfflineUUID, hasOnlineCredentials, getPublicAuthState, resolveMinecraftUsername,
  normalizeUserProperties, buildMinecraftAuthorization, createLocalAuthService
}
