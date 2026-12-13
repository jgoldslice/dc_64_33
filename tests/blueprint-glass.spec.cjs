const { submitSheet } = require('./sheet-helper.cjs');
const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

const nav = page => page.getByRole('navigation', { name: 'Main navigation' });
const tabs = page => nav(page).locator('button[data-tab]');

async function openBlueprint(page) {
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
}

async function material(page, target = nav(page)) {
  return target.evaluate(bar => {
    const css = getComputedStyle(bar);
    const context = document.createElement('canvas').getContext('2d');
    context.fillStyle = css.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return {
      filter: css.backdropFilter || css.webkitBackdropFilter || 'none',
      alpha: context.getImageData(0, 0, 1, 1).data[3],
      background: css.backgroundColor
    };
  });
}

for (const viewport of [
  { width: 320, height: 667 },
  { width: 694, height: 900 },
  { width: 844, height: 390 }
]) {
  test(`floating bar fits ${viewport.width} × ${viewport.height} and leaves room to scroll`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openBlueprint(page);

    const bounds = await nav(page).boundingBox();
    const cssViewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    expect(bounds.x).toBeGreaterThanOrEqual(10);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(cssViewport.width - 10);
    expect(bounds.width).toBeLessThanOrEqual(440);
    expect(cssViewport.height - bounds.y - bounds.height).toBeGreaterThanOrEqual(10);
    await expect(nav(page)).toHaveCSS('border-radius', '26px');

    await expect(tabs(page)).toHaveText(['Today', 'Week', 'Plan', 'Brainstorm']);
    for (const button of await tabs(page).all()) {
      const hit = await button.boundingBox();
      expect(hit.width).toBeGreaterThanOrEqual(44);
      expect(hit.height).toBeGreaterThanOrEqual(44);
      expect(await button.locator('span').evaluate(label =>
        label.scrollWidth <= label.clientWidth)).toBe(true);
    }

    await expect(page.locator('.app-header #bpQuickAdd')).toBeVisible();
    await nav(page).getByRole('button', { name: 'Week' }).tap();
    const lastDay = page.locator('#weekGrid [data-week-event-date]').last();
    await expect(lastDay).toBeVisible();
    const atPageEnd = await lastDay.evaluate(day => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      return day.getBoundingClientRect().bottom;
    });
    expect(atPageEnd).toBeLessThan((await nav(page).boundingBox()).y);
  });
}

test('tap and a keyboard activation preserve a single selected tab', async ({ page }) => {
  await openBlueprint(page);
  const week = nav(page).getByRole('button', { name: 'Week' });
  const plan = nav(page).getByRole('button', { name: 'Plan' });
  await week.tap();
  await expect(week).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#week')).toHaveClass(/active/);

  await plan.focus();
  await page.keyboard.press('Enter');
  await expect(plan).toHaveAttribute('aria-current', 'page');
  await expect(nav(page).locator('[aria-current="page"]')).toHaveCount(1);
  await expect(page.locator('#myplan')).toHaveClass(/active/);
  // During travel the detached highlight supplies the selection material.
  await expect(nav(page).locator('.bp-glass-lens')).toHaveCount(0);
  await expect(week).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await plan.evaluate(button => getComputedStyle(button).backgroundColor))
    .not.toBe('rgba(0, 0, 0, 0)');
});

