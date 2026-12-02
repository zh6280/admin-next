// ============================================================================
// 共享构建/服务/预览配置（工作区级）
//
// 背景：Vite+ 的 `vp dev/build/preview/pack` 永远作用于「某个具体 app」，
//       加载的是该 app 自己的 vite.config.ts —— 根 vite.config.ts 的
//       server/build/preview 块不在这条解析链上，写在根里不会生效。
//       （见 node_modules/vite-plus/docs/guide/monorepo.md → App Commands）
//
// 因此这些 Vite 层配置必须落到各 app。为避免在 vue / react
// 之间重复维护，这里抽成一份工厂函数，由各 app 的 vite.config.ts import 复用。
//       （见 monorepo.md → Composing Configuration Files）
//
// 注意导入来源：
//   - loadEnv / UserConfig 从 'vite-plus' 导入：vite-plus 的入口做了 `export * from 'vite'`，
//     已把 Vite 的 loadEnv / UserConfig 一并再导出，直接从 'vite-plus' 取即可获得类型，
//     无需再单独依赖 'vite'。
//   - defineConfig / lazyPlugins 也由本包统一 re-export，各 app 只从
//     @admin-next/build-config 导入，不直接依赖 'vite-plus'。
// ============================================================================
import { fileURLToPath } from 'node:url';

import { defineConfig, lazyPlugins, loadEnv, type UserConfig } from 'vite-plus';

// 统一出口：各 app 只依赖 @admin-next/build-config，不再直接 import 'vite-plus'。
// 这样既避免了 app 通过根 node_modules 间接解析 vite-plus 的幽灵依赖，
// 也让 Vite+ 相关 API 的升级影响面收敛到本包。

// 仓库根目录：本文件位于 <root>/tooling/build/，上溯两级即根。
// 不能用 process.cwd()，因为 `vp -C apps/website/admin-react build` 会把
// cwd 切到 app 目录，导致读不到放在仓库根的 .env* 文件。
const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

// 只对原始值做字符串化：避免对象被 String() 成 '[object Object]'，
// 也避免类型感知 lint 的 no-base-to-string 告警。
function normalizeString(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value).trim();
  }
  return undefined;
}

