// Renderer process JavaScript

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const configEditor = document.getElementById('configEditor');
  const loadDefaultBtn = document.getElementById('loadDefaultBtn');
  const minVisibilityInput = document.getElementById('minVisibility');
  const minDurationInput = document.getElementById('minDuration');
  const delayBetweenTestsInput = document.getElementById('delayBetweenTests');
  const useProxyCheckbox = document.getElementById('useProxy');
  const useProxyAPICheckbox = document.getElementById('useProxyAPI');
  const headlessCheckbox = document.getElementById('headless');
  const proxyConfigDiv = document.getElementById('proxyConfig');
  const proxyAPIInput = document.getElementById('proxyAPI');
  const proxyHostInput = document.getElementById('proxyHost');
  const proxyPortInput = document.getElementById('proxyPort');
  const proxyUsernameInput = document.getElementById('proxyUsername');
  const proxyPasswordInput = document.getElementById('proxyPassword');

  const testUrlInput = document.getElementById('testUrl');
  const testSelectorInput = document.getElementById('testSelector');
  const testSingleBtn = document.getElementById('testSingleBtn');

  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  const logContainer = document.getElementById('logContainer');
  const clearLogBtn = document.getElementById('clearLogBtn');

  const reportsList = document.getElementById('reportsList');
  const refreshReportsBtn = document.getElementById('refreshReportsBtn');

  const reportModal = document.getElementById('reportModal');
  const reportContent = document.getElementById('reportContent');
  const closeModalBtn = document.getElementById('closeModalBtn');

  // Default config
  const defaultAds = [
    {
      name: '示例广告',
      url: 'https://example.com',
      selector: '#ad-banner'
    }
  ];

  // Initialize
  init();

  function init() {
    loadDefaultConfig();
    setupEventListeners();
    loadReports();
    setupLogListener();
    checkStatus();
  }

  function loadDefaultConfig() {
    configEditor.value = JSON.stringify(defaultAds, null, 2);
  }

  function setupEventListeners() {
    // Load default config
    loadDefaultBtn.addEventListener('click', loadDefaultConfig);

    // Proxy config toggle
    useProxyCheckbox.addEventListener('change', () => {
      proxyConfigDiv.style.display = useProxyCheckbox.checked ? 'block' : 'none';
    });

    useProxyAPICheckbox.addEventListener('change', () => {
      if (useProxyAPICheckbox.checked) {
        useProxyCheckbox.checked = false;
        proxyConfigDiv.style.display = useProxyCheckbox.checked ? 'block' : 'none';
      }
    });

    // Single test
    testSingleBtn.addEventListener('click', runSingleTest);

    // Start/Stop
    startBtn.addEventListener('click', runTests);
    stopBtn.addEventListener('click', stopTests);

    // Log
    clearLogBtn.addEventListener('click', clearLogs);

    // Reports
    refreshReportsBtn.addEventListener('click', loadReports);

    // Modal
    closeModalBtn.addEventListener('click', closeModal);
    reportModal.addEventListener('click', (e) => {
      if (e.target === reportModal) closeModal();
    });
  }

  function setupLogListener() {
    window.electronAPI.onLog((data) => {
      addLogEntry(data.message, data.type, data.timestamp);
    });
  }

  async function checkStatus() {
    const status = await window.electronAPI.getStatus();
    updateStatusUI(status.isRunning);
  }

  function updateStatusUI(isRunning) {
    if (isRunning) {
      statusDot.classList.add('running');
      statusText.textContent = '运行中';
      startBtn.disabled = true;
      stopBtn.disabled = false;
      configEditor.disabled = true;
    } else {
      statusDot.classList.remove('running');
      statusText.textContent = '空闲';
      startBtn.disabled = false;
      stopBtn.disabled = true;
      configEditor.disabled = false;
    }
  }

  // Build config from form
  function buildConfig() {
    let ads = [];
    try {
      ads = JSON.parse(configEditor.value);
      if (!Array.isArray(ads)) {
        ads = [ads];
      }
    } catch (e) {
      addLogEntry('配置解析失败: ' + e.message, 'error');
      return null;
    }

    return {
      headless: headlessCheckbox.checked,
      minVisibility: parseInt(minVisibilityInput.value) || 50,
      minDuration: parseInt(minDurationInput.value) || 1000,
      delayBetweenTests: parseInt(delayBetweenTestsInput.value) || 5,
      useProxy: useProxyCheckbox.checked,
      useProxyAPI: useProxyAPICheckbox.checked,
      proxyAPI: proxyAPIInput.value,
      proxy: {
        host: proxyHostInput.value,
        port: parseInt(proxyPortInput.value) || 8080,
        username: proxyUsernameInput.value,
        password: proxyPasswordInput.value,
        protocol: 'http'
      },
      ads: ads
    };
  }

  // Run batch tests
  async function runTests() {
    const config = buildConfig();
    if (!config) return;

    updateStatusUI(true);
    clearLogs();
    addLogEntry('开始批量测试...', 'info');

    try {
      const result = await window.electronAPI.startTest(config);
      
      if (result.success) {
        addLogEntry('测试完成!', 'info');
        addLogEntry(`总计: ${result.results.totalTests}, 通过: ${result.results.passed}, 失败: ${result.results.failed}`, 'info');
      } else {
        addLogEntry('测试失败: ' + result.error, 'error');
      }
    } catch (error) {
      addLogEntry('错误: ' + error.message, 'error');
    }

    updateStatusUI(false);
    loadReports();
  }

  // Run single test
  async function runSingleTest() {
    const url = testUrlInput.value.trim();
    const selector = testSelectorInput.value.trim();

    if (!url) {
      addLogEntry('请输入广告URL', 'error');
      return;
    }

    if (!selector) {
      addLogEntry('请输入CSS选择器', 'error');
      return;
    }

    const config = buildConfig();
    updateStatusUI(true);
    clearLogs();
    addLogEntry(`测试单个URL: ${url}`, 'info');

    try {
      const result = await window.electronAPI.testSingle({
        url,
        selector,
        options: {
          minVisibility: parseInt(minVisibilityInput.value) || 50,
          minDuration: parseInt(minDurationInput.value) || 1000
        }
      });

      if (result.success) {
        const r = result.result;
        const status = r.passed ? '通过' : '失败';
        addLogEntry(`测试${status} - 可见次数: ${r.views}, 点击次数: ${r.clicks}, 耗时: ${r.duration}ms`, r.passed ? 'info' : 'error');
      } else {
        addLogEntry('测试失败: ' + result.error, 'error');
      }
    } catch (error) {
      addLogEntry('错误: ' + error.message, 'error');
    }

    updateStatusUI(false);
  }

  // Stop tests
  async function stopTests() {
    addLogEntry('正在停止测试...', 'warning');
    
    try {
      await window.electronAPI.stopTest();
    } catch (error) {
      addLogEntry('停止失败: ' + error.message, 'error');
    }

    updateStatusUI(false);
  }

  // Log functions
  function addLogEntry(message, type = 'info', timestamp = null) {
    const time = timestamp ? new Date(timestamp).toLocaleTimeString() : new Date().toLocaleTimeString();
    
    // Remove empty message if exists
    const emptyLog = logContainer.querySelector('.log-empty');
    if (emptyLog) emptyLog.remove();

    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span class="log-timestamp">[${time}]</span>${escapeHtml(message)}`;
    
    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  function clearLogs() {
    logContainer.innerHTML = '<div class="log-empty">日志将显示在这里...</div>';
  }

  // Reports functions
  async function loadReports() {
    try {
      const result = await window.electronAPI.listReports();
      
      if (result.success && result.reports.length > 0) {
        reportsList.innerHTML = result.reports.map(report => `
          <div class="report-item" data-path="${escapeHtml(report.path)}">
            <div class="report-info">
              <div class="report-name">${escapeHtml(report.name)}</div>
              <div class="report-time">${new Date(report.time).toLocaleString()}</div>
            </div>
            <button class="btn-secondary btn-sm" onclick="viewReport('${escapeHtml(report.path)}')">查看</button>
          </div>
        `).join('');
      } else {
        reportsList.innerHTML = '<div class="reports-empty">暂无报告</div>';
      }
    } catch (error) {
      reportsList.innerHTML = '<div class="reports-empty">加载失败</div>';
    }
  }

  window.viewReport = async function(path) {
    try {
      const result = await window.electronAPI.openReport(path);
      
      if (result.success) {
        displayReport(result.content);
        reportModal.classList.add('active');
      } else {
        addLogEntry('打开报告失败: ' + result.error, 'error');
      }
    } catch (error) {
      addLogEntry('错误: ' + error.message, 'error');
    }
  };

  function displayReport(report) {
    const successRate = report.totalTests > 0 
      ? ((report.passed / report.totalTests) * 100).toFixed(1) 
      : 0;

    let html = `
      <div class="report-detail">
        <div class="report-summary">
          <div class="summary-card">
            <div class="summary-value">${report.totalTests}</div>
            <div class="summary-label">总测试数</div>
          </div>
          <div class="summary-card passed">
            <div class="summary-value">${report.passed}</div>
            <div class="summary-label">通过</div>
          </div>
          <div class="summary-card failed">
            <div class="summary-value">${report.failed}</div>
            <div class="summary-label">失败</div>
          </div>
          <div class="summary-card">
            <div class="summary-value">${successRate}%</div>
            <div class="summary-label">成功率</div>
          </div>
        </div>
        
        <div class="detail-list">
          ${report.details.map(detail => `
            <div class="detail-item ${detail.passed ? 'passed' : 'failed'}">
              <div class="detail-header">
                <span>${escapeHtml(detail.url)}</span>
                <span>${detail.passed ? '✅ 通过' : '❌ 失败'}</span>
              </div>
              <div class="detail-info">
                可见次数: ${detail.views} | 点击次数: ${detail.clicks} | 耗时: ${detail.duration}ms
                ${detail.checks?.visibility ? ` | 可见度: ${detail.checks.visibility.percentage.toFixed(1)}%` : ''}
                ${detail.error ? ` | 错误: ${escapeHtml(detail.error)}` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    reportContent.innerHTML = html;
  }

  function closeModal() {
    reportModal.classList.remove('active');
  }

  // Utility functions
  function escapeHtml(text) {
    if (typeof text !== 'string') return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
});
