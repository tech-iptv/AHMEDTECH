const fs = require('fs');
const os = require('os');
const path = require('path');

const build = require('../build.js');

describe('buildEnvVars', () => {
  test('applies fallback defaults when env is empty', () => {
    const vars = build.buildEnvVars({});
    expect(vars.NEXT_PUBLIC_FIREBASE_API_KEY).toBe('');
    expect(vars.NEXT_PUBLIC_DEFAULT_OWNER_USERNAME).toBe('TECHPRO');
    expect(vars.NEXT_PUBLIC_DEFAULT_OWNER_NAME).toBe('AHMEDTECH');
    expect(vars.NEXT_PUBLIC_PBKDF2_ITERATIONS).toBe('310000');
    expect(vars.NEXT_PUBLIC_FIREBASE_SYNC).toBe('true');
  });

  test('uses provided env values over defaults', () => {
    const vars = build.buildEnvVars({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'real-key',
      NEXT_PUBLIC_DEFAULT_OWNER_USERNAME: 'boss',
      NEXT_PUBLIC_FIREBASE_SYNC: 'false'
    });
    expect(vars.NEXT_PUBLIC_FIREBASE_API_KEY).toBe('real-key');
    expect(vars.NEXT_PUBLIC_DEFAULT_OWNER_USERNAME).toBe('boss');
    expect(vars.NEXT_PUBLIC_FIREBASE_SYNC).toBe('false');
  });

  test('produces exactly 13 keys', () => {
    expect(Object.keys(build.buildEnvVars({}))).toHaveLength(13);
  });
});

describe('getMissingVars', () => {
  test('reports all required vars missing when empty', () => {
    const missing = build.getMissingVars(build.buildEnvVars({}));
    expect(missing).toEqual(build.REQUIRED_VARS);
  });

  test('reports none missing when all required present', () => {
    const vars = build.buildEnvVars({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'k',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'p',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'd'
    });
    expect(build.getMissingVars(vars)).toEqual([]);
  });

  test('reports only the missing subset', () => {
    const vars = build.buildEnvVars({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'k',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'd'
    });
    expect(build.getMissingVars(vars)).toEqual(['NEXT_PUBLIC_FIREBASE_PROJECT_ID']);
  });
});

describe('escapeHtmlValue', () => {
  test('escapes all HTML-sensitive characters', () => {
    expect(build.escapeHtmlValue(`<a href="x">&'`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#x27;'
    );
  });

  test('escapes ampersand before other entities (no double-escaping)', () => {
    expect(build.escapeHtmlValue('&lt;')).toBe('&amp;lt;');
  });

  test('coerces non-string values to string', () => {
    expect(build.escapeHtmlValue(310000)).toBe('310000');
    expect(build.escapeHtmlValue('')).toBe('');
  });
});

describe('generateMetaTags', () => {
  test('creates one indented meta tag per entry', () => {
    const tags = build.generateMetaTags({ FOO: 'bar', BAZ: 'qux' });
    expect(tags).toBe(
      '    <meta name="FOO" content="bar">\n    <meta name="BAZ" content="qux">'
    );
  });

  test('escapes values inside content attribute', () => {
    const tags = build.generateMetaTags({ KEY: '"><script>' });
    expect(tags).toContain('content="&quot;&gt;&lt;script&gt;"');
  });
});

describe('injectMetaTags', () => {
  test('replaces the placeholder block when present', () => {
    const html =
      '<head>\n<!-- Vercel Environment Variables -->\nOLD\n<!-- /Vercel Environment Variables -->\n</head>';
    const result = build.injectMetaTags(html, '    <meta name="A" content="1">');
    expect(result.injected).toBe(true);
    expect(result.html).toContain('<meta name="A" content="1">');
    expect(result.html).not.toContain('OLD');
  });

  test('inserts after charset meta when no placeholder', () => {
    const html = '<head><meta charset="UTF-8"></head>';
    const result = build.injectMetaTags(html, '    <meta name="A" content="1">');
    expect(result.injected).toBe(true);
    expect(result.html).toContain('<meta charset="UTF-8">');
    expect(result.html).toContain('<!-- Vercel Environment Variables -->');
    expect(result.html).toContain('<meta name="A" content="1">');
  });

  test('returns unchanged html when neither placeholder nor charset exists', () => {
    const html = '<head></head>';
    const result = build.injectMetaTags(html, '    <meta name="A" content="1">');
    expect(result.injected).toBe(false);
    expect(result.html).toBe(html);
  });
});

describe('buildConfigJson', () => {
  test('returns Vercel Build Output API v3 config', () => {
    expect(build.buildConfigJson()).toEqual({
      version: 3,
      routes: [{ src: '/(.*)', dest: '/$1' }]
    });
  });
});

describe('copyDir / copyDirContents', () => {
  let tmp;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ahmedtech-build-'));
  });

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  test('copyDir returns false for a missing source', () => {
    const dest = path.join(tmp, 'dest');
    expect(build.copyDir(path.join(tmp, 'nope'), dest)).toBe(false);
    expect(fs.existsSync(dest)).toBe(false);
  });

  test('copyDir recursively copies nested files and directories', () => {
    const src = path.join(tmp, 'src');
    const nested = path.join(src, 'nested');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(src, 'a.txt'), 'A');
    fs.writeFileSync(path.join(nested, 'b.txt'), 'B');

    const dest = path.join(tmp, 'dest');
    expect(build.copyDir(src, dest)).toBe(true);
    expect(fs.readFileSync(path.join(dest, 'a.txt'), 'utf8')).toBe('A');
    expect(fs.readFileSync(path.join(dest, 'nested', 'b.txt'), 'utf8')).toBe('B');
  });

  test('copyDirContents copies contents into an existing directory', () => {
    const src = path.join(tmp, 'src');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, 'file.txt'), 'hello');

    const dest = path.join(tmp, 'dest');
    build.copyDirContents(src, dest);
    expect(fs.readFileSync(path.join(dest, 'file.txt'), 'utf8')).toBe('hello');
  });
});

describe('main', () => {
  let tmp;
  let logSpy;
  let warnSpy;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ahmedtech-main-'));
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  test('produces a full dist and .vercel output from a minimal project', () => {
    fs.writeFileSync(
      path.join(tmp, 'index.html'),
      '<head><meta charset="UTF-8"></head><body></body>'
    );
    fs.writeFileSync(path.join(tmp, 'style.css'), 'body{}');
    fs.writeFileSync(path.join(tmp, 'config.js'), '// config');
    fs.writeFileSync(path.join(tmp, 'script.js'), '// script');
    fs.writeFileSync(path.join(tmp, 'inject-env.js'), '// inject');
    fs.writeFileSync(path.join(tmp, 'logo.png'), 'PNGDATA');

    build.main(tmp);

    const distIndex = fs.readFileSync(path.join(tmp, 'dist', 'index.html'), 'utf8');
    expect(distIndex).toContain('<!-- Vercel Environment Variables -->');
    expect(distIndex).toContain('name="NEXT_PUBLIC_FIREBASE_SYNC"');

    expect(fs.existsSync(path.join(tmp, 'dist', 'style.css'))).toBe(true);
    expect(fs.existsSync(path.join(tmp, 'dist', 'logo.png'))).toBe(true);

    const vercelConfig = JSON.parse(
      fs.readFileSync(path.join(tmp, '.vercel', 'output', 'config.json'), 'utf8')
    );
    expect(vercelConfig).toEqual(build.buildConfigJson());
    expect(
      fs.existsSync(path.join(tmp, '.vercel', 'output', 'static', 'index.html'))
    ).toBe(true);
  });
});
