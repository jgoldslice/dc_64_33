const {test, expect} = require('@playwright/test');

const future = '2032-06-10T19:20';

async function mockReminders(page) {
  await page.addInitScript(() => {
    const nextTap = sessionStorage.getItem('fixtureNextTap');
    if (nextTap) {
      sessionStorage.removeItem('fixtureNextTap');
      sessionStorage.setItem('fixtureTap', nextTap);
    }
    const pending = new Map();
    const ios = window.reminderFixture = {
      permission: sessionStorage.getItem('fixturePermission') || 'notDetermined',
      enabled: sessionStorage.getItem('fixtureEnabled') === 'true',
      prompts: 0,
      pending
    };
    window.Capacitor = {
      getPlatform: () => 'ios',
      isPluginAvailable: name => name === 'BlueprintReminders',
      async nativePromise(name, operation, options) {
        if (name !== 'BlueprintReminders') throw Error('Unexpected plugin');
        if (operation === 'enable') {
          if (options.source === 'device' || sessionStorage.getItem('fixtureEnabled') === null) {
            ios.enabled = true;
            sessionStorage.setItem('fixtureEnabled', 'true');
          }
          if (ios.enabled && ios.permission === 'notDetermined') {
            ios.prompts++;
            ios.permission = 'denied';
            sessionStorage.setItem('fixturePermission', ios.permission);
          }
        } else if (operation === 'disable') {
          ios.enabled = false;
          sessionStorage.setItem('fixtureEnabled', 'false');
        } else if (operation === 'pendingTap') {
          return JSON.parse(sessionStorage.getItem('fixtureTap') || '{}');
        } else if (operation === 'ackTap') {
          if (JSON.parse(sessionStorage.getItem('fixtureTap') || '{}').token === options.token)
            sessionStorage.removeItem('fixtureTap');
        } else if (operation === 'openSettings') {
          ios.permission = 'authorized';
          sessionStorage.setItem('fixturePermission', ios.permission);
          window.dispatchEvent(new Event('focus'));
        } else if (operation === 'reconcile') {
          pending.clear();
          if (ios.enabled && ios.permission === 'authorized') {
            for (const request of options.requests) pending.set(request.id, request);
          }
          return {enabled: ios.enabled, permission: ios.permission, next: [...pending.values()][0]?.next};
        }
      }
    };
  });
}

test('task reminder is independent of the deadline and can be edited, completed, cleared, and deleted', async ({page}) => {
  await mockReminders(page);
  await page.goto('/');
  await page.evaluate(() => openModal('task'));
  const modal = page.locator('#modalForm');
  await modal.getByLabel('Title', {exact: true}).fill('Disposable homework');
  await modal.getByLabel('Deadline', {exact: true}).fill('2032-06-11');
  await modal.getByLabel('Reminder date and time (optional)').fill(future);
  await expect(modal.getByRole('status')).toContainText('Next alert time');
  await modal.getByRole('button', {name: 'Save', exact: true}).click();
  const id = await page.evaluate(() => state.tasks.find(t => t.title === 'Disposable homework').id);
  await expect.poll(() => page.evaluate(() => reminderFixture.prompts)).toBe(1);
  await expect.poll(() => page.evaluate(() => reminderFixture.pending.size)).toBe(0);
  await page.evaluate(() => tab('customize'));
  await expect(page.locator('#blueprint-reminder-status')).toContainText('Allow Blueprint notifications');
  await page.getByRole('button', {name: 'Open iOS notification settings'}).click();
  const requests = () => page.evaluate(() => [...reminderFixture.pending.values()]);
  await expect.poll(async () => (await requests()).length).toBe(1);
  const [original] = await requests();
  expect(original.date).toBe('2032-06-10');
  await page.evaluate(id => openModal('task', id), id);
  await modal.getByLabel('Reminder date and time (optional)').fill('2032-06-09T18:45');
  await modal.getByRole('button', {name: 'Save', exact: true}).click();
  await expect.poll(async () => (await requests()).map(row => [row.id, row.date, row.time]))
    .toEqual([[original.id, '2032-06-09', '18:45']]);
  await page.reload();
  await expect.poll(async () => (await requests()).map(row => row.id)).toEqual([original.id]);
  await page.evaluate(id => {
    setTaskCompletion(state.tasks.find(t => t.id === id), true);
    save(true);
  }, id);
  await expect.poll(requests).toEqual([]);
  await page.evaluate(id => {
    setTaskCompletion(state.tasks.find(t => t.id === id), false);
    save(true);
    openModal('task', id);
  }, id);
  await modal.getByRole('button', {name: 'Clear reminder'}).click();
  await modal.getByRole('button', {name: 'Save', exact: true}).click();
  await expect.poll(requests).toEqual([]);
  await page.evaluate(id => {
    state.tasks.find(t => t.id === id).reminderAt = '2032-06-09T18:45';
    save(true);
  }, id);
  await expect.poll(async () => (await requests()).length).toBe(1);
  await page.evaluate(id => {
    state.tasks = state.tasks.filter(t => t.id !== id);
    save(true);
  }, id);
  await expect.poll(requests).toEqual([]);
});

