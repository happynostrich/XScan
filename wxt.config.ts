import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  // 确保 background 脚本不会被错误地构建为包含 DOM 的代码
  manifestVersion: 3,
  manifest: {
    name: 'XScan',
    version: '1.0.2',
    description: 'X (Twitter) List Data Scanner with AI Summary',
    permissions: [
      'storage',
      'sidePanel',
    ],
    host_permissions: [
      'https://xscan.movingapostle.workers.dev/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
    ],
    side_panel: {
      default_path: 'sidepanel.html',
    },
    // action 配置：确保为空对象，严禁出现 default_popup
    action: {},
    // 图标配置
    icons: {
      '16': 'icon/16.png',
      '32': 'icon/32.png',
      '48': 'icon/48.png',
      '128': 'icon/128.png',
    },
  },
});