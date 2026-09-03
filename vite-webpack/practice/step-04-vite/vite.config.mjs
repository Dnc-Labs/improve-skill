import { defineConfig } from 'vite';

// So sánh với webpack.config.js của step-03: KHÔNG có entry, output, rules, plugins.
// Vite mặc định đã biết: entry = index.html, output = dist/, CSS/JSON/ảnh xử lý sẵn.
// Chỉ khai báo khi bạn muốn KHÁC mặc định.
export default defineConfig({
  server: {
    port: 5173,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
