/**
 * @jest-environment jsdom
 */

// Load config.js fresh with a specific process.env, returning its exports.
// config.js is a browser-oriented module; requiring it in the jsdom
// environment executes its top-level configuration build.
function loadConfig(envOverrides = {}) {
  let mod;
  const saved = {};
  Object.keys(envOverrides).forEach(k => {
    saved[k] = process.env[k];
    process.env[k] = envOverrides[k];
  });
  jest.isolateModules(() => {
    mod = require('../config.js');
  });
  Object.keys(envOverrides).forEach(k => {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  });
  return mod;
}

afterEach(() => {
  document.head.innerHTML = '';
});

describe('getEnv', () => {
  test('prefers process.env when the value is set', () => {
    const { getEnv } = loadConfig();
    process.env.__TEST_ENV_KEY = 'FromEnv';
    expect(getEnv('__TEST_ENV_KEY', 'fallback')).toBe('FromEnv');
    delete process.env.__TEST_ENV_KEY;
  });

  test('falls back to a valid meta tag when process.env is missing', () => {
    const { getEnv } = loadConfig();
    document.head.innerHTML = '<meta name="SOME_KEY" content="meta-value">';
    expect(getEnv('SOME_KEY', 'fallback')).toBe('meta-value');
  });

  test('ignores meta placeholder values containing "%"', () => {
    const { getEnv } = loadConfig();
    document.head.innerHTML = '<meta name="SOME_KEY" content="%SOME_KEY%">';
    expect(getEnv('SOME_KEY', 'fallback')).toBe('fallback');
  });

  test('ignores the literal "your-api-key" placeholder', () => {
    const { getEnv } = loadConfig();
    document.head.innerHTML = '<meta name="SOME_KEY" content="your-api-key">';
    expect(getEnv('SOME_KEY', 'fallback')).toBe('fallback');
  });

  test('returns the default when neither env nor meta is present', () => {
    const { getEnv } = loadConfig();
    expect(getEnv('MISSING_KEY', 'default-val')).toBe('default-val');
    expect(getEnv('MISSING_KEY')).toBeNull();
  });
});

describe('CONFIG object', () => {
  test('is frozen', () => {
    const { CONFIG } = loadConfig();
    expect(Object.isFrozen(CONFIG)).toBe(true);
  });

  test('exposes Firestore collection names', () => {
    const { CONFIG } = loadConfig();
    expect(CONFIG.FIREBASE.COLLECTIONS.USERS).toBe('users');
    expect(CONFIG.FIREBASE.COLLECTIONS.SECURITY_LOGS).toBe('security_logs');
  });

  test('parses numeric security settings as integers', () => {
    const { CONFIG } = loadConfig();
    expect(CONFIG.SECURITY.PBKDF2.ITERATIONS).toBe(310000);
    expect(CONFIG.SECURITY.PBKDF2.KEY_LENGTH).toBe(256);
    expect(CONFIG.SECURITY.RATE_LIMIT.MAX_ATTEMPTS).toBe(5);
    expect(typeof CONFIG.SECURITY.SESSION.TIMEOUT).toBe('number');
  });

  test('honors numeric overrides from process.env', () => {
    const { CONFIG } = loadConfig({ MAX_LOGIN_ATTEMPTS: '9' });
    expect(CONFIG.SECURITY.RATE_LIMIT.MAX_ATTEMPTS).toBe(9);
    expect(CONFIG.SYSTEM.MAX_LOGIN_ATTEMPTS).toBe(9);
  });

  test('defines role permission matrices', () => {
    const { CONFIG } = loadConfig();
    const ownerFullAccess = CONFIG.PERMISSIONS.owner.find(p => p.id === 'full_access');
    const userCreate = CONFIG.PERMISSIONS.user.find(p => p.id === 'create_user');
    expect(ownerFullAccess.allowed).toBe(true);
    expect(userCreate.allowed).toBe(false);
    expect(CONFIG.MAC_PERMISSIONS.user.canDelete).toBe(false);
    expect(CONFIG.MAC_PERMISSIONS.owner.canDelete).toBe(true);
  });

  test('provides a single default owner user with fallback credentials', () => {
    const { CONFIG, DEFAULT_OWNER } = loadConfig();
    expect(CONFIG.DEFAULT_USERS).toHaveLength(1);
    expect(DEFAULT_OWNER.role).toBe('owner');
    expect(DEFAULT_OWNER.username).toBe('ADMIN');
    expect(CONFIG.DEFAULT_PASSWORDS.ADMIN).toBe('CHANGE_THIS_PASSWORD_123!');
  });

  test('uses owner credentials from process.env when provided', () => {
    const { CONFIG, DEFAULT_OWNER } = loadConfig({
      NEXT_PUBLIC_DEFAULT_OWNER_USERNAME: 'ROOT',
      NEXT_PUBLIC_DEFAULT_OWNER_PASSWORD: 'sup3r-secret'
    });
    expect(DEFAULT_OWNER.username).toBe('ROOT');
    expect(CONFIG.DEFAULT_PASSWORDS.ROOT).toBe('sup3r-secret');
  });

  test('exposes storage keys and hardened security headers', () => {
    const { CONFIG } = loadConfig();
    expect(CONFIG.STORAGE_KEYS.USERS).toBe('iptv_users');
    expect(CONFIG.SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
    expect(CONFIG.SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
  });

  test('enforces the password policy defaults', () => {
    const { CONFIG } = loadConfig();
    expect(CONFIG.SECURITY.PASSWORD_POLICY.MIN_LENGTH).toBe(8);
    expect(CONFIG.SECURITY.PASSWORD_POLICY.REQUIRE_UPPERCASE).toBe(true);
    expect(CONFIG.SECURITY.PASSWORD_POLICY.REQUIRE_SPECIAL).toBe(false);
  });
});
