# admin-next

Vite+ 驱动的后台管理模板 monorepo，当前提供 React 19 版本；Vue 3 版本待 Vue 3.6 + 原生 TS 7 支持后接入，工程架构已为其预留。

> 当前处于基础设施搭建阶段：共享包和 React app 的业务架构仍在逐步完善，部分样例代码的格式/lint 待后续清理。

## 目录结构

| 路径                       | 说明                                                                  |
| -------------------------- | --------------------------------------------------------------------- |
| `apps/website/admin-react` | React 19 管理端                                                       |
| `packages/*`               | 共享包占位（constants/language/request/theme/types/ui/utils，建设中） |
| `tooling/build`            | 共享 Vite 构建配置与 Vite+ API 统一出口                               |
| `tooling/tsconfig`         | 共享 TypeScript 预设（base / web / node），app 与包统一继承           |
| `tooling/lint`             | 根 Oxlint 配置模块（patterns / rules / typescript-rules / overrides） |
| `tooling/scripts`          | 工具链校验脚本（lint/fmt schema 校验）                                |

Vue 版本接入后新增 `apps/website/admin-vue`，`pnpm-workspace.yaml` 的 `apps/website/*` 会自动纳入。

## 环境要求

| 工具       | 版本        | 说明                                                          |
| ---------- | ----------- | ------------------------------------------------------------- |
| Node.js    | `>=26.14.0` | [`.nvmrc`](./.nvmrc) 与 `engines.node`                        |
| pnpm       | `12.25.1`   | 顶层 `packageManager` + `devEngines.packageManager`（可下载） |
| TypeScript | `7.0.2`     | 根 devDependencies（全局基线），版本由 catalog 锁定           |
| Vite+ `vp` | `1.8.0`     | 根 catalog 精确锁定；全局安装可选                             |

全局安装 `vp`（可选）：

- macOS / Linux：`curl -fsSL https://vite.plus | bash`
- Windows（PowerShell）：`irm https://vite.plus/ps1 | iex`

没有全局 `vp` 时，下文所有命令用 `pnpm exec vp` 代替 `vp`。

## 快速开始

```bash
pnpm install
pnpm exec vp run dev:all
```

也可以只启动 React：

```bash
pnpm exec vp run dev:react
```

| App         | dev 端口 | preview 端口 | base      |
| ----------- | -------- | ------------ | --------- |
| admin-react | 8888     | 6280         | `/react/` |

端口与 base 可通过根 `.env` 中的 `VITE_REACT_*` 覆盖。Vue 版本规划的端口为 8889 / 6281、base 为 `/vue/`，相关 `VITE_VUE_*` 变量已在 `.env` 预留。

## 常用命令

| 命令                                                           | 说明                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| `pnpm exec vp run dev:all`                                     | 并行启动所有 app（当前仅 React）                       |
| `pnpm exec vp run dev:react`                                   | 启动 React app                                         |
| `pnpm exec vp check`                                           | fmt + lint + typecheck                                 |
| `pnpm exec vp run -r build`                                    | 构建全部 app                                           |
| `pnpm exec vp run --filter "./apps/website/admin-react" build` | 只构建 React                                           |
| `pnpm exec vp run lint:config`                                 | 校验 Oxlint/Oxfmt 配置与当前工具链 schema              |
| `pnpm exec vp test --run tooling/build`                        | 运行共享构建配置的纯函数测试                           |
| `pnpm exec vp run ready`                                       | `check + build` 集成门禁（当前尚未全绿，见“已知状态”） |

> `vp dev` / `vp test` 是 Vite+ 内置工具；`vp run dev` / `vp run test` 只运行 package scripts。当前 app/package 没有 test script，测试统一从根级 `vp test` 入口执行。

## 配置与约定

