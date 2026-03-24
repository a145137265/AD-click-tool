# Ad Click Tool - 桌面版

基于 Electron 的广告点击检测工具桌面应用。

## 功能特性

- 🖱️ 广告URL批量测试
- 🔍 单URL快速测试
- ⚙️ 灵活的配置选项
  - 可视度阈值设置
  - 代理支持 (手动/API)
  - 无头模式切换
- 📊 实时日志显示
- 📈 测试报告查看
- 👤 人类行为模拟
  - 贝塞尔曲线鼠标移动
  - 随机滚动和按键

## 本地开发运行

### 环境要求

- Node.js 18+
- npm 8+

### 安装依赖

```bash
cd desktop
npm install
```

### 运行开发模式

```bash
npm run dev
```

### 生产打包 (Windows)

```bash
npm run build
```

打包后的 exe 文件将生成在 `dist/` 目录下。

### 打包为绿色版 (不安装)

```bash
npm run build:dir
```

## 使用说明

1. **配置广告列表**: 在JSON编辑器中输入广告URL和CSS选择器
2. **设置参数**: 调整可见度阈值、持续时间等
3. **代理设置** (可选): 启用代理并配置API或手动输入
4. **开始测试**: 点击"开始测试"运行批量测试
5. **查看报告**: 测试完成后在报告区查看详细结果

## 配置示例

```json
[
  {
    "name": "广告1",
    "url": "https://example.com/ad",
    "selector": "#banner-ad"
  },
  {
    "name": "广告2",
    "url": "https://example.org/sponsor",
    "selector": ".sponsored-link"
  }
]
```

## 文件结构

```
desktop/
├── main.js          # Electron 主进程
├── preload.js       # 预加载脚本
├── package.json     # 项目配置
├── src/
│   ├── core.js      # 核心逻辑 (来自原 index.js)
│   └── config.json  # 运行时配置
└── renderer/
    ├── index.html   # 主界面
    ├── styles.css   # 样式
    └── renderer.js  # 前端逻辑
```
