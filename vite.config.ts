import { defineConfig } from 'vite';

// base: './' 使构建产物可用相对路径加载,
// 这样无论部署在 GitHub Pages 的仓库子路径还是自定义域名根路径都能正确工作。
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
  },
});
