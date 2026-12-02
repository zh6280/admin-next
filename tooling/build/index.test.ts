import { describe, expect, it } from 'vite-plus/test';

import { toBase, toBoolean, toHost, toNumber, toRelativeSubdir, toSourcemap } from './index.ts';

describe('toNumber', () => {
  it('falls back when the value is missing, null, or empty', () => {
    expect(toNumber(undefined, 8888)).toBe(8888);
    expect(toNumber(null, 8888)).toBe(8888);
    expect(toNumber('', 8888)).toBe(8888);
    expect(toNumber('   ', 8888)).toBe(8888);
  });

  it('falls back for non-finite values', () => {
    expect(toNumber('abc', 8888)).toBe(8888);
    expect(toNumber(Number.NaN, 8888)).toBe(8888);
    expect(toNumber(Number.POSITIVE_INFINITY, 8888)).toBe(8888);
  });

  it('keeps explicit numeric values, including zero', () => {
    expect(toNumber('0', 8888)).toBe(0);
    expect(toNumber(0, 8888)).toBe(0);
    expect(toNumber('6280', 8888)).toBe(6280);
  });

  it('ignores non-primitive values instead of stringifying them', () => {
    expect(toNumber({}, 8888)).toBe(8888);
  });
});

describe('toBoolean', () => {
  it('only treats configured truthy values as true', () => {
    expect(toBoolean('true')).toBe(true);
    expect(toBoolean(' TRUE ')).toBe(true);
    expect(toBoolean('false')).toBe(false);
    expect(toBoolean(void 0)).toBe(false);
  });

  it('supports custom truthy values', () => {
    expect(toBoolean('yes', ['yes'])).toBe(true);
    expect(toBoolean('true', ['yes'])).toBe(false);
  });

  it('returns false for non-primitive values instead of stringifying them', () => {
    expect(toBoolean({})).toBe(false);
  });
});

describe('toHost', () => {
  it('falls back to localhost-only for missing or false values', () => {
    expect(toHost(void 0)).toBe(false);
    expect(toHost('')).toBe(false);
    expect(toHost('false')).toBe(false);
  });

  it('listens on all interfaces for true', () => {
    expect(toHost('true')).toBe(true);
  });

  it('returns explicit hostnames unchanged after trimming', () => {
    expect(toHost('0.0.0.0')).toBe('0.0.0.0');
    expect(toHost(' 127.0.0.1 ')).toBe('127.0.0.1');
  });
});

describe('toBase', () => {
  it('uses the app default when unset or empty', () => {
    expect(toBase(undefined, '/react/')).toBe('/react/');
    expect(toBase('', '/react/')).toBe('/react/');
  });

  it('normalizes sub-paths with leading and trailing slashes', () => {
    expect(toBase('vue', '/react/')).toBe('/vue/');
    expect(toBase('/vue', '/react/')).toBe('/vue/');
    expect(toBase('/vue/', '/react/')).toBe('/vue/');
  });

  it('keeps relative and absolute CDN URLs as-is', () => {
    expect(toBase('./', '/react/')).toBe('./');
    expect(toBase('https://cdn.example.com/react/', '/react/')).toBe(
      'https://cdn.example.com/react/',
    );
  });
});

describe('toSourcemap', () => {
  it('uses mode defaults when unset', () => {
    expect(toSourcemap(undefined, 'production')).toBe(false);
    expect(toSourcemap(undefined, 'staging')).toBe('inline');
    expect(toSourcemap(undefined, 'development')).toBe(true);
    expect(toSourcemap(undefined, 'custom')).toBe(true);
  });

  it('accepts explicit values case-insensitively', () => {
    expect(toSourcemap('hidden', 'production')).toBe('hidden');
    expect(toSourcemap(' INLINE ', 'production')).toBe('inline');
    expect(toSourcemap('true', 'production')).toBe(true);
    expect(toSourcemap('false', 'development')).toBe(false);
  });

  it('falls back to the mode default for unknown values', () => {
    expect(toSourcemap('unknown', 'production')).toBe(false);
    expect(toSourcemap('unknown', 'staging')).toBe('inline');
  });
});

describe('toRelativeSubdir', () => {
  it('falls back when the value is unset or empty', () => {
    expect(toRelativeSubdir(undefined, 'dist', 'VITE_OUT_DIR')).toBe('dist');
    expect(toRelativeSubdir('', 'dist', 'VITE_OUT_DIR')).toBe('dist');
    expect(toRelativeSubdir('   ', 'dist', 'VITE_OUT_DIR')).toBe('dist');
  });

  it('normalizes separators and redundant segments', () => {
    expect(toRelativeSubdir('dist/', 'dist', 'VITE_OUT_DIR')).toBe('dist');
    expect(toRelativeSubdir('./dist', 'dist', 'VITE_OUT_DIR')).toBe('dist');
    expect(toRelativeSubdir('build\\output', 'dist', 'VITE_OUT_DIR')).toBe('build/output');
    expect(toRelativeSubdir('build//output/', 'dist', 'VITE_OUT_DIR')).toBe('build/output');
  });

  it('rejects absolute paths, traversal, and source directories', () => {
    expect(() => toRelativeSubdir('/', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('C:\\dist', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('.', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('..', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('foo/../bar', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('src', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    // Windows 大小写不敏感：'SRC' 仍指向 src。
    expect(() => toRelativeSubdir('SRC', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
    expect(() => toRelativeSubdir('node_modules', 'dist', 'VITE_OUT_DIR')).toThrow(/VITE_OUT_DIR/);
  });
});
