// ============================================================================
// 文件覆盖规则（overrides）
//
// 每个 override 支持 files / excludeFiles / env / globals / jsPlugins /
// plugins / rules。其中 plugins 会与根 plugins 合并；rules 按声明顺序叠加，
// 后面的 override 覆盖前面的同名规则。files / excludeFiles 相对于工作区根匹配。
// ============================================================================
import type { OxlintConfig } from 'vite-plus/lint';

import { browserSourceFiles, nodeFiles, testFiles } from './patterns.ts';
import { typescriptSyntaxRules, typescriptTypeAwareRules } from './typescript-rules.ts';

type LintOverrides = NonNullable<OxlintConfig['overrides']>;

export const overrides: LintOverrides = [
  // ----------------------------------------------------------------------
  // 9.1 浏览器应用与共享包源码
  // 只暴露浏览器全局；禁止 Node 内置模块，直接使用 process.env 给出警告。
  // ----------------------------------------------------------------------
  {
    files: browserSourceFiles,
    env: {
      browser: true,
    },
    rules: {
      'import/no-nodejs-modules': 'error',
      'node/no-process-env': 'warn',
    },
  },

  // ----------------------------------------------------------------------
  // 9.2 TypeScript 语法规则
  // 适用于 .ts / .tsx / .vue（SFC 的 <script>），不包含类型感知规则。
  // ----------------------------------------------------------------------
  {
    files: ['**/*.{ts,tsx,vue}'],
    rules: {
      ...typescriptSyntaxRules,
    },
  },

  // ----------------------------------------------------------------------
  // 9.3 Vue 单文件组件（SFC）
  //
  // Oxlint 只检查 <script> / <script setup>，不解析 <template>：
  //   - 类型检查由 vue-tsc 负责（vp lint 的 typeCheck 不覆盖 SFC 内部）；
  //   - 模板 a11y/style 需要 eslint-plugin-vue 才能覆盖。
  // 本项目采用「script 由 Oxlint、类型由 vue-tsc」的分工，不引入 ESLint。
  // ----------------------------------------------------------------------
  {
    files: ['**/*.vue'],
    env: {
      browser: true,
      vue: true,
    },
    // override 的 plugins 与根 plugins 合并，因此这里只追加 vue。
    plugins: ['vue'],
    rules: {
      // 组件 props 约定：required 与 default 不能同时出现。
      'vue/no-required-prop-with-default': 'error',

      // <script setup> 约定。
      'vue/no-import-compiler-macros': 'error',
      'vue/define-emits-declaration': 'error',
      'vue/define-props-declaration': 'error',
      'vue/define-props-destructuring': 'warn',

      // props / ref 风格。
      'vue/component-definition-name-casing': 'warn',
      'vue/prop-name-casing': 'warn',
      'vue/require-prop-types': 'warn',
      'vue/require-default-prop': 'warn',
      'vue/require-direct-export': 'warn',
      'vue/require-typed-ref': 'warn',
      'vue/next-tick-style': 'warn',
      'vue/no-multiple-slot-args': 'error',
      'vue/max-props': ['warn', { maxProps: 20 }],
    },
  },

  // ----------------------------------------------------------------------
  // 9.4 React / JSX 组件文件
  // ----------------------------------------------------------------------
  {
    files: ['**/*.{jsx,tsx}'],
    env: {
      browser: true,
    },
    plugins: ['react', 'react-perf', 'jsx-a11y'],
    rules: {
      // ---- Hooks 与 Fast Refresh ----
      'react/rules-of-hooks': 'error',
      // 去重：关闭 oxc 原生 hooks 检查，保留官方移植版规则。
      'react/hooks': 'off',
      'react/exhaustive-effect-dependencies': 'off',
      'react/exhaustive-deps': 'warn',
      'react/only-export-components': [
        'warn',
        { allowConstantExport: true, allowCompoundComponents: true },
      ],

      // ---- 列表、key 与渲染正确性 ----
      'react/jsx-key': [
        'error',
        {
          checkFragmentShorthand: true,
          checkKeyMustBeforeSpread: true,
          warnOnDuplicates: true,
        },
      ],
      'react/no-children-prop': 'warn',
      'react/no-unstable-nested-components': 'error',
      'react/jsx-no-script-url': 'error',

      // ---- 现代 React 组件写法 ----
      // 自动 JSX runtime 无需 import React。
      'react/react-in-jsx-scope': 'off',

      // ---- JSX 风格 ----
      'react/jsx-curly-brace-presence': ['warn', { props: 'never', children: 'never' }],
      'react/jsx-boolean-value': ['warn', 'never'],
      'react/jsx-fragments': ['warn', 'syntax'],
      // 仅要求自定义组件自闭合；原生 HTML 元素保留显式闭合标签的写法。
      'react/self-closing-comp': ['warn', { component: true, html: false }],

      // ---- JSX 无障碍（jsx-a11y）----
      // correctness 类默认 error；下列规则按项目现状降为 warn，避免一次性阻断。
      'jsx-a11y/alt-text': 'warn',
      'jsx-a11y/anchor-has-content': 'warn',
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/control-has-associated-label': 'warn',
      'jsx-a11y/html-has-lang': 'warn',
      'jsx-a11y/iframe-has-title': 'warn',
      'jsx-a11y/img-redundant-alt': 'warn',
      'jsx-a11y/media-has-caption': 'warn',
      'jsx-a11y/mouse-events-have-key-events': 'warn',
      'jsx-a11y/no-access-key': 'warn',
      'jsx-a11y/no-autofocus': 'warn',
      'jsx-a11y/no-noninteractive-element-interactions': 'warn',
      'jsx-a11y/no-redundant-roles': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/prefer-tag-over-role': 'warn',

      // ---- 组件写法与安全 ----
      'react/no-danger': 'warn',
      'react/no-unknown-property': 'warn',
      'react/display-name': 'warn',
      'react/hook-use-state': 'warn',
      'react/jsx-pascal-case': 'warn',
      'react/jsx-no-useless-fragment': 'warn',
      'react/jsx-no-target-blank': [
        'error',
        { allowReferrer: false, enforceDynamicLinks: 'always' },
      ],
      'react/button-has-type': 'error',
    },
  },

  // ----------------------------------------------------------------------
  // 9.5 TypeScript 类型感知规则
  // 只适用于 .ts / .tsx；.vue 的 <script> 由 vue-tsc 负责类型检查，
  // 避免 tsgolint 对 SFC 产生解析噪声。
  // ----------------------------------------------------------------------
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      ...typescriptTypeAwareRules,
    },
  },

  // ----------------------------------------------------------------------
  // 9.6 测试文件（Vitest）
  // 启用 vitest 环境与插件；测试代码允许更宽松的写法。
  // ----------------------------------------------------------------------
  {
    files: testFiles,
    env: {
      vitest: true,
    },
    plugins: ['vitest'],
    rules: {
      // 测试中允许 console、any、空函数、未处理的 Promise 与 Node API。
      'no-console': 'off',
      'typescript/no-explicit-any': 'off',
      'no-empty-function': 'off',
      'typescript/no-floating-promises': 'off',
      'import/no-nodejs-modules': 'off',
      'node/no-process-env': 'off',

      // 聚焦测试与跳过测试必须有意识处理。
      'vitest/no-disabled-tests': 'warn',
      // 每个用例至少一个断言；禁止空测试。
      'vitest/expect-expect': 'warn',
      // 条件测试、todo 提示。
      'vitest/no-conditional-tests': 'warn',
      'vitest/warn-todo': 'warn',
      // 标题与 hook 必须合法且不重复。
      'vitest/no-identical-title': 'error',
      'vitest/no-duplicate-hooks': 'error',
      // hook 放在 describe 顶部。
      'vitest/prefer-hooks-on-top': 'warn',
    },
  },

  // ----------------------------------------------------------------------
  // 9.7 Node.js 工具链配置与脚本
  // 提供 Node 全局变量，并放宽配置/脚本文件的规则。
  // ----------------------------------------------------------------------
  {
    files: nodeFiles,
    env: {
      node: true,
    },
    rules: {
      // 配置文件通常使用 console 输出、CJS 兼容写法与 process.exit。
      'no-console': 'off',
      'import/no-commonjs': 'off',
      'typescript/no-require-imports': 'off',
      'unicorn/no-process-exit': 'off',
      // 配置注释常用 @see/@typeParam 等标注，避免标签名误报。
      'jsdoc/check-tag-names': 'off',
    },
  },

  // ----------------------------------------------------------------------
  // 9.8 CommonJS 文件
  // ----------------------------------------------------------------------
  {
    files: ['**/*.{cjs,cts}'],
    rules: {
      'import/no-commonjs': 'off',
      'typescript/no-require-imports': 'off',
      'unicorn/prefer-module': 'off',
    },
  },
];