test('habit and weekly settings reconcile, and cold and delayed taps open the exact destinations', async ({page}) => {
  await mockReminders(page);
  await page.goto('/');
  await page.evaluate(() => {
    sessionStorage.setItem('fixtureEnabled', 'true');
    sessionStorage.setItem('fixturePermission', 'authorized');
    openModal('habit');
  });
  await page.reload();
  await page.evaluate(() => openModal('habit'));
  const modal = page.locator('#modalForm');
  await modal.getByLabel('Title', {exact: true}).fill('Disposable pushups');
  for (const day of [0, 2, 4, 6]) await modal.locator('[name="schedule"][value="' + day + '"]').uncheck();
  await modal.getByLabel('Remind me at (optional)').fill('07:00');
  await modal.getByRole('button', {name: 'Save', exact: true}).click();
  const weekdays = () => page.evaluate(() => [...reminderFixture.pending.values()]
    .filter(row => row.kind === 'habit').map(row => row.weekday).sort());
  await expect.poll(weekdays).toEqual([2, 4, 6]);
  const id = await page.evaluate(() => String(state.habits.find(h => h.title === 'Disposable pushups').id));
  await page.evaluate(id => openModal('habit', id), id);
  await modal.locator('[name="schedule"][value="1"]').uncheck();
  await modal.getByRole('button', {name: 'Save', exact: true}).click();
  await expect.poll(weekdays).toEqual([4, 6]);
  await page.evaluate(() => tab('customize'));
  const week = page.locator('#blueprint-reminder-week');
  await week.getByLabel('Remind me to design next week').check();
  await week.getByLabel('Weekday').selectOption('0');
  await week.getByLabel('Time', {exact: true}).fill('18:00');
  await week.getByRole('button', {name: 'Save weekly reminder'}).click();
  await expect.poll(() => page.evaluate(() => [...reminderFixture.pending.values()].some(r => r.kind === 'week' && r.weekday === 1))).toBe(true);
  await page.getByLabel('Alerts on this device').uncheck();
  await expect.poll(() => page.evaluate(() => reminderFixture.pending.size)).toBe(0);
  await page.reload();
  await page.evaluate(() => tab('customize'));
  await expect(page.getByLabel('Alerts on this device')).not.toBeChecked();
  await page.getByLabel('Alerts on this device').check();
  await expect.poll(weekdays).toEqual([4, 6]);

  await page.evaluate(id => {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() - 3 + 7) % 7 || 7));
    // A delayed checkoff must be for a date on which the habit already existed.
    state.habits.find(habit => String(habit.id) === id).createdOn = iso(date);
    state.tasks.push({id: 'tap-target', title: 'Exact task', done: false, reminderAt: '2032-06-10T19:20'});
    if (!save(true)) throw Error('Cold launch fixture save failed');
    sessionStorage.setItem('fixtureNextTap', JSON.stringify({token: 'cold', kind: 'task', itemId: 'tap-target'}));
  }, id);
  await page.reload();
  await expect(modal.getByLabel('Title', {exact: true})).toHaveValue('Exact task');
  const habitDay = await page.evaluate(id => {
    const date = state.habits.find(habit => String(habit.id) === id).createdOn;
    sessionStorage.setItem('fixtureTap', JSON.stringify({token: 'habit', kind: 'habit', itemId: id, date}));
    window.dispatchEvent(new Event('blueprintReminderTap'));
    return date;
  }, id);
  await expect(modal.getByLabel('Title', {exact: true})).toHaveValue('Exact task');
  await modal.getByRole('button', {name: 'Cancel'}).click();
  const checkoff = page.locator('#habitsTracker [data-habit-check="' + id + '"][data-date="' + habitDay + '"]');
  await expect(checkoff).toBeFocused();
  await page.evaluate(() => {
    tab('week');
    BlueprintWeekly.open();
    document.querySelector('[data-wb-next]').click();
    BlueprintWeekly.close();
    sessionStorage.setItem('fixtureNextTap', JSON.stringify({token: 'week', kind: 'week'}));
  });
  const draft = await page.evaluate(() => BlueprintWeekly.getDraft());
  await page.reload();
  await expect(page.locator('#wbOverlay')).toBeVisible();
  expect(await page.evaluate(() => BlueprintWeekly.getDraft().weekStart)).toBe(draft.weekStart);
  expect(await page.evaluate(() => BlueprintWeekly.getDraft().step)).toBe(draft.step);
});
