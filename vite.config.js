import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './', // GitHub Pages처럼 하위 경로에 올려도 파일을 찾게 한다.
  plugins: [tailwindcss()],
});