// 将环境变量安全转为数字：缺失、空串或非法值（NaN/Infinity）时回退到默认值，
// 避免 Number(undefined) → NaN、Number('') → 0 被静默传入端口 / 阈值等配置项。
function toNumber(value: unknown, fallback: number): number {
  const normalizedValue = normalizeString(value);
  if (normalizedValue === undefined || normalizedValue === '') return fallback;

  const parsed = Number(normalizedValue);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toBoolean(value: unknown, truthyValues = ['true']): boolean {
  const normalizedValue = normalizeString(value);
  if (normalizedValue === undefined) return false;

  return truthyValues.includes(normalizedValue.toLowerCase());
}

// server.host 支持 boolean | string：
//   'true' → true（监听所有地址）、'false'/空 → false（仅 localhost）、
//   其余按字符串处理（如显式指定 '0.0.0.0' 或某个网卡 IP）。
function toHost(value: string | undefined): boolean | string {
  // 变量缺失（loadEnv 对未设置的键返回 undefined）时回退到 false（仅 localhost），
  // 避免 String(undefined) → 'undefined' 被当成字面量主机名。
  if (value === undefined) return false;
  const normalizedValue = value.trim();
  if (normalizedValue === '' || normalizedValue.toLowerCase() === 'false') return false;
  if (normalizedValue.toLowerCase() === 'true') return true;
  return normalizedValue;
}

// 规范化部署基础路径 base（对应 Vite 的 base 选项）。
//   - 缺失 / 空串 → 回退到各 app 的 base 默认值，避免 undefined 被当成路径。
//   - 完整 URL（含 '://'，如 CDN 地址）或以 './' 开头的相对路径 → 原样返回。
//   - 其余按「站点子路径」处理，补齐首尾斜杠（Vite 要求 base 以 '/' 开头和结尾，
//     否则会打印警告并自行修正）。
function toBase(value: string | undefined, fallback: string): string {
  const normalizedValue = (value ?? '').trim();
  if (normalizedValue === '') return fallback;
  if (normalizedValue.includes('://') || normalizedValue.startsWith('./')) return normalizedValue;
  const withLeading = normalizedValue.startsWith('/') ? normalizedValue : `/${normalizedValue}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

// 规范化 build.sourcemap（Vite 接受 boolean | 'inline' | 'hidden'）。
//   - 显式设了 VITE_BUILD_SOURCEMAP：'hidden' | 'inline' | 'true' | 'false' 生效（其余非法值回退到 mode 默认）。
//   - 未设时按 mode 分档：
//       'production'  → false     （不生成 .map，产物绝对轻量，也不外泄源码）
//       'staging'     → 'inline'  （map 以 data URI 内联进 JS，无独立 .map 文件，方便预发单文件排查）
//       'development' → true      （生成完整外链 .map，便于调试）
//       其余自定义 mode           → true（按开发档处理）
//   - 若线上仍需还原堆栈（如接 Sentry），把 VITE_BUILD_SOURCEMAP 显式设为 'hidden' 覆盖此默认即可。
function toSourcemap(value: string | undefined, mode: string): boolean | 'inline' | 'hidden' {
  const normalizedValue = (value ?? '').toLowerCase().trim();
  if (normalizedValue === 'hidden' || normalizedValue === 'inline') return normalizedValue;
  if (normalizedValue === 'true') return true;
  if (normalizedValue === 'false') return false;
  // 按 mode 分档：production 不出 map；staging 内联；development / 其余出完整外链 map
  if (mode === 'production') return false;
  if (mode === 'staging') return 'inline';
  return true;
}

const imgResourcesTypeList = ['.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico'];

// 除了拒绝 '.' / '..'，还要保护 app 内的源码与依赖目录：
// 即使写成相对路径，build.cleanDir 也不应指向它们。
const protectedRootDirs = new Set(['src', 'public', 'node_modules', '.git', '.vscode']);

// 规范化构建输出子目录（用于 build.outDir / build.assetsDir）。
//   - 缺失 / 空串 → 回退到默认值；
//   - 统一分隔符并去掉首尾及多余的 './' 段；
//   - 只接受 app 内的相对子目录：拒绝绝对路径、'.'、'..' 与源码目录，
//     避免 cleanDir 在构建前清空源码或仓库。
function toRelativeSubdir(value: string | undefined, fallback: string, envName: string): string {
  const normalized = (value ?? '').trim().replaceAll('\\', '/');
  if (normalized === '') return fallback;

  const segments = normalized.split('/').filter((segment) => segment !== '' && segment !== '.');
  const firstSegment = segments.at(0) ?? '';
  const isAbsolute = normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized);

  if (
    isAbsolute ||
    segments.length === 0 ||
    segments.includes('..') ||
    // Windows 文件系统不区分大小写，'SRC' 同样会清空 src；统一按小写判断。
    protectedRootDirs.has(firstSegment.toLowerCase())
  ) {
    throw new Error(
      `${envName} must be a relative subdirectory inside the app, got ${JSON.stringify(value)}.`,
    );
  }

  return segments.join('/');
}

// 构建期需要从产物中剔除的 console 方法名。
//   - console.warn / console.error 是线上告警与错误上报入口，必须保留；
//   - 其余 console.* 视为调试输出，用数组 includes 的排除匹配实现，将来新增的调试方法会自动纳入；
//   - Console 是构造器而不是日志方法，不属于「保留的日志级别」，单独排除，避免被当成纯函数调用；
//   - Rolldown 的 treeshake.manualPureFunctions 只接受字符串数组，必须在配置求值时算好，
//     不能传入函数（传函数会报 TS2322）。
const consoleDebugFunctions = Object.keys(console)
  .filter((key) => key !== 'Console' && !['warn', 'error'].includes(key))
  .map((key) => `console.${key}`);

// 单个 app 的标识与端口默认值。
// 因为整个仓库共用根目录一份 .env（envDir = repoRoot），若各 app 都读同一个
// VITE_DEV_PORT，`vp run -r --parallel dev` 时会端口冲突。所以端口按 app 区分：
//   - 环境变量按 app 命名空间化：name='react' → VITE_REACT_DEV_PORT / VITE_REACT_PREVIEW_PORT
//   - 未设置对应环境变量时，回退到各 app 自己的 devPort / previewPort 默认值
interface SharedConfigOptions {
  // app 标识，用于命名空间化环境变量（会被转为大写拼进变量名）
  name: string;
  // 该 app 未被环境变量覆盖时使用的开发端口
  devPort: number;
  // 该 app 未被环境变量覆盖时使用的预览端口
  previewPort: number;
  // 该 app 未被环境变量覆盖时使用的部署基础路径 base（如 '/react/'）
  base: string;
}

// 生成共享的 server / build / preview / envDir 配置。
// 各 app 在自己的 defineConfig 里展开本函数的返回值，再补充 plugins、resolve 等 app 私有配置。
//
// 用法：
//   export default defineConfig(({ mode }) => ({
//     ...createSharedConfig(mode, { name: 'vue', devPort: 5174, previewPort: 4174 }),
//     plugins: lazyPlugins(() => [vue()]),
//   }));
function createSharedConfig(mode: string, options: SharedConfigOptions) {
  // envDir 指向仓库根，使 loadEnv 与 Vite 对 import.meta.env.VITE_* 的自动加载
  // 都读取根目录的 .env* —— 全仓库共用一份环境变量。
  const env = loadEnv(mode, repoRoot);

  // app 命名空间前缀，如 'react' → 'VITE_REACT_'
  const envPrefix = `VITE_${options.name.toUpperCase()}_`;

  // 输出目录先做安全校验：只允许 app 内的相对子目录，非法值直接抛错，
  // 避免 cleanDir 在构建前清空源码或仓库。
  const outDir = toRelativeSubdir(env.VITE_OUT_DIR, 'dist', 'VITE_OUT_DIR');
  // 未归类静态资源的目录；CSS / 图片在 assetFileNames 中单独分类。
  const assetsDir = toRelativeSubdir(env.VITE_ASSETS_DIR, 'assets', 'VITE_ASSETS_DIR');

  return {
    // 让 Vite 的自动 env 加载也定位到仓库根（否则默认读 app 目录，读不到根 .env*）
    envDir: repoRoot,

    // 部署基础路径 base 按 app 区分：优先读 VITE_<APP>_BASE，缺失时回退到该 app 的 base 默认值
    base: toBase(env[`${envPrefix}BASE`], options.base),

    // 开发服务器配置选项
    server: {
      host: toHost(env.VITE_DEV_HOST),
      // 端口按 app 区分：优先读 VITE_<APP>_DEV_PORT，缺失时回退到该 app 的 devPort 默认值
      port: toNumber(env[`${envPrefix}DEV_PORT`], options.devPort),
      strictPort: toBoolean(env.VITE_DEV_STRICT_PORT),
      open: toBoolean(env.VITE_DEV_OPEN),
    },

    // 打包构建配置
    build: {
      // 浏览器支持策略：仅面向现代 evergreen 浏览器（最新 / 近期 Chrome、Edge、Firefox、Safari），不支持 IE。
      // target='esnext'：JS 与 CSS 均按最新基线输出，不做语法降级、不注入 polyfill、不加 autoprefixer 前缀；
      // 全仓也刻意不配 browserslist / @vitejs/plugin-legacy。如需兼容旧浏览器：降低 target 并引入
      // browserslist + @vitejs/plugin-legacy / autoprefixer（另见 README 的“浏览器支持”）。
      target: 'esnext',
      // 指定输出路径；只接受 app 内的相对子目录（见 toRelativeSubdir），
      // 非法值直接抛错，避免下方 output.cleanDir 清空源码。
      outDir,
      // 未归类静态资源的存放目录（相对于 build.outDir）；
      // CSS / 图片由下方 assetFileNames 固定输出到 css/、imgs/。
      assetsDir,
      // 小于此阈值的导入或引用资源将内联为 base64 编码，以避免额外的 http 请求。
      // 环境变量缺失时回退到 Vite 默认值 4096
      assetsInlineLimit: toNumber(env.VITE_ASSETS_IN_LINE_LIMIT, 4096),
      // 源码映射策略（默认按 mode：production→不生成 / staging→内联 inline / development→全量 true；可用 VITE_BUILD_SOURCEMAP 覆盖）
      sourcemap: toSourcemap(env.VITE_BUILD_SOURCEMAP, mode),
      //自定义详细打包构建规则配置
      rolldownOptions: {
        output: {
          // 每次输出前，是否先清除输出目录
          cleanDir: true,

          // 配置构建压缩规则
          minify: {
            compress: {
              // 移除所有调试语句
              dropDebugger: true,
              // 只移除调试输出，保留 console.warn / console.error：
              // 产物里的告警与错误是线上排障、错误上报的入口，不应被静态删除。
              // Rolldown 的 dropConsole 是「删除全部 console.*」的粗粒度开关，这里改用
              // treeshake.manualPureFunctions 精确控制要删除的函数名列表。
              treeshake: {
                manualPureFunctions: consoleDebugFunctions,
              },
            },
            codegen: {
              // 打包压缩时是否去除空白和注释。默认开启
              removeWhitespace: true,
            },
          },

          // 配置入口文件
          entryFileNames: () => 'js/entry-[name]-[hash].js',
          // 配置代码打包拆分格式
          chunkFileNames: () => 'js/[name]-[hash].js',
          // 对静态资源自定义分类输出目录
          assetFileNames: (assinfo) => {
            for (const item of assinfo.names) {
              if (item?.endsWith('.css')) {
                // 将所有css文件归类
                return 'css/[name]-[hash][extname]';
              } else if (imgResourcesTypeList.some((imgItem) => item?.endsWith(imgItem))) {
                // 所有图片资源归类
                return 'imgs/[name]-[hash][extname]';
              }
            }
            // 剩余无法识别的资源，统一归入 assetsDir（可由 VITE_ASSETS_DIR 覆盖）。
            return `${assetsDir}/[name]-[hash][extname]`;
          },

          // 将第三方依赖包单独构建出来，并按「框架运行时 / 其余依赖」拆成多个块：
          //   - 框架运行时（React / Vue 内核及其运行时依赖）变化频率低，单独成块，
          //     升级业务依赖时不会连带让框架块的缓存失效；
          //   - 其余第三方依赖统一进 vendor。
          // 两个框架的组同时声明是安全的：不匹配的组不会产出 chunk。
          // 正则使用 [\\/] 兼容 Windows 路径分隔符（Rolldown 官方建议）。
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 20,
              },
              {
                name: 'vue',
                test: /node_modules[\\/](vue|@vue)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor',
                test: /node_modules[\\/]/,
                priority: 10,
              },
            ],
          },
        },
      },
    },

    // 构建产物预览配置（与 server 对齐：host / strictPort / open 复用 server 的同一组
    // VITE_DEV_* 开关，仅端口改用各 app 独立的 PREVIEW_PORT）
    preview: {
      host: toHost(env.VITE_DEV_HOST),
      // 端口按 app 区分：优先读 VITE_<APP>_PREVIEW_PORT，缺失时回退到该 app 的 previewPort 默认值
      port: toNumber(env[`${envPrefix}PREVIEW_PORT`], options.previewPort),
      strictPort: toBoolean(env.VITE_DEV_STRICT_PORT),
      open: toBoolean(env.VITE_DEV_OPEN),
    },
  } satisfies UserConfig;
}

// app 侧统一从这里获取 Vite+ 配置能力；纯函数导出用于单元测试与复用。
export {
  createSharedConfig,
  defineConfig,
  lazyPlugins,
  toBase,
  toBoolean,
  toHost,
  toNumber,
  toRelativeSubdir,
  toSourcemap,
};
export type { SharedConfigOptions };
