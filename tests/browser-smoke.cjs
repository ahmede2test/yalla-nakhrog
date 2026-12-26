// Run against an already running server. Set CHROMIUM_PATH to a local Chromium binary.
const { chromium } = require('playwright-core');
const { strict: assert } = require('node:assert');
const url = process.env.BASE_URL || 'http://127.0.0.1:3000';
if (!process.env.CHROMIUM_PATH) throw new Error('Set CHROMIUM_PATH to a Chromium executable.');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    for (const width of [390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      const errors = []; page.on('pageerror', e => errors.push(e.message));
      for (const path of ['/', '/explore', '/place/1']) {
        await page.goto(url + path, { waitUntil: 'networkidle' });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, `${path} overflow at ${width}`);
      }
      await page.goto(url + '/', { waitUntil: 'networkidle' });
      assert.equal(await page.locator('.home-header.is-top').count(), 1);
      assert.equal(await page.locator('.home-hero .search-field > span').first().evaluate(el => getComputedStyle(el).color), 'rgb(48, 40, 42)');
      await page.evaluate(() => window.scrollTo(0, 400));
      await page.waitForTimeout(350); assert.equal(await page.locator('.home-header.is-top').count(), 0);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: 'كافيهات', exact: true }).last().click();
      assert.equal(await page.locator('.place-card').count(), 1);
      await page.getByPlaceholder('اسم مكان أو نوع أكلة...').fill('كافيه');
      await page.getByRole('button', { name: 'دوّرلي' }).click(); await page.waitForURL('**/explore?**');
      await page.waitForTimeout(300); assert.equal(await page.locator('.explore-card').count(), 1);
      if (width <= 700) await page.getByRole('button', { name: 'الفلاتر' }).click();
      await page.getByRole('button', { name: 'إعادة الفلترة', exact: true }).first().click(); assert.equal(await page.locator('.explore-card').count(), 3);
      await page.getByRole('button', { name: 'الأقسام', exact: true }).click(); await page.getByRole('button', { name: 'عروض لا توجد أماكن' }).click(); assert.equal(await page.locator('.explore-empty').count(), 1);
      await page.getByRole('button', { name: 'الكل 3' }).click();
      if (width <= 700) await page.getByRole('button', { name: 'عرض الخريطة' }).click();
      await page.getByText('الخريطة قريباً', { exact: true }).waitFor();
      assert.equal(await page.getByLabel('البحث أثناء تحريك الخريطة').isDisabled(), true);
      assert.equal(await page.locator('.leaflet-tile').count(), 0);
      await page.goto(url + '/place/1', { waitUntil: 'networkidle' });
      assert.equal(await page.locator('.detail-logo img').getAttribute('src'), '/icons/restaurant.svg');
      const covers = await page.locator('.detail-hero-image img').evaluateAll(elements => elements.map(e => e.getAttribute('src')));
      assert.ok(covers.every(cover => cover.includes('restaurant')));
      assert.equal(new Set(covers).size, 3);
      assert.equal(await page.locator('.detail-gallery img').count(), 3);
      assert.equal(await page.locator('.topline').count(), 0);
      await page.getByRole('tab', { name: 'المنيو' }).click(); assert.ok(await page.getByText('مفيش منيو للمثال ده.', { exact: false }).count());
      await page.getByRole('tab', { name: 'التقييمات' }).click(); assert.ok(await page.getByText('مفيش تقييمات للمثال ده.', { exact: false }).count());
      await page.getByRole('tab', { name: 'البروفايل' }).click(); await page.getByRole('button', { name: 'أضف للمفضلة' }).click(); await page.getByRole('button', { name: 'في المفضلة مؤقتاً' }).waitFor();
      assert.deepEqual(errors, []); console.log(`${width}px: passed`); await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
