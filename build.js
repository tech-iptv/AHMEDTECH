// ============================================
// VERCEL BUILD SCRIPT
// Injects environment variables into HTML meta tags
// ============================================

const fs = require('fs');
const path = require('path');

// Required Firebase variables that must be present for a complete build
const REQUIRED_VARS = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'
];

// Static files copied verbatim into the build output
const FILES_TO_COPY = [
  'style.css',
  'config.js',
  'script.js',
  'inject-env.js'
];

// Directories that may contain images to copy into the build output
const IMAGE_DIRS = [
  'images',
  'img',
  'assets',
  'assets/images',
  'assets/img',
  'public',
  'public/images',
  'static',
  'static/images',
  'media',
  'uploads',
  'backgrounds',
  'bg'
];

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico', '.bmp'];

// Build the map of environment variables (with fallbacks) to inject.
function buildEnvVars(env = process.env) {
  return {
    // Firebase Configuration
    'NEXT_PUBLIC_FIREBASE_API_KEY': env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN': env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID': env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET': env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID': env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    'NEXT_PUBLIC_FIREBASE_APP_ID': env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
    'NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID': env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '',

    // Default Owner Account
    'NEXT_PUBLIC_DEFAULT_OWNER_USERNAME': env.NEXT_PUBLIC_DEFAULT_OWNER_USERNAME || 'TECHPRO',
    'NEXT_PUBLIC_DEFAULT_OWNER_NAME': env.NEXT_PUBLIC_DEFAULT_OWNER_NAME || 'AHMEDTECH',
    'NEXT_PUBLIC_DEFAULT_OWNER_PASSWORD': env.NEXT_PUBLIC_DEFAULT_OWNER_PASSWORD || '',

    // Security Settings
    'NEXT_PUBLIC_PBKDF2_ITERATIONS': env.NEXT_PUBLIC_PBKDF2_ITERATIONS || '310000',
    'NEXT_PUBLIC_PASSWORD_SALT': env.NEXT_PUBLIC_PASSWORD_SALT || '',
    'NEXT_PUBLIC_FIREBASE_SYNC': env.NEXT_PUBLIC_FIREBASE_SYNC || 'true'
  };
}

// Return the list of required variables that are missing/empty.
function getMissingVars(envVars) {
  return REQUIRED_VARS.filter(v => !envVars[v] || envVars[v] === '');
}

