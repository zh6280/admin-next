#!/usr/bin/env node
// ============================================================================
// lint:config
//
// 校验根 vite.config.ts 的 fmt / lint 配置是否与当前 Vite+ 内置的
// Oxlint / Oxfmt schema 对齐。
//
// 背景：
//   Oxlint 对未知规则/插件是静默忽略的。升级 vite-plus 后，如果规则被重命名
//   或移除，`vp check` 可能仍然通过，但对应的检查已经悄悄失效。
//   本脚本在不运行 lint 的情况下，直接读取当前工具链的 configuration_schema.json，
//   对比显式写出的规则名、插件名和 fmt 字段，尽早暴露这类问题。
//
// 用法：
//   pnpm lint:config
//
// 退出码：
//   0 = 通过
//   1 = 发现未知字段/规则，或配置加载失败
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { loadConfigFromFile } from 'vite-plus';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const configPath = path.join(repoRoot, 'vite.config.ts');
const require = createRequire(import.meta.url);

// ----------------------------------------------------------------------------
// Schema 定位
//
// 优先按 Vite+ 自己的依赖解析（保证校验的是 Vite+ 实际使用的版本）；
// 解析失败时再回退到根依赖与 pnpm store，兼容不同的 node_modules 布局。
// ----------------------------------------------------------------------------
function readPackage(packageJsonPath) {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const schemaPath = path.join(path.dirname(packageJsonPath), 'configuration_schema.json');

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Missing configuration_schema.json next to ${packageJsonPath}`);
  }

  return {
    version: packageJson.version,
    schema: JSON.parse(fs.readFileSync(schemaPath, 'utf8')),
  };
}

function findInPnpmStore(pkgName) {
  const storeDir = path.join(repoRoot, 'node_modules', '.pnpm');
  if (!fs.existsSync(storeDir)) return null;

  const entries = fs
    .readdirSync(storeDir)
    .filter((entry) => entry.startsWith(`${pkgName}@`))
    .toSorted();

  for (const entry of entries.toReversed()) {
    const packageJsonPath = path.join(storeDir, entry, 'node_modules', pkgName, 'package.json');
    if (fs.existsSync(packageJsonPath)) return readPackage(packageJsonPath);
  }

  return null;
}

function resolvePackage(pkgName) {
  const requireBases = [];

  // 1) Vite+ 的依赖树：校验 Vite+ 实际使用的 Oxlint / Oxfmt 版本。
  try {
    requireBases.push(createRequire(require.resolve('vite-plus/package.json')));
  } catch {
    // vite-plus 不在当前解析路径时，继续尝试根依赖。
  }

  // 2) 根依赖：适用于把 oxlint / oxfmt 显式装到根上的场景。
  requireBases.push(require);

  for (const baseRequire of requireBases) {
    try {
      return readPackage(baseRequire.resolve(`${pkgName}/package.json`));
    } catch {
      // 继续尝试下一个解析基址。
    }
  }

  // 3) pnpm store：兼容 Vite+ 未来改变依赖布局的情况。
  const fromStore = findInPnpmStore(pkgName);
  if (fromStore) return fromStore;

  throw new Error(`Cannot locate ${pkgName}/configuration_schema.json. Run "vp install" first.`);
}

// ----------------------------------------------------------------------------
// 配置校验
// ----------------------------------------------------------------------------
const errors = [];

function fail(scope, message) {
  errors.push(`${scope}: ${message}`);
}

function checkKeys(value, allowedKeys, scope) {
  for (const key of Object.keys(value ?? {})) {
    if (!allowedKeys.has(key)) {
      fail(scope, `unknown field "${key}"`);
    }
  }
}

function checkStringValues(values, allowedValues, scope) {
  if (values === undefined) return;

  if (!Array.isArray(values)) {
    fail(scope, 'must be an array');
    return;
  }

  for (const value of values) {
    if (typeof value !== 'string' || !allowedValues.has(value)) {
      fail(scope, `unknown value ${JSON.stringify(value)}`);
    }
  }
}

function ruleSeverity(value) {
  return Array.isArray(value) ? value[0] : value;
}

async function main() {
  const oxlint = resolvePackage('oxlint');
  const oxfmt = resolvePackage('oxfmt');

  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' }, configPath);

  if (!loaded?.config) {
    throw new Error(`Cannot load ${configPath}`);
  }

  const { lint, fmt } = loaded.config;
  if (!lint) throw new Error('vite.config.ts is missing the "lint" block');
  if (!fmt) throw new Error('vite.config.ts is missing the "fmt" block');

  const lintDefinitions = oxlint.schema.definitions;
  const fmtDefinitions = oxfmt.schema.definitions;

  const lintTopLevelKeys = new Set(Object.keys(oxlint.schema.properties));
  const lintRuleNames = new Set(Object.keys(lintDefinitions.DummyRuleMap.properties));
  const lintPluginNames = new Set(lintDefinitions.LintPluginOptionsSchema.enum);
  const lintCategoryNames = new Set(Object.keys(lintDefinitions.OxlintCategories.properties));
  const lintOptionNames = new Set(Object.keys(lintDefinitions.OxlintOptions.properties));
  const lintOverrideKeys = new Set(Object.keys(lintDefinitions.OxlintOverride.properties));
  const lintSettingsKeys = new Set(Object.keys(lintDefinitions.OxlintSettings.properties));
  const lintSeverities = new Set(['allow', 'off', 'warn', 'error', 'deny', 0, 1, 2]);

  const lintSettingsDefinitions = {
    jest: 'JestPluginSettings',
    jsdoc: 'JSDocPluginSettings',
    'jsx-a11y': 'JSXA11yPluginSettings',
    next: 'NextPluginSettings',
    react: 'ReactPluginSettings',
    vitest: 'VitestPluginSettings',
  };

  const fmtTopLevelKeys = new Set(Object.keys(oxfmt.schema.properties));
  const fmtOptionKeys = new Set(Object.keys(fmtDefinitions.FormatConfig.properties));
  const fmtOverrideKeys = new Set(Object.keys(fmtDefinitions.OxfmtOverrideConfig.properties));

  // 自定义 JS 插件规则不在 Oxlint 内置 schema 中，按插件名前缀跳过。
  const customRulePrefixes = new Set();
  const collectCustomPlugins = (plugins) => {
    for (const plugin of plugins ?? []) {
      if (typeof plugin?.name === 'string') {
        customRulePrefixes.add(`${plugin.name}/`);
      }
    }
  };
  collectCustomPlugins(lint.jsPlugins);
  for (const override of lint.overrides ?? []) {
    collectCustomPlugins(override.jsPlugins);
  }

  const isCustomRule = (name) => [...customRulePrefixes].some((prefix) => name.startsWith(prefix));

  let ruleEntryCount = 0;
  let customRuleEntryCount = 0;

  function checkRules(rules, scope) {
    for (const [name, value] of Object.entries(rules ?? {})) {
      ruleEntryCount += 1;

      if (isCustomRule(name)) {
        customRuleEntryCount += 1;
        continue;
      }

      if (!lintRuleNames.has(name)) {
        fail(scope, `unknown rule "${name}"`);
        continue;
      }

      const severity = ruleSeverity(value);
      if (!lintSeverities.has(severity)) {
        fail(scope, `rule "${name}" has invalid severity ${JSON.stringify(severity)}`);
      }
    }
  }

  // lint 顶层与各子块
  checkKeys(lint, lintTopLevelKeys, 'lint');
  checkKeys(lint.categories, lintCategoryNames, 'lint.categories');
  for (const [name, value] of Object.entries(lint.categories ?? {})) {
    if (!lintSeverities.has(value)) {
      fail('lint.categories', `category "${name}" has invalid severity ${JSON.stringify(value)}`);
    }
  }
  checkKeys(lint.options, lintOptionNames, 'lint.options');
  checkStringValues(lint.plugins, lintPluginNames, 'lint.plugins');
  checkKeys(lint.settings, lintSettingsKeys, 'lint.settings');
  for (const [name, value] of Object.entries(lint.settings ?? {})) {
    const definitionName = lintSettingsDefinitions[name];
    const definition = definitionName ? lintDefinitions[definitionName] : undefined;
    if (definition?.properties) {
      checkKeys(value, new Set(Object.keys(definition.properties)), `lint.settings.${name}`);
    }
  }
  checkRules(lint.rules, 'lint.rules');

  // lint overrides
  for (const [index, override] of (lint.overrides ?? []).entries()) {
    const scope = `lint.overrides[${index}]`;
    checkKeys(override, lintOverrideKeys, scope);
    if (!override.files) fail(scope, 'missing "files"');
    checkStringValues(override.plugins, lintPluginNames, `${scope}.plugins`);
    checkRules(override.rules, `${scope}.rules`);
  }

  // fmt 顶层与各子块
  checkKeys(fmt, fmtTopLevelKeys, 'fmt');
  for (const [index, override] of (fmt.overrides ?? []).entries()) {
    const scope = `fmt.overrides[${index}]`;
    checkKeys(override, fmtOverrideKeys, scope);
    if (!override.files) fail(scope, 'missing "files"');
    checkKeys(override.options, fmtOptionKeys, `${scope}.options`);
  }

  const lintOverrideCount = (lint.overrides ?? []).length;
  const fmtOverrideCount = (fmt.overrides ?? []).length;

  console.log(`Validating ${path.relative(repoRoot, configPath)}`);
  console.log(`  Oxlint ${oxlint.version}`);
  console.log(`  Oxfmt  ${oxfmt.version}`);
  console.log(
    `  lint:  ${ruleEntryCount} rule entries ` +
      `(${customRuleEntryCount} custom-plugin skipped), ${lintOverrideCount} overrides`,
  );
  console.log(`  fmt:   ${Object.keys(fmt).length} options, ${fmtOverrideCount} overrides`);

  if (errors.length > 0) {
    console.error(`\nFound ${errors.length} config issue(s):`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log('\nConfig matches the installed Oxlint / Oxfmt schemas.');
}

try {
  await main();
} catch (error) {
  console.error(`lint:config failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
