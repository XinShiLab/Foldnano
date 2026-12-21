// Renders scripts/og-image/template.html to static/og-image.png, the 1200×630 social preview
// card (Open Graph / Twitter). Rerun after changing the template: `pnpm og-image`.
// See docs/dev-tooling.md (scripts/og-image/).
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const TEMPLATE = fileURLToPath(new URL('./template.html', import.meta.url));
const OUT = fileURLToPath(new URL('../../static/og-image.png', import.meta.url));
const TOUCH_ICON_OUT = fileURLToPath(new URL('../../static/apple-touch-icon.png', import.meta.url));

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	await page.goto(pathToFileURL(TEMPLATE).href, { waitUntil: 'load' });
	await page.evaluate(() => document.fonts.ready);
	await page.screenshot({ path: OUT });
	console.log(`wrote ${OUT}`);

	// iOS home-screen icon: the logo, centred on white (iOS takes neither SVG nor transparency).
	await page.setViewportSize({ width: 180, height: 180 });
	const logo = await page.locator('.brand svg').evaluate((el) => el.outerHTML);
	await page.setContent(
		`<body style="margin:0;width:180px;height:180px;display:grid;place-items:center;background:#fff">` +
			`<div style="width:124px;height:124px">${logo.replace('viewBox="0 0 100 100"', 'viewBox="-11.65 0 100 100" width="124" height="124"')}</div></body>`
	);
	await page.screenshot({ path: TOUCH_ICON_OUT });
	console.log(`wrote ${TOUCH_ICON_OUT}`);
} finally {
	await browser.close();
}
