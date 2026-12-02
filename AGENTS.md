# admin-next 项目约定

本仓库是 Vite+ 驱动的后台管理模板 monorepo，当前提供 React 19 版本（Vue 3 版本待 Vue 3.6 + 原生 TS 7 支持后接入），已使用 Vite+ 1.8.0。**不要自动对本仓库运行 `vp migrate` 或 `vp create`**；下方通用 Vite+ 迁移指令仅作参考。

## 运行时基线

本项目运行时环境最大限度地支持 ESNext：所有与运行时或 CLI 环境相关的配置（Node 版本、tsconfig 的 `target`/`lib`、构建 target、脚本语法等）都优先选择 ESNext，除非目标环境明确不支持。

## 结构与职责

- `apps/website/admin-react`：React 19 管理端。
- Vue 版本暂未接入：等 Vue 3.6 + 原生 TS 7；`catalogs.vue`、tsconfig 预设、lint override、build-config 分组均已预留，接入时不要另起一套基建。
- `packages/*`：共享包，当前为空占位，逐步完善。
- `tooling/build`：共享 Vite 配置工厂，以及 `defineConfig` / `lazyPlugins` 的统一出口。
- `tooling/tsconfig`：共享 TypeScript 预设（`@admin-next/tsconfig` 的 `base` / `web` / `node`），app 与包统一继承。
- `tooling/lint`：根 Oxlint 配置模块（patterns / rules / typescript-rules / overrides），由根 `vite.config.ts` 引用。
- 根 `vite.config.ts`：只放 fmt（lint 在 `tooling/lint`）；不要在这里写 server/build/preview。

## 命令

没有全局 `vp` 时使用 `pnpm exec vp`：

- 安装：`pnpm install`
- 开发：`pnpm exec vp run dev:all` / `dev:react`
- 检查：`pnpm exec vp check`
- 构建：`pnpm exec vp run -r build`
- 配置校验：`pnpm exec vp run lint:config`
- 构建配置测试：`pnpm exec vp test --run tooling/build`

`vp dev` / `vp test` 是内置工具；`vp run dev` / `vp run test` 只跑 package scripts。当前 app/package 没有 test script，不要恢复 `ready` 里的 `vp run -r test`。

## 约束

- 新增依赖使用 catalog 脚本（`deps:add:*`），不要手改版本；Vite+ 相关版本只改根 catalog。
- app 的 `vite.config.ts` 只从 `@admin-next/build-config` 导入 Vite+ API，不要直接 import `vite-plus`。
- tsconfig 统一继承 `@admin-next/tsconfig` 的 `base` / `web` / `node` 预设，不要在 app 里重复抄公共 `compilerOptions`。
- 后续新增 Vue app 必须复用 `@admin-next/tsconfig` 与 `@admin-next/build-config`；`catalogs.vue`、lint 的 `.vue` override、codeSplitting 的 vue 分组已预留，禁止为 Vue 另起一套配置体系。
- 根 `.env*` 共享；`VITE_*` 会进入客户端产物，禁止密钥；本地覆盖用 `.env.local`。
- 依赖归属：根 devDeps 只放根配置/根脚本使用的工具；app/package 只声明自身框架插件、`@types/*` 或源码直接使用的依赖。TypeScript 是全局基线，只声明在根，包脚本中的 `tsc` 由根 `.bin` 解析；只有需要不同 TS 主版本时（如未来 Vue 固定 TS6）才在包内单独声明。
- 使用 Oxlint + Oxfmt，不引入 ESLint；Vue template lint/a11y 覆盖有限。
- 不要为了让门禁变绿而关闭规则、删测试或降低断言。

## 当前问题状态（AN-xx）