- Vite+、Vite、Vitest、Oxlint、Oxfmt 的版本统一由根 [pnpm-workspace.yaml](./pnpm-workspace.yaml) 的 catalog 管理；新增依赖优先使用 `deps:add:*` 脚本。
- 根 [vite.config.ts](./vite.config.ts) 只放 `fmt`，并引用 [tooling/lint](./tooling/lint/) 的模块化 lint 配置；`server` / `build` / `preview` 由 [tooling/build](./tooling/build/index.ts) 的 `createSharedConfig()` 提供给各 app。
- app 的 `vite.config.ts` 只从 `@admin-next/build-config` 导入 `defineConfig` / `lazyPlugins` / `createSharedConfig`，不直接 import `vite-plus`。
- TypeScript 配置统一继承 [tooling/tsconfig](./tooling/tsconfig)（`@admin-next/tsconfig`）的 `base` / `web` / `node` 预设；app 只保留 jsx、paths、include 等差异项。
- 根 `.env*` 为全仓库共享；所有 `VITE_*` 变量都会进入客户端产物，禁止存放密钥。本地覆盖使用 `.env.local`（已被忽略）。
- 项目使用 Oxlint + Oxfmt，不引入 ESLint；Vue template 的 lint/a11y 覆盖目前有限。

## 依赖归属

- 根 `devDependencies`：只放服务根配置/根脚本的工具，例如 `vite-plus`、`typescript`、`@types/node`、`@admin-next/tsconfig`。
- **TypeScript 是全局基线，只在根声明**；app/package 的脚本中直接使用 `tsc`，由 pnpm 把根 `.bin` 加入 PATH 解析。
- app / package 的 `devDependencies`：该包自己的框架插件、`@types/*` 等专属工具/类型。
- 运行时依赖：只声明在真正 import 它的包中，pnpm 的隔离链接会阻止幽灵依赖。
- 同一版本由 catalog 统一；pnpm 只在根 `node_modules/.pnpm` 保留一份实体，各包的 `node_modules` 只是符号链接。
- **例外**：若某个包必须固定不同的 TS 主版本（例如未来 Vue 需要 TS6），才在该包单独声明 `typescript`，作为显式版本例外；普通使用不要重复声明。

## 已知状态

- React：构建通过。
- Vue：暂未接入（`admin-vue` 已移除），待 Vue 3.6 + 原生 TS 7；接入规划见下。
- 样例页面尚未完全通过 `vp fmt` / `vp lint`，暂未清理。
- 单元测试体系暂缓；当前仅保留 `tooling/build` 的纯函数测试。
- CI、git hooks、共享包与 app 业务架构仍在后续计划中。

## Vue 版本接入规划

当前只保留 React 应用。为保证后续接入 Vue 时不需要改动基建，以下能力已预留：

- `catalogs.vue`：已保留空具名 catalog，接入时填入 `@vitejs/plugin-vue`、`@vue/tsconfig`、`vue`、`vue-tsc` 等版本。
- `@admin-next/tsconfig` 的 `web` / `node` 预设与框架无关，可被 Vue app 直接继承。
- `@admin-next/build-config` 的 `createSharedConfig` 支持 `name: 'vue'`，`codeSplitting` 已包含 `vue` 分组。
- 根 lint 已包含 `.vue` override 与 Vue 插件规则。
- `pnpm-workspace.yaml` 的 `apps/website/*` 会自动纳入未来的 `admin-vue`。

接入步骤：

1. 新建 `apps/website/admin-vue`，使用与 `admin-react` 相同的 package 结构。
2. `vite.config.ts` 使用 `createSharedConfig(mode, { name: 'vue', devPort: 8889, previewPort: 6281, base: '/vue/' })`。
3. `tsconfig.app.json` 使用 `"extends": ["@vue/tsconfig/tsconfig.dom.json", "@admin-next/tsconfig/web.json"]`；`tsconfig.node.json` 继承 `@admin-next/tsconfig/node.json`。
4. 先把依赖版本写入 `catalogs.vue`，再通过 `catalog:vue` 引用；恢复 `dev:vue` / `deps:add:vue` 脚本。
5. 若 `vue-tsc` 仍不支持 TS7，在 `catalogs.vue` 固定 TS6，并让 admin-vue 的 `typescript` 使用 `catalog:vue`。

目标：接入 Vue 时只新增 app 与脚本，不修改根治理层、构建工厂和 tsconfig 预设。

## 浏览器支持

构建目标为 `esnext`，仅面向现代 evergreen 浏览器（Chrome / Edge / Firefox / Safari 近期版本），不包含 IE 兼容与旧浏览器 polyfill。如需兼容旧浏览器，请降低 `build.target`，并引入 browserslist、`@vitejs/plugin-legacy` / autoprefixer。

## License

[MIT](./LICENSE)
