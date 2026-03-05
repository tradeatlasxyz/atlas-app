const { chromium } = require('playwright');
const path = require('path');

(async () => {
  // Launch browser in HEADED mode to see actual rendering
  const browser = await chromium.launch({ 
    headless: false,
    args: ['--enable-webgl', '--use-gl=desktop']
  });
  
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  
  const page = await context.newPage();

  const screenshotDir = path.join(__dirname, 'design-screenshots', 'live-inspection');
  const fs = require('fs');
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  console.log('🌐 Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  
  console.log('⏳ Waiting 3 seconds for page to fully load...');
  await page.waitForTimeout(3000);

  // 1. Hero area screenshot
  console.log('\n📸 SCREENSHOT 1: HERO AREA (top of page)');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  
  const heroInfo = await page.evaluate(() => {
    const body = document.body.innerText;
    return {
      hasHeroText: body.includes('Carrying the Future'),
      hasExploreButton: body.includes('Explore Vaults'),
      hasWavyDots: !!document.querySelector('canvas'),
      navVisible: body.includes('Account') && body.includes('Browse')
    };
  });
  
  await page.screenshot({ 
    path: path.join(screenshotDir, '1-hero-top.png'),
    fullPage: false 
  });
  
  console.log('Hero section:', JSON.stringify(heroInfo, null, 2));

  // 2. Interactive Dashboard - scroll until visible
  console.log('\n📸 SCREENSHOT 2: INTERACTIVE DASHBOARD (browser window)');
  
  // Find the dashboard element
  await page.evaluate(() => {
    const vaultText = Array.from(document.querySelectorAll('*'))
      .find(el => el.textContent?.includes('Atlas Vault'));
    if (vaultText) {
      vaultText.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo(0, 600);
    }
  });
  await page.waitForTimeout(1500);
  
  const dashboardInfo = await page.evaluate(() => {
    const body = document.body.innerText;
    
    // Check for chart line - look for SVG path elements
    const svgPaths = Array.from(document.querySelectorAll('svg path'));
    const hasGreenChart = svgPaths.some(path => {
      const stroke = window.getComputedStyle(path).stroke;
      const fill = window.getComputedStyle(path).fill;
      return stroke.includes('34, 197, 94') || fill.includes('34, 197, 94') || 
             stroke.includes('rgb(34, 197, 94)') || fill.includes('rgb(34, 197, 94)');
    });
    
    return {
      hasTrafficLights: body.includes('●') || document.querySelector('[style*="border-radius: 50%"]'),
      chartStats: body.match(/\+45\.51%/g) || [],
      hasLiveTrading: body.includes('Live Trading'),
      hasUpwardChart: hasGreenChart,
      chartColor: 'checking...',
      performanceVisible: body.includes('Performance')
    };
  });
  
  await page.screenshot({ 
    path: path.join(screenshotDir, '2-dashboard.png'),
    fullPage: false 
  });
  
  console.log('Dashboard section:', JSON.stringify(dashboardInfo, null, 2));
  console.log(`Found ${dashboardInfo.chartStats.length} instances of "+45.51%"`);

  // 3. Vault cards section
  console.log('\n📸 SCREENSHOT 3: VAULT CARDS SECTION');
  
  await page.evaluate(() => {
    const vaultCardsText = Array.from(document.querySelectorAll('*'))
      .find(el => el.textContent?.includes('Get early access'));
    if (vaultCardsText) {
      vaultCardsText.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      window.scrollBy(0, 800);
    }
  });
  await page.waitForTimeout(1500);
  
  const vaultCardsInfo = await page.evaluate(() => {
    const body = document.body.innerText;
    return {
      hasVaultCards: body.includes('ARB Vault') || body.includes('VAULT'),
      hasMetrics: body.includes('Sharpe') || body.includes('Win rate'),
      hasDeployButtons: body.includes('Deploy'),
      showsPositiveMetrics: (body.match(/\+\d+\.\d+%/g) || []).length > 0
    };
  });
  
  await page.screenshot({ 
    path: path.join(screenshotDir, '3-vault-cards.png'),
    fullPage: false 
  });
  
  console.log('Vault cards section:', JSON.stringify(vaultCardsInfo, null, 2));

  // 4. Bottom/Footer
  console.log('\n📸 SCREENSHOT 4: FOOTER (bottom of page)');
  
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);
  
  const footerInfo = await page.evaluate(() => {
    const body = document.body.innerText.toLowerCase();
    return {
      hasAtlasWordmark: body.includes('atlas'),
      hasCopyright: body.includes('2028') || body.includes('rights reserved')
    };
  });
  
  await page.screenshot({ 
    path: path.join(screenshotDir, '4-footer.png'),
    fullPage: false 
  });
  
  console.log('Footer section:', JSON.stringify(footerInfo, null, 2));

  console.log(`\n✅ All screenshots saved to: ${screenshotDir}`);
  console.log('\n⚠️  Browser window left OPEN for manual inspection.');
  console.log('Close the browser window when done inspecting.');
  
  // Keep browser open for manual inspection
  // await browser.close();
})();
