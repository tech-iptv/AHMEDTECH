/**
 * @jest-environment jsdom
 */
const { initEnvInject } = require('../inject-env.js');

const ENV_KEYS_TOTAL = 13;

// Render meta tags for the given key -> value map and re-run injection.
function runInject(metaValues = {}) {
  const metas = Object.entries(metaValues)
    .map(([name, content]) => `<meta name="${name}" content="${content}">`)
    .join('\n');
  document.head.innerHTML = metas;
  initEnvInject();
}

beforeEach(() => {
  document.head.innerHTML = '';
  delete window.ENV;
  delete window.process;
  delete window.ENV_LOADED;
  delete window.ENV_STATUS;
  delete window.getEnv;
  delete window.getEnvStatus;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('inject-env', () => {
  test('loads valid meta values into window.ENV and process.env', () => {
    runInject({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaRealKey123',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'my-project',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'my-project.firebaseapp.com'
    });

    expect(window.ENV.NEXT_PUBLIC_FIREBASE_API_KEY).toBe('AIzaRealKey123');
    expect(window.process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBe('my-project');
    expect(window.ENV_LOADED).toBe(true);
    expect(window.ENV_STATUS.loaded).toBe(3);
    expect(window.ENV_STATUS.total).toBe(ENV_KEYS_TOTAL);
  });

  test('rejects placeholder values containing "%"', () => {
    runInject({ NEXT_PUBLIC_FIREBASE_API_KEY: '%NEXT_PUBLIC_FIREBASE_API_KEY%' });
    expect(window.ENV.NEXT_PUBLIC_FIREBASE_API_KEY).toBeUndefined();
    expect(window.ENV_STATUS.missing).toContain('NEXT_PUBLIC_FIREBASE_API_KEY');
  });

  test('rejects "your-" style placeholders and short values', () => {
    runInject({
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'your-project-id',
      NEXT_PUBLIC_FIREBASE_API_KEY: 'ab'
    });
    expect(window.ENV.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBeUndefined();
    expect(window.ENV.NEXT_PUBLIC_FIREBASE_API_KEY).toBeUndefined();
    expect(window.ENV_STATUS.loaded).toBe(0);
  });

  test('flags missing critical variables', () => {
    runInject({ NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-ABC123' });
    expect(window.ENV_STATUS.criticalMissing).toEqual(
      expect.arrayContaining([
        'NEXT_PUBLIC_FIREBASE_API_KEY',
        'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
        'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'
      ])
    );
  });

  test('reports no critical missing when all critical vars present', () => {
    runInject({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaRealKey123',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'my-project',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'my-project.firebaseapp.com'
    });
    expect(window.ENV_STATUS.criticalMissing).toEqual([]);
  });

  test('exposes getEnv helper with fallback', () => {
    runInject({ NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaRealKey123' });
    expect(window.getEnv('NEXT_PUBLIC_FIREBASE_API_KEY')).toBe('AIzaRealKey123');
    expect(window.getEnv('DOES_NOT_EXIST', 'fallback')).toBe('fallback');
    expect(window.getEnv('DOES_NOT_EXIST')).toBeNull();
  });

  test('getEnvStatus returns the same status object', () => {
    runInject({ NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaRealKey123' });
    expect(window.getEnvStatus()).toBe(window.ENV_STATUS);
  });

  test('dispatches env-loaded event', () => {
    const handler = jest.fn();
    window.addEventListener('env-loaded', handler);
    runInject({ NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaRealKey123' });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].detail.loaded).toBe(1);
    window.removeEventListener('env-loaded', handler);
  });
});