| 编号                  | 状态       | 说明                                                      |
| --------------------- | ---------- | --------------------------------------------------------- |
| AN-01 / AN-05         | 按指示暂缓 | `ready` 已移除 test 阶段；完整测试体系后续再接            |
| AN-02 / AN-03 / AN-15 | 暂缓       | Vue app 暂未接入；等 Vue 3.6 + 原生 TS 7 后再恢复类型检查 |
| AN-04 / AN-12         | 忽略       | 样板代码问题，暂不处理                                    |
| AN-06 / AN-07         | 后续       | CI / git hooks，单独处理                                  |
| AN-08 / AN-09         | 进行中     | 共享包与 app 架构逐步完善                                 |
| AN-10                 | 已完成     | app 不再直接 import `vite-plus`                           |
| AN-11                 | 已完成     | `tooling/build` 空值修复 + 纯函数测试                     |
| AN-13                 | 按设计保留 | 环境/安全默认值保持现状                                   |
| AN-14                 | 已完成     | README / AGENTS / LICENSE                                 |
| AN-16                 | 已完成     | 根 tsconfig 已补 skipLibCheck；独立 tsc 检查通过          |

---

## Vite+ 通用指令（参考）

I want to use Vite+ in my project. Vite+ is the unified toolchain for the web behind the `vp` CLI — one tool combining Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task, plus runtime and package-manager management.

First, read https://viteplus.dev/llms-full.txt and https://viteplus.dev/guide to learn Vite+'s commands and configuration. Inspect the worktree and preserve unrelated changes. Determine whether I want a new project or want to migrate or upgrade an existing project. Follow only the matching flow below.

For a new project:

Read https://viteplus.dev/guide/create and choose the template, target directory, package manager, and intended Vite+ release or preview for my project. Use the target CLI's `help create` output to select supported options. Scaffold with `vp create`; do not overwrite existing project files.

A global installation is optional. To install the global `vp` CLI when it is not already available:

- macOS / Linux: curl -fsSL https://vite.plus | bash
- Windows (PowerShell): irm https://vite.plus/ps1 | iex

Open a new terminal after installation. Follow https://viteplus.dev/guide/upgrade to select the target release or preview and check `vp toolchain --global` before scaffolding.

Without a global installation, use a supported Node.js runtime from the compatibility guide. For the 1.5.1 release, run `pnpm dlx --package=vite-plus@1.5.1 vp create` or `npx --package=vite-plus@1.5.1 vp create`. Replace 1.5.1 with the intended release version. For a preview, use the version from its PR and pass `--registry=https://registry-bridge.viteplus.dev` to pnpm or npx before the vp command.

Run `vp install`, `vp check`, and `vp test`, then `vp build` for applications or `vp pack` for libraries. Without a global CLI, install with the project's package manager and run the local CLI through it, such as `pnpm exec vp check` or `npm exec -- vp check`. Explain how to use `vp dev` for the dev server and `vp run <task>` for project scripts or tasks. Report the setup changes, validation results, and any remaining work. Do not commit or push unless I ask.

For an existing project, including one that already uses Vite+, follow these migration or upgrade instructions:

Migrate this project to Vite+ while preserving its application, test, and library build behavior.

Read these guides before making changes:

- https://viteplus.dev/guide/migrate
- https://viteplus.dev/guide/migrate-rules
- https://viteplus.dev/guide/vitest-v5
- https://vitest.dev/guide/migration/
- https://github.com/rolldown/tsdown/releases/tag/v0.23.0

Inspect the worktree and preserve unrelated changes. Identify the workspace root, package manager, scripts, configuration files, and tools in use. If the project already uses Vite+, follow the upgrade flow in the migration guide and keep the existing setup; do not use --full unless I request it.

For a project that does not use Vite+ yet, check the prerequisites for the tools it uses: Vite 7+ and Vitest 4+. Complete any required upstream upgrades and validate them before starting the Vite+ migration. Then keep those manifests, lockfile, and installed packages available so the migrator can identify the original Vitest version. Do not install vite-plus or upgrade Vitest to the target's bundled version before running migration.

Use the CLI from the target Vite+ 1.0 release or its preview build. Use a supported Node.js runtime from the compatibility guide. A global installation is optional:

- With a global vp installation, follow https://viteplus.dev/guide/upgrade to select the target release and check `vp toolchain --global`. Run `vp help` and `vp help migrate`, then `vp migrate --no-interactive` from the workspace root.
- Without a global installation, run the target CLI through the package manager from the workspace root. For the 1.5.1 release, use `pnpm dlx --package=vite-plus@1.5.1 vp migrate --no-interactive` or `npx --package=vite-plus@1.5.1 vp migrate --no-interactive`. First run the same command with `help migrate` instead of `migrate --no-interactive` to read its help. These commands fetch the target CLI without replacing the old project dependencies first.