// Escape a value so it is safe to embed inside an HTML attribute.
function escapeHtmlValue(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// Generate the meta tag block (as a string) for the given env vars.
function generateMetaTags(envVars) {
  return Object.entries(envVars)
    .map(([key, value]) => {
      const escapedValue = escapeHtmlValue(value);
      return `    <meta name="${key}" content="${escapedValue}">`;
    })
    .join('\n');
}

// Inject the meta tags into the HTML, either replacing the placeholder block
// or inserting after the charset meta tag. Returns { html, injected }.
function injectMetaTags(htmlContent, metaTags) {
  const placeholderPattern = /<!-- Vercel Environment Variables -->[\s\S]*?<!-- \/Vercel Environment Variables -->/;
  const replacement = `<!-- Vercel Environment Variables -->\n${metaTags}\n    <!-- /Vercel Environment Variables -->`;

  if (placeholderPattern.test(htmlContent)) {
    return { html: htmlContent.replace(placeholderPattern, replacement), injected: true };
  }

  const charsetMeta = htmlContent.match(/<meta charset="[^"]+">/i);
  if (charsetMeta) {
    const html = htmlContent.replace(
      charsetMeta[0],
      `${charsetMeta[0]}\n    <!-- Vercel Environment Variables -->\n${metaTags}\n    <!-- /Vercel Environment Variables -->`
    );
    return { html, injected: true };
  }

  return { html: htmlContent, injected: false };
}

// Vercel Build Output API config.
function buildConfigJson() {
  return {
    version: 3,
    routes: [
      {
        src: '/(.*)',
        dest: '/$1'
      }
    ]
  };
}

// Copy a directory recursively. Returns false if the source is missing.
function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[Build] ⚠️ Source directory not found: ${src}`);
    return false;
  }

  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
      console.log(`[Build] ✅ Copied: ${srcPath} → ${destPath}`);
    }
  }
  return true;
}

// Copy the contents of a directory recursively (used for .vercel output).
function copyDirContents(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirContents(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main(rootDir = __dirname) {
  const envVars = buildEnvVars();

  console.log('[Build] Starting build process...');
  console.log('[Build] Environment check:');
  console.log('  - NODE_ENV:', process.env.NODE_ENV);
  console.log('  - VERCEL_ENV:', process.env.VERCEL_ENV);
  console.log('  - VERCEL_URL:', process.env.VERCEL_URL);

  const missingVars = getMissingVars(envVars);

  if (missingVars.length > 0) {
    console.warn('[Build] ⚠️ Warning: Missing environment variables:', missingVars.join(', '));
    console.warn('[Build] The app will use fallback values from config.js');
  } else {
    console.log('[Build] ✅ All required Firebase environment variables present');
  }

  // Create dist directory
  const distDir = path.join(rootDir, 'dist');
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  // Read source HTML
  const sourceHtmlPath = path.join(rootDir, 'index.html');
  if (!fs.existsSync(sourceHtmlPath)) {
    console.error('[Build] ❌ Error: index.html not found!');
    process.exit(1);
  }

  let htmlContent = fs.readFileSync(sourceHtmlPath, 'utf8');

  // Generate meta tags for environment variables
  const metaTags = generateMetaTags(envVars);

  const { html, injected } = injectMetaTags(htmlContent, metaTags);
  htmlContent = html;
  if (injected) {
    console.log('[Build] ✅ Injected environment variables into HTML meta tags');
  }

  // Write processed HTML to dist
  const outputHtmlPath = path.join(distDir, 'index.html');
  fs.writeFileSync(outputHtmlPath, htmlContent);
  console.log('[Build] ✅ Written dist/index.html');

  // Copy static files to dist
  FILES_TO_COPY.forEach(file => {
    const srcPath = path.join(rootDir, file);
    const destPath = path.join(distDir, file);

    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, destPath);
      console.log(`[Build] ✅ Copied ${file}`);
    } else {
      console.warn(`[Build] ⚠️ Warning: ${file} not found, skipping`);
    }
  });

  // Copy image directories
  console.log('[Build] 📁 Checking for image directories...');

  IMAGE_DIRS.forEach(dir => {
    const srcDir = path.join(rootDir, dir);
    const destDir = path.join(distDir, dir);

    if (fs.existsSync(srcDir)) {
      const stats = fs.statSync(srcDir);
      if (stats.isDirectory()) {
        console.log(`[Build] 📂 Found directory: ${dir}`);
        copyDir(srcDir, destDir);
      }
    }
  });

  // Copy individual image files in root directory
  const rootFiles = fs.readdirSync(rootDir);

  rootFiles.forEach(file => {
    const ext = path.extname(file).toLowerCase();
    if (IMAGE_EXTENSIONS.includes(ext)) {
      const srcPath = path.join(rootDir, file);
      const destPath = path.join(distDir, file);

      const stats = fs.statSync(srcPath);
      if (stats.isFile()) {
        fs.copyFileSync(srcPath, destPath);
        console.log(`[Build] ✅ Copied image: ${file}`);
      }
    }
  });

  // Create .vercel/output/static structure (for Vercel Build Output API)
  const vercelOutputDir = path.join(rootDir, '.vercel', 'output', 'static');
  if (!fs.existsSync(vercelOutputDir)) {
    fs.mkdirSync(vercelOutputDir, { recursive: true });
  }

  copyDirContents(distDir, vercelOutputDir);
  console.log('[Build] ✅ Copied files to .vercel/output/static');

  // Create config.json for Vercel Build Output API
  fs.writeFileSync(
    path.join(rootDir, '.vercel', 'output', 'config.json'),
    JSON.stringify(buildConfigJson(), null, 2)
  );

  console.log('[Build] ✅ Created .vercel/output/config.json');

  // Log summary
  console.log('\n[Build] ✅ Build completed successfully!');
  console.log('\n[Build] Summary:');
  console.log(`  - Output directory: ${distDir}`);
  console.log(`  - Files processed: ${FILES_TO_COPY.length + 1}`);
  console.log(`  - Environment variables injected: ${Object.keys(envVars).length}`);

  // List all files in dist
  console.log('\n[Build] Files in dist:');
  function listDir(dir, prefix = '') {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        console.log(`${prefix}📁 ${entry.name}/`);
        listDir(fullPath, prefix + '  ');
      } else {
        const stats = fs.statSync(fullPath);
        console.log(`${prefix}📄 ${entry.name} (${stats.size} bytes)`);
      }
    }
  }
  listDir(distDir);
}

module.exports = {
  REQUIRED_VARS,
  FILES_TO_COPY,
  IMAGE_DIRS,
  IMAGE_EXTENSIONS,
  buildEnvVars,
  getMissingVars,
  escapeHtmlValue,
  generateMetaTags,
  injectMetaTags,
  buildConfigJson,
  copyDir,
  copyDirContents,
  main
};

if (require.main === module) {
  main();
}
