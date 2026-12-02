// ============================================================================
// 通用忽略目录 / 文件 + 工作区文件分组
//
// fmt 与 lint 共用同一份忽略清单，避免两处规则漂移。
// 新增 app / package 时优先扩展这里的分组，而不是在各个 override 中逐个补路径。
// ============================================================================

// 通用忽略目录 / 文件。
// 按「依赖 → 产物 → 报告 → 缓存 → 生成文件」分组，新增工具目录时只改这里。
export const commonIgnorePatterns = [
  // 依赖目录
  '**/node_modules/**',

  // 构建产物（Vite 默认输出 dist；各 app 可能自定义 outDir）
  '**/dist/**',
  '**/dist-ssr/**',
  'apps/**/build/**',
  '**/output/**',
  '**/.output/**',

  // 测试 / 覆盖率 / 浏览器测试报告
  '**/coverage/**',
  '**/.nyc_output/**',
  '**/playwright-report/**',
  '**/test-results/**',
  '**/cypress/videos/**',
  '**/cypress/screenshots/**',
  '**/__screenshots__/**',

  // 静态资源目录（模板、图标、字体等）
  '**/public/**',
  '**/static/**',

  // Storybook 产物
  '**/storybook-static/**',
  '**/.storybook-static/**',

  // 缓存与编辑器目录
  '**/.cache/**',
  '**/.turbo/**',
  '**/.temp/**',
  '**/.vite/**',
  '**/.vscode/**',
  '**/.idea/**',
  '**/.claude/**',

  // 快照、压缩产物、生成代码
  '**/__snapshots__/**',
  '**/*.min.js',
  '**/*.min.css',
  '**/*.generated.*',
  '**/*.tsbuildinfo',

  // 锁文件与变更日志
  '**/pnpm-lock.yaml',
  '**/package-lock.json',
  '**/yarn.lock',
  '**/bun.lockb',
  '**/CHANGELOG.md',
];

// 类型声明文件没有运行时代码，lint 阶段跳过；fmt 仍可覆盖手写声明。
export const lintOnlyIgnorePatterns = ['**/*.d.ts'];

// app 源码：浏览器环境；禁止 Node 内置模块，直接使用 process.env 只给警告。
export const appSourceFiles = ['apps/**/src/**/*.{js,jsx,ts,tsx,vue}'];

// 明确运行在浏览器侧的共享包：与 app 一样按浏览器环境处理。
// 框架无关或 Node 侧 package 不在此列，避免误伤；新增浏览器包时在此补充。
export const browserPackageSourceFiles = [
  'packages/{ui*,theme,language,request}/src/**/*.{js,jsx,ts,tsx,vue}',
];

// 浏览器侧源码总表：app + 浏览器包 + Storybook stories。
export const browserSourceFiles = [
  ...appSourceFiles,
  ...browserPackageSourceFiles,
  '**/*.stories.{js,jsx,ts,tsx}',
  '**/*.stories.vue',
];

// 测试与测试初始化文件：统一启用 Vitest 环境并放宽测试专用规则。
export const testFiles = [
  '**/*.{test,spec}.{js,jsx,ts,tsx,mjs,cjs}',
  '**/*.bench.{js,jsx,ts,tsx,mjs,cjs}',
  '**/__tests__/**/*.{js,jsx,ts,tsx,vue}',
  '**/vitest.setup.{js,ts,mjs,mts}',
  '**/test/setup.{js,ts,mjs,mts}',
  '**/setupTests.{js,ts,jsx,tsx}',
];

// Node 侧配置与脚本：构建、代码生成、工具链配置统一按 Node 环境处理。
export const nodeFiles = [
  '**/*.config.{js,ts,mjs,mts,cjs,cts}',
  'tooling/**/*.{js,ts,mjs,mts,cjs,cts}',
  'scripts/**/*.{js,ts,mjs,mts,cjs,cts}',
  'packages/**/scripts/**/*.{js,ts,mjs,mts,cjs,cts}',
];
