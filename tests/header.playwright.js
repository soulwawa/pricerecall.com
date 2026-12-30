// Open the built home page, then run playwright-cli run-code --filename tests/header.playwright.js.
async (page) => {
    const home = new URL('/', page.url()).href;
    const header = page.locator('.site-header');
    const results = [];
    const measure = async () => {
        await page.mouse.move(1, 1);
        await header.evaluate(node => Promise.all(node.getAnimations({ subtree: true }).map(a => a.finished)));
        await page.evaluate(() => document.fonts.ready);
        return header.evaluate(node => {
            const measureElement = element => {
                const css = getComputedStyle(element);
                const { x, y, width, height } = element.getBoundingClientRect();
                return { x, y, width, height, color: css.color, font: css.fontSize, weight: css.fontWeight };
            };
            const logo = node.querySelector('.brand');
            const icon = getComputedStyle(logo, '::before');
            return {
                header: measureElement(node), background: getComputedStyle(node).backgroundColor,
                logo: measureElement(logo), icon: [icon.backgroundImage, icon.width, icon.height],
                links: [...node.querySelectorAll('a')].map(a => [a.pathname, measureElement(a)])
            };
        });
    };

    for (const [width, height] of [[1280, 800], [390, 844], [320, 568]]) {
        await page.setViewportSize({ width, height });
        await page.goto(home);
        const expected = await measure();
        if (expected.icon[0] === 'none') throw Error('Home icon missing');
        const paths = [];
        for (const selector of [
            '.site-nav a[href="/blog/"]', '.post-list a',
            '.site-nav a[href="/release/"]', '.post-list a', '.site-header .brand'
        ]) {
            const link = page.locator(selector).first();
            const url = await link.evaluate(a => a.href);
            await Promise.all([page.waitForURL(url), link.click()]);
            await page.waitForLoadState('load');
            const actual = await measure();
            if (JSON.stringify(expected) !== JSON.stringify(actual)) {
                throw Error('Header changed at ' + width + 'px on ' + url + ': ' + JSON.stringify(actual));
            }
            paths.push(new URL(page.url()).pathname);
        }
        results.push({ width, paths, header: expected });
    }
    return results;
}