Replace 1.5.1 with the intended release version. For a preview, use the version from its PR and pass `--registry=https://registry-bridge.viteplus.dev` to pnpm or npx before the vp command.

Do not run migration with an old project's node_modules/.bin/vp. Migrate monorepos from the workspace root so shared manifests, catalogs, overrides, and lockfiles remain consistent.

Resolve BLOCK findings and rerun migration. Review every REVIEW finding and manual-migration warning using the linked guidance, even if migration exits with success. Keep the generated Vitest v4 and tsdown <0.23 compatibility settings and comments for the first validation run.

Review the resulting changes against the migration rules:

- Confirm Vite and test imports use the supported vite-plus and vite-plus/test* entries. Keep type augmentations on their upstream module identities and the community WebDriverIO provider on @vitest/browser-webdriverio.
- Preserve dependencies, aliases, catalogs, and overrides configured by the migrator. On pnpm, keep the configured vite and vitest entries. Retain upstream packages when the migration rules require them.
- Move remaining tool-specific configuration into the appropriate blocks in vite.config.ts. Review manual follow-up for lint, formatting, packaging, and hooks without discarding project-specific behavior.
- Distinguish built-ins from tasks: `vp dev` and `vp test` run built-in tools; `vp run dev` and `vp run test` run the corresponding project scripts or tasks. The packageManager field selects the package manager used by `vp install`, `vp add`, and `vp remove`.

Run `vp install`, `vp check`, and `vp test`, plus configured browser, coverage, and benchmark suites. Run `vp build` for applications and `vp pack` for libraries, including both where the workspace contains both. Check library consumers against emitted imports and declarations. Without a global CLI, install with the project's package manager and invoke the updated local CLI through it, such as `pnpm exec vp check` or `npm exec -- vp check`. Fix failures without weakening assertions or dropping test coverage.

After establishing a passing baseline, try to remove the generated "Vitest v4 compatibility" settings with no code changes or small, localized fixes:

1. Use the migration diff and generated comments to identify additions in root, workspace, and inline project configs. Read each linked explanation and check the effective setting after removal, including inherited values. Preserve pre-existing user settings and settings whose origin is unclear.
2. Remove one added setting at a time and first run the affected projects and suites without code changes. If needed, make small, localized application, test, or setup fixes that preserve test intent, such as correcting a locator or adjusting mock setup in a few tests. Do not weaken assertions, accept snapshot changes without review, or reduce the test set. For fakeTimers.toNotFake, remove only the added Temporal entry and preserve other exclusions. Do not weaken coverage enforcement: retain glob-threshold perFile: true unless I approve aggregate checking, even if coverage passes.
3. Keep a removal only when the affected tests pass and still execute the same tests without new skips. Remove that setting's generated comment too. If removal requires widespread test edits or shared setup refactoring, keep compatibility for now and report the follow-up work. Restore the setting and its comment if validation still fails, cannot run, or leaves uncertainty about behavior. Undo only cleanup-specific trial edits; preserve completed migration fixes and unrelated work.
4. Run the full validation commands again with the accepted removals together. Report each candidate's config path, removed or retained status, code changes, commands and results, and the reason for retaining it. Distinguish a deferred rewrite from a setting you could not validate.

For projects that use vp pack, also review the generated "tsdown <0.23 compatibility" settings after a passing library build. Use the migration diff and linked comments to distinguish inserted settings from pre-existing user choices. Removing deps.resolveDepSubpath: true preserves external subpath imports as written; check that consumers can still resolve the emitted imports. Removing attw.profile: 'strict' adopts the esm-only profile, which skips node10 and CommonJS resolution checks. Keep strict if those checks are part of the package's intended support. Do not drop intended declaration checks merely to make a build pass. Remove one setting and its generated comment at a time, then run vp pack and the package's consumer checks. Restore the setting and comment if validation fails or the required consumer behavior is unclear. Report which settings remain and why.

Report the migration changes, validation results, retained compatibility settings, and unresolved findings. Do not commit or push unless I ask.
