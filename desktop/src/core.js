/**
 * Ad Click Tool - Core Logic
 * Adapted for Electron from the original index.js
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// Load configuration
function loadConfig() {
  const configPath = path.join(__dirname, 'config.json');
  if (fs.existsSync(configPath)) {
    return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  }
  return {
    headless: false,
    minVisibility: 50,
    minDuration: 1000,
    delayBetweenTests: 5,
    useProxy: false,
    useProxyAPI: false,
    proxyAPI: '',
    proxy: { host: '127.0.0.1', port: 8080, protocol: 'http', username: '', password: '' },
    ads: []
  };
}

// User-Agent pool
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 Edg/119.0.0.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1'
];

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDelay(min = 3, max = 15) {
  return (Math.random() * (max - min) + min) * 1000;
}

function generateBezierPath(startX, startY, endX, endY, points = 20) {
  const path = [];
  const cp1x = startX + (endX - startX) * 0.3 + (Math.random() - 0.5) * 100;
  const cp1y = startY + (endY - startY) * 0.1 + (Math.random() - 0.5) * 50;
  const cp2x = startX + (endX - startX) * 0.7 + (Math.random() - 0.5) * 100;
  const cp2y = startY + (endY - startY) * 0.9 + (Math.random() - 0.5) * 50;
  
  for (let t = 0; t <= 1; t += 1 / points) {
    const t2 = t * t;
    const t3 = t2 * t;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    
    const x = mt3 * startX + 3 * mt2 * t * cp1x + 3 * mt * t2 * cp2x + t3 * endX;
    const y = mt3 * startY + 3 * mt2 * t * cp1y + 3 * mt * t2 * cp2y + t3 * endY;
    path.push({ x: Math.round(x), y: Math.round(y) });
  }
  
  return path;
}

async function humanLikeMove(page, startX, startY, endX, endY) {
  const pathPoints = generateBezierPath(startX, startY, endX, endY);
  
  for (const point of pathPoints) {
    await page.mouse.move(point.x, point.y);
    await page.waitForTimeout(10 + Math.random() * 20);
  }
}

async function simulateHumanBehavior(page) {
  const actions = ['scroll', 'move', 'key'];
  const action = randomFrom(actions);
  
  switch (action) {
    case 'scroll':
      await page.evaluate(() => {
        window.scrollBy(0, Math.random() * 300 + 100);
      });
      break;
    case 'move':
      const viewport = page.viewportSize();
      if (viewport) {
        await humanLikeMove(page, 
          Math.random() * viewport.width, 
          Math.random() * viewport.height,
          Math.random() * viewport.width, 
          Math.random() * viewport.height
        );
      }
      break;
    case 'key':
      const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp'];
      await page.keyboard.press(randomFrom(keys));
      break;
  }
  
  await page.waitForTimeout(200 + Math.random() * 300);
}

async function getElementVisibility(page, selector) {
  return await page.evaluate((sel) => {
    const element = document.querySelector(sel);
    if (!element) return { visible: false, percentage: 0 };
    
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    if (rect.right <= 0 || rect.bottom <= 0 || 
        rect.left >= viewportWidth || rect.top >= viewportHeight) {
      return { visible: false, percentage: 0 };
    }
    
    const intersectionLeft = Math.max(0, rect.left);
    const intersectionTop = Math.max(0, rect.top);
    const intersectionRight = Math.min(viewportWidth, rect.right);
    const intersectionBottom = Math.min(viewportHeight, rect.bottom);
    
    const intersectionWidth = Math.max(0, intersectionRight - intersectionLeft);
    const intersectionHeight = Math.max(0, intersectionBottom - intersectionTop);
    const intersectionArea = intersectionWidth * intersectionHeight;
    
    const elementArea = rect.width * rect.height;
    const percentage = elementArea > 0 ? (intersectionArea / elementArea) * 100 : 0;
    
    return {
      visible: percentage > 0,
      percentage: Math.min(100, percentage),
      intersectionWidth,
      intersectionHeight,
      elementWidth: rect.width,
      elementHeight: rect.height
    };
  }, selector);
}

async function waitForElementVisible(page, selector, minPercentage = 50, minDuration = 1000) {
  const startTime = Date.now();
  let lastVisibleTime = null;
  let peakPercentage = 0;
  
  while (true) {
    const { visible, percentage } = await getElementVisibility(page, selector);
    
    if (visible && percentage >= minPercentage) {
      if (!lastVisibleTime) {
        lastVisibleTime = Date.now();
      }
      peakPercentage = Math.max(peakPercentage, percentage);
      
      if (Date.now() - lastVisibleTime >= minDuration) {
        return { 
          passed: true, 
          duration: Date.now() - lastVisibleTime,
          peakPercentage 
        };
      }
    } else {
      lastVisibleTime = null;
    }
    
    const isFocused = await page.evaluate(() => document.hasFocus() && !document.hidden);
    if (!isFocused) {
      return { 
        passed: false, 
        reason: 'window_not_focused',
        duration: Date.now() - startTime
      };
    }
    
    await page.waitForTimeout(100);
    
    if (Date.now() - startTime > 30000) {
      return { 
        passed: false, 
        reason: 'timeout',
        duration: Date.now() - startTime
      };
    }
  }
}

async function getProxyFromAPI(proxyAPI) {
  if (!proxyAPI || proxyAPI === '') {
    return null;
  }
  
  try {
    const response = await fetch(proxyAPI);
    const data = await response.json();
    return data.proxy;
  } catch (error) {
    console.log('Failed to fetch proxy from API:', error.message);
    return null;
  }
}

async function buildLaunchOptions(config) {
  const options = {
    headless: config.headless || false,
    args: ['--disable-blink-features=AutomationControlled']
  };
  
  let proxy = null;
  
  if (config.useProxy && config.proxy) {
    proxy = config.proxy;
  } else if (config.useProxyAPI) {
    const apiProxy = await getProxyFromAPI(config.proxyAPI);
    if (apiProxy) {
      proxy = apiProxy;
    }
  }
  
  if (proxy) {
    options.proxy = {
      server: `http://${proxy.host}:${proxy.port}`,
      username: proxy.username,
      password: proxy.password
    };
  }
  
  return options;
}

async function clickAd(url, adSelector, options = {}) {
  const config = loadConfig();
  const startTime = Date.now();
  const result = {
    url,
    adSelector,
    startTime: new Date().toISOString(),
    views: 0,
    clicks: 0,
    passed: false,
    checks: {}
  };
  
  const browser = await chromium.launch(await buildLaunchOptions(config));
  const context = await browser.newContext({
    userAgent: randomFrom(USER_AGENTS),
    viewport: { width: 1920, height: 1080 }
  });
  
  const page = await context.newPage();
  
  try {
    console.log(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });
    
    console.log('Waiting for ad to become visible...');
    await page.waitForTimeout(randomDelay(3, 15));
    
    await simulateHumanBehavior(page);
    
    const visibilityResult = await waitForElementVisible(
      page, 
      adSelector, 
      options.minVisibility || config.minVisibility || 50,
      options.minDuration || config.minDuration || 1000
    );
    
    result.checks.visibility = visibilityResult;
    
    if (!visibilityResult.passed) {
      result.checks.visibility.reason = visibilityResult.reason || 'insufficient_visibility';
      console.log(`Visibility check failed: ${result.checks.visibility.reason}`);
      result.endTime = new Date().toISOString();
      result.duration = Date.now() - startTime;
      await browser.close();
      return result;
    }
    
    result.views = 1;
    console.log(`Ad visible at ${visibilityResult.percentage.toFixed(1)}% for ${visibilityResult.duration}ms`);
    
    const element = await page.$(adSelector);
    if (element) {
      const box = await element.boundingBox();
      if (box) {
        await humanLikeMove(page, 0, 0, box.x + box.width / 2, box.y + box.height / 2);
        
        await page.waitForTimeout(randomDelay(1, 3));
        
        await page.click(adSelector);
        result.clicks = 1;
        result.passed = true;
        console.log('Ad clicked successfully!');
      }
    }
    
    await page.waitForTimeout(1000);
    
  } catch (error) {
    result.error = error.message;
    console.error('Error during ad click:', error.message);
  } finally {
    result.endTime = new Date().toISOString();
    result.duration = Date.now() - startTime;
    await browser.close();
  }
  
  return result;
}

async function runBatchTest() {
  console.log('Starting batch ad visibility test...\n');
  
  const config = loadConfig();
  
  const results = {
    timestamp: new Date().toISOString(),
    totalTests: config.ads.length,
    passed: 0,
    failed: 0,
    details: []
  };

  // Ensure reports directory exists
  const reportsDir = path.join(__dirname, 'reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }
  
  for (let i = 0; i < config.ads.length; i++) {
    const ad = config.ads[i];
    console.log(`\n[Test ${i + 1}/${config.ads.length}] ${ad.name || ad.url}`);
    console.log('─'.repeat(40));
    
    const result = await clickAd(ad.url, ad.selector, {
      minVisibility: config.minVisibility || 50,
      minDuration: config.minDuration || 1000
    });
    
    results.details.push(result);
    
    if (result.passed) {
      results.passed++;
      console.log(`✓ PASSED - Views: ${result.views}, Clicks: ${result.clicks}, Duration: ${result.duration}ms`);
    } else {
      results.failed++;
      console.log(`✗ FAILED - ${result.checks.visibility?.reason || 'unknown'}`);
    }
    
    if (i < config.ads.length - 1) {
      console.log(`\nWaiting ${config.delayBetweenTests || 5}s before next test...`);
      await new Promise(resolve => setTimeout(resolve, (config.delayBetweenTests || 5) * 1000));
    }
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('TEST RESULTS SUMMARY');
  console.log('='.repeat(50));
  console.log(`Total Tests: ${results.totalTests}`);
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);
  console.log(`Success Rate: ${((results.passed / results.totalTests) * 100).toFixed(1)}%`);
  
  const reportPath = path.join(reportsDir, `report_${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`\nReport saved to: ${reportPath}`);
  
  return results;
}

// Export
module.exports = { 
  clickAd, 
  runBatchTest, 
  getElementVisibility, 
  humanLikeMove,
  generateBezierPath,
  randomDelay
};
