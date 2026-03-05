const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // Set viewport size
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  // Navigate to the reference design
  await page.goto('http://localhost:5173/');
  
  // Wait for animations to load
  console.log('Waiting for animations to load...');
  await page.waitForTimeout(3000);
  
  // 1. First viewport (hero text + wavy dots background)
  console.log('Capturing hero section...');
  await page.screenshot({ path: 'design-screenshots/01-hero-section.png', fullPage: false });
  
  // 2. Scroll to interactive dashboard section
  console.log('Scrolling to dashboard section...');
  await page.evaluate(() => window.scrollBy(0, window.innerHeight));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'design-screenshots/02-dashboard-section.png', fullPage: false });
  
  // 3. Scroll to vault cards section
  console.log('Scrolling to vault cards section...');
  await page.evaluate(() => window.scrollBy(0, window.innerHeight));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'design-screenshots/03-vault-cards-section.png', fullPage: false });
  
  // 4. Scroll to bottom footer
  console.log('Scrolling to footer...');
  await page.evaluate(() => window.scrollBy(0, window.innerHeight));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'design-screenshots/04-footer-section.png', fullPage: false });
  
  // Also capture full page
  console.log('Capturing full page...');
  await page.goto('http://localhost:5173/');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'design-screenshots/00-full-page.png', fullPage: true });
  
  console.log('All screenshots saved to design-screenshots/');
  
  await browser.close();
})();
