const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const log = require('electron-log');

// Configure logging
log.transports.file.level = 'info';
log.transports.console.level = 'debug';
log.info('Application starting...');

// Global exception handler
process.on('uncaughtException', (error) => {
  log.error('Uncaught Exception:', error);
  dialog.showErrorBox('Error', `Uncaught Exception: ${error.message}`);
  app.exit(1);
});

process.on('unhandledRejection', (reason) => {
  log.error('Unhandled Rejection:', reason);
});

let mainWindow = null;
let isRunning = false;

// Core ad-click logic (adapted from original index.js)
const { clickAd, runBatchTest, getElementVisibility, humanLikeMove, generateBezierPath, randomDelay } = require('./src/core.js');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    log.info('Main window displayed');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
  createWindow();
  log.info('App ready');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers

// Start ad click test
ipcMain.handle('start-test', async (event, config) => {
  if (isRunning) {
    return { success: false, error: 'Test already running' };
  }

  isRunning = true;
  log.info('Starting test with config:', JSON.stringify(config));

  try {
    // Create config file for the test
    const configPath = path.join(__dirname, 'src', 'config.json');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    // Override console.log to send to renderer
    const originalLog = console.log;
    const originalError = console.error;

    console.log = (...args) => {
      const message = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
      mainWindow?.webContents.send('log', { type: 'info', message, timestamp: new Date().toISOString() });
      originalLog.apply(console, args);
    };

    console.error = (...args) => {
      const message = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
      mainWindow?.webContents.send('log', { type: 'error', message, timestamp: new Date().toISOString() });
      originalError.apply(console, args);
    };

    const results = await runBatchTest();

    // Restore console
    console.log = originalLog;
    console.error = originalError;

    isRunning = false;
    return { success: true, results };
  } catch (error) {
    log.error('Test error:', error);
    isRunning = false;
    return { success: false, error: error.message };
  }
});

// Single ad test
ipcMain.handle('test-single', async (event, { url, selector, options }) => {
  if (isRunning) {
    return { success: false, error: 'Test already running' };
  }

  isRunning = true;
  log.info(`Testing single URL: ${url}`);

  try {
    const originalLog = console.log;
    const originalError = console.error;

    console.log = (...args) => {
      const message = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
      mainWindow?.webContents.send('log', { type: 'info', message, timestamp: new Date().toISOString() });
      originalLog.apply(console, args);
    };

    console.error = (...args) => {
      const message = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
      mainWindow?.webContents.send('log', { type: 'error', message, timestamp: new Date().toISOString() });
      originalError.apply(console, args);
    };

    const result = await clickAd(url, selector, options);

    console.log = originalLog;
    console.error = originalError;

    isRunning = false;
    return { success: true, result };
  } catch (error) {
    log.error('Single test error:', error);
    isRunning = false;
    return { success: false, error: error.message };
  }
});

// Stop test (graceful)
ipcMain.handle('stop-test', async () => {
  if (!isRunning) {
    return { success: true, message: 'No test running' };
  }
  log.info('Stopping test...');
  // Note: Playwright browser will be closed when the process ends
  // For a more graceful stop, we'd need to track the browser instance
  isRunning = false;
  return { success: true, message: 'Test stopped' };
});

// Get status
ipcMain.handle('get-status', () => {
  return { isRunning };
});

// Open report file
ipcMain.handle('open-report', async (event, reportPath) => {
  if (!reportPath || !fs.existsSync(reportPath)) {
    return { success: false, error: 'Report file not found' };
  }

  const content = fs.readFileSync(reportPath, 'utf-8');
  return { success: true, content: JSON.parse(content) };
});

// List reports
ipcMain.handle('list-reports', async () => {
  const reportsDir = path.join(__dirname, 'reports');
  
  if (!fs.existsSync(reportsDir)) {
    return { success: true, reports: [] };
  }

  const files = fs.readdirSync(reportsDir)
    .filter(f => f.startsWith('report_') && f.endsWith('.json'))
    .map(f => ({
      name: f,
      path: path.join(reportsDir, f),
      time: fs.statSync(path.join(reportsDir, f)).mtime
    }))
    .sort((a, b) => b.time - a.time);

  return { success: true, reports: files };
});

// Open folder dialog
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (result.canceled) {
    return { success: false };
  }
  
  return { success: true, path: result.filePaths[0] };
});
