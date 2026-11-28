const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function dragToday(page, release) {
  return page.locator('#today .view-header h1').evaluate((target, release) => {
    const rect = target.getBoundingClientRect();
    const touch = dx => ({ identifier: 4, clientX: rect.left + 90 + dx, clientY: rect.top + 20 });
    const dispatch = (type, point, active) => {
      // Headless WebKit does not expose a constructible Touch object.
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        touches: { value: active ? [point] : [] }, changedTouches: { value: [point] }
      });
      target.dispatchEvent(event);
    };
    dispatch('touchstart', touch(0), true);
    dispatch('touchmove', touch(-55), true);
    if (!release) return;

    const pane = document.querySelector('.v94-live-source');
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    let reads = 0;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { ...width, get() {
      if (this === pane) reads++;
      return width.get.call(this);
    } });
    try {
      // Release travels farther than the queued, unpainted move.
      dispatch('touchend', touch(-145), false);
      const animation = pane.getAnimations().find(a => a.effect.getKeyframes()[0].transform);
      const first = animation?.effect.getKeyframes()[0].transform;
      return { releaseX: first ? new DOMMatrix(first).m41 : null, reads };
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
    }
  }, release);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
});

test('swipe settles from the release point without a synchronous pane width read', async ({ page }) => {
  expect(await dragToday(page, true)).toEqual({ releaseX: -145, reads: 0 });
  await expect(page.locator('#week')).toHaveClass(/active/);
  await expect(page.locator('.v94-live-pane')).toHaveCount(0);
  await expect(page.locator('#week')).not.toHaveAttribute('inert', '');
});

test('keyboard navigation cancels an in-flight pane and preserves other inline styles', async ({ page }) => {
  await page.locator('[data-tab="brainstorm"]').focus();
  await dragToday(page, false);
  await expect(page.locator('.v94-live-pane')).toHaveCount(2);
  await page.locator('#today').evaluate(view => view.style.setProperty('--test-style', '42px'));
  await page.keyboard.press('Enter');
  await expect(page.locator('#brainstorm')).toHaveClass(/active/);
  await expect(page.locator('.v94-live-pane')).toHaveCount(0);
  expect(await page.locator('#today').evaluate(view => view.style.getPropertyValue('--test-style'))).toBe('42px');
});

test('enabling Reduce Motion during a drag releases both panes', async ({ page }) => {
  await dragToday(page, false);
  await expect(page.locator('.v94-live-pane')).toHaveCount(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.v94-live-pane')).toHaveCount(0);
  await expect(page.locator('#today')).toHaveClass(/active/);
});

test('Week shows the original ordered preview and includes overflow in day details', async ({ page }) => {
  await page.locator('[data-tab="week"]').click();
  const date = await page.evaluate(() => {
    const date = iso(selectedWeek);
    state.tasks = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1, title: 'Fluid task ' + (i + 1), done: i === 1, dueDate: date,
      scheduledDate: i < 3 ? date : '', scheduledTime: ['10:00', '09:00', '08:00'][i] || ''
    }));
    renderCalendarGrid();
    return date;
  });
  const day = page.locator(`#weekGrid [data-week-event-date="${date}"]`);
  await expect(day.locator('.bp-cal-task-title')).toHaveText([3, 1, 2, 4, 5, 6, 7].map(i => 'Fluid task ' + i));
  await day.getByRole('button', { name: 'Show all tasks and events for ' + date }).click();
  await expect(page.locator('#bpDayContent .bp-day-task')).toHaveCount(10);
  await expect(page.locator('#bpDayContent').getByRole('button', { name: 'Fluid task 10' })).toBeVisible();
});

test('shared sheets respect theme and Reduce Motion while retaining keyboard dismissal', async ({ page }) => {
  await page.locator('[data-tab="week"]').click();
  await page.evaluate(() => {
    state.appearance = 'dark';
    state.secondary = '#8264b4';
    applyTheme();
  });
  const inspect = locator => locator.evaluate(el => {
    const css = getComputedStyle(el);
    return [css.animationName, css.animationDuration, css.animationTimingFunction,
      css.borderTopLeftRadius, css.boxShadow, css.backgroundColor];
  });
  const add = page.locator('#addWeekEvent');
  await add.click();
  const event = page.locator('#v87EventBack .v87-event-sheet');
  const eventStyle = await inspect(event);
  await expect(event).toHaveCSS('animation-name', 'blueprint-sheet-arrive');
  await page.keyboard.press('Escape');
  await expect(add).toBeFocused();

  await page.evaluate(() => { BlueprintSheet.name('Test name'); });
  const dialog = page.locator('#bpSheet');
  expect(await inspect(dialog)).toEqual(eventStyle);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dialog).toHaveCSS('animation-name', 'none');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
  await add.click();
  await expect(event).toHaveCSS('animation-name', 'none');
});

test('an open shared dialog owns touch gestures', async ({ page }) => {
  await page.evaluate(() => { BlueprintSheet.name('Test name'); });
  await expect(page.locator('#bpSheet')).toBeVisible();
  await dragToday(page, false);
  await expect(page.locator('.v94-live-pane')).toHaveCount(0);
  await expect(page.locator('#today')).toHaveClass(/active/);
});
