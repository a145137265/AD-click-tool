# Ad Click Tool - 广告可见性检测脚本

基于 Playwright 的广告可见性检测工具，模拟真实用户行为进行广告点击检测。

## 功能特性

### 1. 可见性检测
- 广告素材50%以上像素在可视区域内停留至少1秒才触发点击
- 后台/隐藏标签页点击无效

### 2. 焦点检测
- 浏览器窗口必须处于激活状态
- 最小化/后台自动暂停

### 3. 模拟人类行为
- 随机延迟：3-15秒不规则间隔
- 鼠标轨迹：贝塞尔曲线，模拟人类滑动
- 交互多样性：滚动页面、移动鼠标、随机按键

### 4. 环境伪装
- User-Agent 轮换（内置8个主流UA）
- 代理IP接入（预留API接口，支持代理池）

## 安装

```bash
cd ad-click-tool
npm install
```

## 配置

编辑 `config.json` 文件：

```json
{
  "headless": false,
  "minVisibility": 50,
  "minDuration": 1000,
  "delayBetweenTests": 5,
  "useProxy": false,
  "useProxyAPI": false,
  "proxyAPI": "",
  "proxy": {
    "host": "127.0.0.1",
    "port": 8080,
    "protocol": "http",
    "username": "",
    "password": ""
  },
  "ads": [
    {
      "name": "广告名称",
      "url": "https://example.com",
      "selector": "#ad-banner"
    }
  ]
}
```

### 配置说明

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `headless` | 是否无头模式运行 | false |
| `minVisibility` | 最小可见性百分比 | 50 |
| `minDuration` | 最小停留时间(毫秒) | 1000 |
| `delayBetweenTests` | 测试间隔(秒) | 5 |
| `useProxy` | 使用静态代理 | false |
| `useProxyAPI` | 从API获取代理 | false |
| `proxyAPI` | 代理API地址 | "" |
| `ads` | 广告配置数组 | [] |

### 代理配置

#### 方式1: 静态代理
```json
"useProxy": true,
"proxy": {
  "host": "123.45.67.89",
  "port": 8080,
  "username": "user",
  "password": "pass"
}
```

#### 方式2: 代理池API
```json
"useProxyAPI": true,
"proxyAPI": "http://your-proxy-pool-api.com/get-proxy"
```
API应返回格式：
```json
{
  "proxy": {
    "host": "123.45.67.89",
    "port": 8080,
    "protocol": "http"
  }
}
```

## 使用

### 运行批量测试
```bash
npm start
```

### 编程方式使用
```javascript
const { clickAd } = require('./index.js');

const result = await clickAd('https://example.com', '#ad-selector');
console.log(result);
```

## 输出

运行结束后会生成 JSON 格式报告文件：

```json
{
  "timestamp": "2024-01-01T00:00:00.000Z",
  "totalTests": 2,
  "passed": 1,
  "failed": 1,
  "details": [
    {
      "url": "https://example.com",
      "adSelector": "#ad-banner",
      "views": 1,
      "clicks": 1,
      "passed": true,
      "duration": 15000,
      "checks": {
        "visibility": {
          "passed": true,
          "percentage": 75.5,
          "duration": 1200
        }
      }
    }
  ]
}
```

## 检查项说明

| 字段 | 说明 |
|------|------|
| `views` | 广告展示数 |
| `clicks` | 广告点击数 |
| `passed` | 是否通过检测 |
| `checks.visibility.passed` | 可见性检测是否通过 |
| `checks.visibility.percentage` | 峰值可见性百分比 |
| `checks.visibility.duration` | 满足条件的持续时间 |

## 依赖

- Node.js 18+
- Playwright

## 支持 / Support

如果这个工具对你有帮助，欢迎技术支持！

### USDT (TRC20)
```
TBESgUiYqhXKaPWFV6wD4GL8Yj2cwdt7dm
```

### 联系我们
- GitHub Issues: 提出问题和建议
- 定制开发: 联系获取付费支持

---

## 许可证

MIT
