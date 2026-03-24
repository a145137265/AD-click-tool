/**
 * Ad Click Tool - Visibility Detection Script
 * Uses Playwright to detect ad visibility and simulate human-like clicks
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// Load configuration
const config = require('./config.json');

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

/**
 * Get random item from array
 */
function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Get random delay between min and max seconds
 */
function randomDelay(min = 3, max = 15) {
  return (Math.random() * (max - min) + min) * 1000;
}

/**
 * Generate bezier curve points for human-like mouse movement
 */
function generateBezierPath(startX, startY, endX, endY, points = 20) {
  const path = [];
  // Control points for bezier curve (randomize for natural movement)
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

/**
 * Simulate human mouse movement with bezier curve
 */
async function humanLikeMove(page, startX, startY, endX, endY) {
  const pathPoints = generateBezierPath(startX, startY, endX, endY);
  
  for (const point of pathPoints) {
    await page.mouse.move(point.x, point.y);
    await page.waitForTimeout(10 + Math.random() * 20);
  }
}

/**
 * Simulate random human interactions
 */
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

/**
 * Calculate element visibility percentage in viewport
 */
async function getElementVisibility(page, selector) {
  return await page.evaluate((sel) => {
    const element = document.querySelector(sel);
    if (!element) return { visible: false, percentage: 0 };
    
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    // Check if element is in viewport at all
    if (rect.right <= 0 || rect.bottom <= 0 || 
        rect.left >= viewportWidth || rect.top >= viewportHeight) {
      return { visible: false, percentage: 0 };
    }
    
    // Calculate intersection with viewport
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

/**
 * Monitor element visibility for minimum duration
 */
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
      
      // Check if minimum duration met
      if (Date.now() - lastVisibleTime >= minDuration) {
        return { 
          passed: true, 
          duration: Date.now() - lastVisibleTime,
          peakPercentage 
        };
      }
    } else {
      // Reset if element becomes invisible
      lastVisibleTime = null;
    }
    
    // Check if window is still focused (focus detection)
    const isFocused = await page.evaluate(() => document.hasFocus() && !document.hidden);
    if (!isFocused) {
      return { 
        passed: false, 
        reason: 'window_not_focused',
        duration: Date.now() - startTime
      };
    }
    
    await page.waitForTimeout(100);
    
    // Timeout after 30 seconds of waiting
    if (Date.now() - startTime > 30000) {
      return { 
        passed: false, 
        reason: 'timeout',
        duration: Date.now() - startTime
      };
    }
  }
}

/**
 * Get proxy URL from external API (placeholder)
 */
async function getProxyFromAPI() {
  if (!config.proxyAPI || config.proxyAPI === '') {
    return null;
  }
  
  try {
    const response = await fetch(config.proxyAPI);
    const data = await response.json();
    return data.proxy; // Expected format: { host, port, protocol }
  } catch (error) {
    console.log('Failed to fetch proxy from API:', error.message);
    return null;
  }
}

/**
 * Build playwright launch options
 */
async function buildLaunchOptions() {
  const options = {
    headless: config.headless || false,
    args: ['--disable-blink-features=AutomationControlled']
  };
  
  // Proxy configuration
  let proxy = null;
  
  if (config.useProxy && config.proxy) {
    proxy = config.proxy;
  } else if (config.useProxyAPI) {
    const apiProxy = await getProxyFromAPI();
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

/**
 * Main ad click function
 */
async function clickAd(url, adSelector, options = {}) {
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
  
  const browser = await chromium.build.launch(await buildLaunchOptions());
  const context = await browser.newContext({
    userAgent: randomFrom(USER_AGENTS),
    viewport: { width: 1920, height: 1080 }
  });
  
  const page = await context.newPage();
  
  try {
    console.log(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });
    
    // Random delay before checking visibility
    console.log('Waiting for ad to become visible...');
    await page.waitForTimeout(randomDelay(3, 15));
    
    // Simulate some human behavior before checking
    await simulateHumanBehavior(page);
    
    // Check visibility
    const visibilityResult = await waitForElementVisible(
      page, 
      adSelector, 
      options.minVisibility || 50,
      options.minDuration || 1000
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
    
    // Get element position for click
    const element = await page.$(adSelector);
    if (element) {
      const box = await element.boundingBox();
      if (box) {
        // Move mouse to element with human-like movement
        await humanLikeMove(page, 0, 0, box.x + box.width / 2, box.y + box.height / 2);
        
        // Random delay before click
        await page.waitForTimeout(randomDelay(1, 3));
        
        // Click
        await page.click(adSelector);
        result.clicks = 1;
        result.passed = true;
        console.log('Ad clicked successfully!');
      }
    }
    
    // Wait a bit to see if ad registers the click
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

/**
 * Run batch test
 */
async function runBatchTest() {
  console.log('Starting batch ad visibility test...\n');
  
  const results = {
    timestamp: new Date().toISOString(),
    totalTests: config.ads.length,
    passed: 0,
    failed: 0,
    details: []
  };
  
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
    
    // Delay between tests
    if (i < config.ads.length - 1) {
      console.log(`\nWaiting ${config.delayBetweenTests || 5}s before next test...`);
      await new Promise(resolve => setTimeout(resolve, (config.delayBetweenTests || 5) * 1000));
    }
  }
  
  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('TEST RESULTS SUMMARY');
  console.log('='.repeat(50));
  console.log(`Total Tests: ${results.totalTests}`);
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);
  console.log(`Success Rate: ${((results.passed / results.totalTests) * 100).toFixed(1)}%`);
  
  // Save report
  const reportPath = path.join(__dirname, `report_${Date.now()}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`\nReport saved to: ${reportPath}`);
  
  return results;
}

// Main entry point
async function main() {
  console.log('Ad Click Tool - Visibility Detection');
  console.log('=====================================\n');
  
  // Validate config
  if (!config.ads || !Array.isArray(config.ads) || config.ads.length === 0) {
    console.error('Error: No ads configured in config.json');
    console.error('Please add ad configurations with url and selector fields.');
    process.exit(1);
  }
  
  // Run tests
  const results = await runBatchTest();
  
  // Exit with appropriate code
  process.exit(results.failed > 0 ? 1 : 0);
}

// Export for testing
module.exports = { 
  clickAd, 
  runBatchTest, 
  getElementVisibility, 
  humanLikeMove,
  generateBezierPath,
  randomDelay
};

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}