test('the floating tabs stay above the live panes and selection follows the swipe', async ({ page }) => {
  await openBlueprint(page);
  await page.locator('#today .view-header h1').evaluate(target => {
    const rect = target.getBoundingClientRect();
    function dispatch(type, x) {
      const point = { identifier: 1, clientX: x, clientY: rect.top + 15 };
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        touches: { value: type === 'touchend' ? [] : [point] },
        changedTouches: { value: [point] }
      });
      target.dispatchEvent(event);
    }

    const startX = rect.left + 170;
    dispatch('touchstart', startX);
    dispatch('touchmove', startX - 65);
    const bar = document.querySelector('.bottom-nav');
    const panes = [...document.querySelectorAll('.v94-live-pane')];
    const barLayer = Number(getComputedStyle(bar).zIndex);
    if (panes.length !== 2 || panes.some(pane => Number(getComputedStyle(pane).zIndex) >= barLayer)) {
      throw new Error('Expected the glass bar above both live swipe panes');
    }
    dispatch('touchend', startX - 150);
  });
  await expect(nav(page).getByRole('button', { name: 'Week' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.v94-live-pane')).toHaveCount(0);
});

test('wide desktop retains the rail and moves the existing New action', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0 });
  });
  await page.setViewportSize({ width: 834, height: 1194 });
  await openBlueprint(page);
  await expect(nav(page)).toHaveCSS('flex-direction', 'column');
  await expect(nav(page)).toHaveCSS('border-radius', '0px');
  expect((await material(page)).filter).toBe('none');
  await expect(nav(page).locator('#bpQuickAdd')).toBeVisible();
  await nav(page).locator('#bpQuickAdd').click();
  await expect(page.getByRole('dialog', { name: 'Create in Blueprint' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.canvas-ipad-collapse').click();
  await expect(page.locator('body')).toHaveClass(/canvas-ipad-sidebar-collapsed/);

  await page.setViewportSize({ width: 694, height: 900 });
  await expect(nav(page)).toHaveCSS('flex-direction', 'row');
  await expect(page.locator('.app-header #bpQuickAdd')).toBeVisible();
  await expect(nav(page).getByRole('button', { name: 'Brainstorm' })).toBeVisible();
});

test('glass follows the theme and respects Reduce Motion', async ({ page }) => {
  await openBlueprint(page);
  const light = await material(page);
  expect(light.filter).toContain('blur(');
  expect(light.alpha).toBeLessThan(140);
  expect(light.alpha).toBeGreaterThan(100);
  const selected = nav(page).locator('button[data-tab].active');
  const selectedMaterial = await material(page, selected);
  expect(selectedMaterial.alpha).toBeGreaterThan(light.alpha);
  expect(selectedMaterial.alpha).toBeLessThan(200);

  await page.evaluate(() => {
    state.appearance = 'dark';
    state.primary = '#7083d1';
    state.secondary = '#d1a067';
    applyTheme();
  });
  const dark = await material(page);
  expect(dark.background).not.toBe(light.background);
  expect(dark.alpha).toBe(light.alpha);
  await expect(tabs(page).filter({ hasText: 'Week' }).locator('svg')).toHaveCSS('stroke',
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary-ui').trim()
      .replace(/^#(.{2})(.{2})(.{2})$/, (_, r, g, b) =>
        `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => tabs(page).first().evaluate(button =>
    parseFloat(getComputedStyle(button).transitionDuration))).toBeLessThan(0.001);
  expect((await material(page)).filter).toBe(dark.filter);
});

test('Customize previews glass opacity from 0 to 100 and remembers the setting', async ({ page }) => {
  await openBlueprint(page);
  await page.locator('#paletteLauncher').click();
  const slider = page.getByRole('slider', { name: 'Tab Bar Opacity' });
  const valueLabel = page.locator('#bpGlassOpacityValue');
  await expect(slider).toHaveValue('48');
  await expect(valueLabel).toHaveText('48%');

  await slider.fill('0');
  await expect(valueLabel).toHaveText('0%');
  expect((await material(page)).alpha).toBe(0);

  await slider.fill('100');
  await expect(valueLabel).toHaveText('100%');
  expect((await material(page)).alpha).toBe(255);

  await slider.fill('32');
  await slider.dispatchEvent('change');
  await page.reload();
  await expect(page.locator('#openingOverlay')).toBeHidden();
  await page.locator('#paletteLauncher').click();
  await expect(slider).toHaveValue('32');
  await expect(valueLabel).toHaveText('32%');
  expect((await material(page)).alpha).toBeCloseTo(82, 0);
});

test('Reduce Transparency makes the glass material opaque on compact layouts', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright only exposes this media feature through Chromium CDP');
  await openBlueprint(page);
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
  });
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)).toBe(true);
  expect(await material(page)).toMatchObject({ filter: 'none', alpha: 255 });
  await expect.poll(async () => (await material(page, nav(page).locator('button[data-tab].active'))).alpha).toBe(255);
  await expect(nav(page)).toHaveCSS('border-radius', '26px');
  await page.locator('#paletteLauncher').click();
  await expect(page.getByRole('slider', { name: 'Tab Bar Opacity' })).toBeDisabled();
  await expect(page.locator('#bpGlassOpacityNotice')).toBeVisible();
});

test('the glass stylesheet serves an opaque fallback without backdrop-filter', async ({ page }) => {
  await page.route('**/blueprint-glass.css', async route => {
    const response = await route.fetch();
    const css = (await response.text()).replace(
      '@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))',
      '@supports (unknown-property: unsupported)');
    await route.fulfill({ response, body: css });
  });
  await openBlueprint(page);
  expect(await material(page)).toMatchObject({ filter: 'none', alpha: 255 });
  expect((await material(page, nav(page).locator('button[data-tab].active'))).alpha).toBe(255);
  await expect(nav(page)).toHaveCSS('border-radius', '26px');
});

test('the installed offline worker includes the glass material', async ({ page, context, browserName }) => {
  await openBlueprint(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const cached = await page.evaluate(async () => {
    const css = await caches.match('blueprint-glass.css');
    return css?.ok && (await css.text()).includes('--bp-glass-clearance');
  });
  expect(cached).toBe(true);

  // Playwright's WebKit offline emulation blocks reload before cache fallback.
  if (browserName === 'chromium') {
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(nav(page)).toHaveCSS('border-radius', '26px');
  }
});

test('iPad keeps floating tabs in portrait, landscape and Split View', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15' });
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
  });
  await page.setViewportSize({ width: 834, height: 1194 });
  await openBlueprint(page);

  for (const viewport of [
    { width: 834, height: 1194 },
    { width: 1194, height: 834 },
    { width: 694, height: 900 },
    { width: 1194, height: 834 }
  ]) {
    await page.setViewportSize(viewport);
    await expect(nav(page)).toHaveCSS('flex-direction', 'row');
    await expect(nav(page)).toHaveCSS('border-radius', '26px');
    const bar = await nav(page).boundingBox();
    expect(bar.y).toBeGreaterThan(viewport.height - 100);
    expect(bar.x + bar.width / 2).toBeCloseTo(viewport.width / 2, 0);
    await expect(tabs(page)).toHaveText(['Today', 'Week', 'Plan', 'Brainstorm']);
    await expect(page.locator('.canvas-ipad-collapse')).toBeHidden();
    await expect(page.locator('.app-header #bpQuickAdd')).toBeVisible();
    await expect(page.locator('#paletteLauncher')).toBeVisible();
  }
  expect((await material(page)).filter).toContain('blur(');

  await nav(page).getByRole('button', { name: 'Brainstorm' }).tap();
  await page.locator('#newProject').click();
  await submitSheet(page, 'Glass iPad Notes');
  await page.locator('[data-v919-project-open="notes"]').click();
  await expect(page.locator('#v815ZoomViewport')).toBeVisible();
  await expect.poll(() => page.locator('#v815ZoomViewport').evaluate(paper =>
    paper.getBoundingClientRect().bottom < document.querySelector('.bottom-nav').getBoundingClientRect().top
  )).toBe(true);
});


test('iPad dashboard uses content-height priorities, compact paired cards and a reachable dock', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
  });
  for (const viewport of [{width:1194,height:834}, {width:834,height:1194}]) {
    await page.setViewportSize(viewport);
    await openBlueprint(page);
    await expect(page.locator('html')).toHaveClass(/bp-ipad-workspace/);
    const priorities = page.locator('#today .v917-priorities');
    const schedule = page.locator('#today .v917-schedule');
    const habits = page.locator('#today .v917-habits');
    const projects = page.locator('#today .v917-projects');
    const p = await priorities.boundingBox();
    const s = await schedule.boundingBox();
    const h = await habits.boundingBox();
    const pr = await projects.boundingBox();
    expect(p.x + p.width).toBeLessThanOrEqual(s.x + 1);
    expect(Math.abs(s.y - p.y)).toBeLessThanOrEqual(2);
    expect(h.y).toBeGreaterThanOrEqual(s.y + s.height - 1);
    expect(pr.y).toBeGreaterThanOrEqual(p.y + p.height - 1);
    expect(Math.abs(pr.y - h.y)).toBeLessThanOrEqual(2);
    expect(pr.x + pr.width).toBeLessThanOrEqual(h.x + 1);
    expect(Math.abs(pr.x - p.x)).toBeLessThanOrEqual(2);
    expect(p.height).toBeLessThan(viewport.height * .6);

    // Exercise growing content without editing persisted planner records.
    const body = priorities.locator('.v917-card-body');
    const initial = p.height;
    await body.evaluate(el => {
      for (let i=0;i<4;i++) {
        const row=document.createElement('div');
        row.style.minHeight='44px';
        row.textContent='Layout test priority '+i;
        el.append(row);
      }
    });
    await expect.poll(async () => (await priorities.boundingBox()).height).toBeGreaterThan(initial);
    await expect(nav(page)).toBeVisible();

    await nav(page).getByRole('button', {name:'Plan'}).tap();
    await page.getByRole('tab',{name:'Tasks',exact:true}).tap();
    const taskCards = page.locator('#tasks > .stack > .card');
    const first = await taskCards.nth(0).boundingBox();
    const second = await taskCards.nth(1).boundingBox();
    expect(second.x).toBeGreaterThan(first.x);
    await page.locator('#paletteLauncher').click();
    await expect(page.getByRole('slider',{name:'Tab Bar Opacity'})).toBeVisible();
    await expect(page.locator('#customize > .stack')).toHaveCSS('display','grid');
    await nav(page).getByRole('button',{name:'Today'}).tap();
  }
});

test('phone keeps the original scrollable single-column dashboard and header palette', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', {value:'iPhone'});
    Object.defineProperty(navigator, 'maxTouchPoints', {value:5});
  });
  for (const viewport of [{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(viewport);
    await openBlueprint(page);
    await expect(page.locator('html')).not.toHaveClass(/bp-ipad-workspace/);
    await expect(page.locator('.app-header #paletteLauncher')).toBeVisible();
    const cards = page.locator('#today .v917-today-grid > .card:not([hidden])');
    for(let i=1;i<await cards.count();i++) {
      const previous=await cards.nth(i-1).boundingBox();
      const current=await cards.nth(i).boundingBox();
      expect(current.y).toBeGreaterThanOrEqual(previous.y+previous.height-1);
    }
    expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).not.toBe('hidden');
  }
});

test('a rapid change of direction picks up the moving glass and leaves all hit targets live', async ({ page }) => {
  await openBlueprint(page);
  const result = await nav(page).evaluate(bar => {
    const center = el => {
      const rect = el.getBoundingClientRect();
      return rect.left + rect.width / 2;
    };
    const lens = () => bar.querySelector('.bp-glass-lens');
    const buttons = [...bar.querySelectorAll('[data-tab]')];
    buttons[3].click();
    const flight = lens().getAnimations()[0];
    flight.pause();
    flight.currentTime = 80;
    const x = center(lens());
    const hit = document.elementFromPoint(x, lens().getBoundingClientRect().top + 20);
    buttons[0].click();
    return {
      between: x > center(buttons[0]) && x < center(buttons[3]),
      delta: Math.abs(center(lens()) - x),
      interactive: !!hit.closest('button[data-tab]'),
      count: bar.querySelectorAll('.bp-glass-lens').length
    };
  });
  expect(result).toMatchObject({ between: true, interactive: true, count: 1 });
  expect(result.delta).toBeLessThan(1);
  await expect(nav(page).locator('.bp-glass-lens')).toHaveCount(0);
  await expect(nav(page).locator('.active')).toHaveText('Today');
});

test('a partial swipe tracks the finger and unwinds on cancel', async ({ page }) => {
  await openBlueprint(page);
  const fraction = await page.locator('#today .view-header h1').evaluate(async target => {
    const touch = x => ({ identifier: 2, clientX: x, clientY: 90 });
    function send(type, x) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        touches: { value: type === 'touchcancel' ? [] : [touch(x)] },
        changedTouches: { value: [touch(x)] }
      });
      target.dispatchEvent(event);
    }
    const width = document.querySelector('#today').getBoundingClientRect().width;
    send('touchstart', 260);
    send('touchmove', 260 - width * .4);
    await new Promise(requestAnimationFrame);
    const center = selector => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return rect.left + rect.width / 2;
    };
    const origin = center('[data-tab="today"]');
    const position = (center('.bp-glass-lens') - origin) / (center('[data-tab="week"]') - origin);
    send('touchcancel', 110);
    return position;
  });
  expect(fraction).toBeCloseTo(.4, 1);
  await expect(page.locator('.bp-glass-lens,.v94-live-pane')).toHaveCount(0);
  await expect(nav(page).locator('.active')).toHaveText('Today');
});

test('Reduce Motion interrupts glass travel and keeps Quick Add immediate', async ({ page }) => {
  await openBlueprint(page);
  await page.evaluate(() => {
    tab('week');
    document.querySelector('.bp-glass-lens').getAnimations()[0].pause();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.bp-glass-lens')).toHaveCount(0);
  await tabs(page).nth(2).tap();
  await expect(nav(page).locator('.active')).toHaveText('Plan');
  // The existing global reduced-motion rule leaves 0.01ms CSS transitions.
  expect(await nav(page).evaluate(el => el.getAnimations({ subtree: true })
    .every(animation => animation.effect.getTiming().duration < 1))).toBe(true);
  await page.locator('#bpQuickAdd').tap();
  await expect(page.locator('#bpQuickAddMenu')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('[data-bp-quick-kind="task"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#bpQuickAdd')).toBeFocused();
});
