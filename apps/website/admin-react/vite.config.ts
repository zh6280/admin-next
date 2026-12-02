import react from '@vitejs/plugin-react';

import { createSharedConfig, defineConfig, lazyPlugins } from '@admin-next/build-config';

export default defineConfig(({ mode }) => ({
  ...createSharedConfig(mode, {
    name: 'react',
    devPort: 8888,
    previewPort: 6280,
    base: '/react/',
  }),
  plugins: lazyPlugins(() => [react()]),
}));
