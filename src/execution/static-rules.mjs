// Shared fixed rules. Workspace text is data, not executable code.
const SOURCE = /\.(?:[cm]?[jt]sx?|html|css|lua|luau|py|gd|cs)$/i;
export const RULES = Object.freeze([
  Object.freeze({ id: 'source-present', test: entries => entries.some(([path, content]) => SOURCE.test(path) && content.trim().length > 0) }),
  Object.freeze({ id: 'no-nul-text', test: entries => entries.every(([, content]) => !content.includes('\0')) }),
  Object.freeze({ id: 'strict-json', test: entries => entries.every(([path, content]) => {
    if (!/\.json$/i.test(path)) return true;
    try { JSON.parse(content); return true; } catch { return false; }
  }) }),
  Object.freeze({ id: 'package-shape', test: entries => {
    const manifest = entries.find(([path]) => path === 'package.json');
    if (!manifest) return true;
    try {
      const value = JSON.parse(manifest[1]);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      if (Object.hasOwn(value, 'scripts')) {
        if (!value.scripts || typeof value.scripts !== 'object' || Array.isArray(value.scripts) ||
            !Object.values(value.scripts).every(script => typeof script === 'string')) return false;
      }
      return true;
    } catch { return false; }
  } }),
]);
export const STATIC_SUITE_VERSION = 'workspace-static-v1';
export const STATIC_CHECK_IDS = Object.freeze(RULES.map(rule => rule.id));
