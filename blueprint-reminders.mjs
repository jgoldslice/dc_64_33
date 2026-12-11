const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const taskPattern = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d)$/;
const prefix = 'blueprint.reminder.';
const weekdays = list => [...new Set((list ?? [0, 1, 2, 3, 4, 5, 6])
  .filter(day => Number.isInteger(day) && day >= 0 && day <= 6))];

export function localTaskDate(value) {
  const match = typeof value === 'string' && taskPattern.exec(value);
  if (!match) return null;
  const date = new Date(value);
  const [year, month, day, hour, minute] = value.split(/[-T:]/).map(Number);
  return date.getFullYear() === year && date.getMonth() + 1 === month && date.getDate() === day &&
    date.getHours() === hour && date.getMinutes() === minute ? date : null;
}

export function nextWeekday(day, time, now) {
  const [hour, minute] = time.split(':').map(Number);
  const offset = (day - now.getDay() + 7) % 7;
  const candidate = new Date(now);
  // Move by calendar dates through DST. Skip a nonexistent wall-clock time.
  for (const week of [0, 7, 14]) {
    candidate.setTime(now.getTime());
    candidate.setDate(now.getDate() + offset + week);
    candidate.setHours(hour, minute, 0, 0);
    if (candidate > now && candidate.getHours() === hour && candidate.getMinutes() === minute) {
      return candidate;
    }
  }
  return null;
}

export function reminderRequests(planner, now = new Date()) {
  const requests = new Map();
  function weekly(kind, itemId, title, day, time) {
    if (!Number.isInteger(day) || day < 0 || day > 6 || !timePattern.test(time || '')) return;
    const next = nextWeekday(day, time, now);
    if (!next) return;
    const id = prefix + kind + '.' + encodeURIComponent(itemId) + '.' + day;
    requests.set(id, {id, kind, itemId, title, weekday: day + 1, time, next: +next});
  }
  for (const habit of Array.isArray(planner.habits) ? planner.habits : []) {
    if (habit?.id == null || !timePattern.test(habit.reminderTime || '')) continue;
    for (const day of weekdays(Array.isArray(habit.schedule) ? habit.schedule : undefined)) {
      weekly('habit', String(habit.id), habit.title, day, habit.reminderTime);
    }
  }
  for (const task of Array.isArray(planner.tasks) ? planner.tasks : []) {
    if (task?.id == null || task.done) continue;
    const next = localTaskDate(task.reminderAt);
    if (!next || next <= now) continue;
    const itemId = String(task.id);
    const id = prefix + 'task.' + encodeURIComponent(itemId);
    const [, date, time] = taskPattern.exec(task.reminderAt);
    requests.set(id, {id, kind: 'task', itemId, title: task.title, date, time, next: +next});
  }
  const week = planner.designWeekReminder;
  if (week) weekly('week', '', 'Design Next Week', week.weekday, week.time);
  return [...requests.values()].sort((a, b) => a.next - b.next || a.id.localeCompare(b.id));
}

export function routeReminderTap(tap, planner, navigation, today) {
  if (tap?.kind === 'week') {
    navigation.week();
    return true;
  }
  if (tap?.kind === 'task' && typeof tap.itemId === 'string' &&
    planner.tasks.some(task => String(task.id) === tap.itemId)) {
    navigation.task(tap.itemId);
    return true;
  }
  if (tap?.kind === 'habit' && typeof tap.itemId === 'string') {
    const habit = planner.habits.find(item => String(item.id) === tap.itemId);
    if (!habit) return false;
    const date = localTaskDate(tap.date + 'T12:00');
    const day = date && weekdays(Array.isArray(habit.schedule) ? habit.schedule : undefined).includes(date.getDay())
      ? tap.date : today;
    navigation.habit(tap.itemId, day);
    return true;
  }
  return false;
}

// One bridge operation at a time. Each queued refresh reads the most recent committed planner.
export function reminderController({call, planner, navigate, now = () => new Date(), report = () => {}}) {
  let queue = Promise.resolve();
  let pendingRefresh;
  function enqueue(operation) {
    const run = queue.then(operation);
    queue = run.catch(() => {});
    return run;
  }
  async function refresh() {
    const tap = await call('pendingTap');
    if (tap?.token && navigate(tap)) await call('ackTap', {token: tap.token});
    const status = await call('reconcile', {requests: reminderRequests(planner(), now())});
    report(status);
    return status;
  }
  return {
    refresh() {
      if (!pendingRefresh) {
        pendingRefresh = enqueue(() => {
          pendingRefresh = null;
          return refresh();
        });
      }
      return pendingRefresh;
    },
    enable(source) {
      return enqueue(async () => {
        await call('enable', {source});
        return refresh();
      });
    },
    disable() {
      return enqueue(async () => {
        await call('disable');
        return refresh();
      });
    }
  };
}

function install() {
  const pane = document.getElementById('blueprint-reminder-settings');
  const form = document.getElementById('blueprint-reminder-week');
  const device = document.getElementById('blueprint-reminder-device');
  const settings = document.getElementById('blueprint-reminder-system');
  const statusText = document.getElementById('blueprint-reminder-status');
  const caps = window.Capacitor;
  const native = caps?.getPlatform?.() === 'ios' && caps?.isPluginAvailable?.('BlueprintReminders');
  const fromState = () => {
    // Only schedule data that has been successfully loaded or committed.
    if (canvasLoadError) return null;
    return canvasLastManifest ? JSON.parse(canvasLastManifest) : state;
  };
  const display = date => new Intl.DateTimeFormat(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  }).format(date);
  const fail = error => {
    statusText.textContent = 'Reminder delivery could not be updated. Reopen Blueprint to retry.';
    console.warn('Blueprint reminders:', error);
  };
  let report;
  function openHabit(id, date) {
    if (date === localToday()) tab('today');
    else {
      selectedWeek = startOfWeek(localTaskDate(date + 'T12:00'));
      render('habits');
      planTab('habits');
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const view = date === localToday() ? '#todayHabits' : '#habitsTracker';
      const check = [...document.querySelectorAll(view + ' [data-habit-check]')]
        .find(input => input.dataset.habitCheck === id && input.dataset.date === date);
      if (!check) {
        jumpToPlan('habits', id, 'habit');
        return;
      }
      check.scrollIntoView({block: 'center', behavior: 'instant'});
      check.focus({preventScroll: true});
    }));
  }
  const editing = '#modalBack.open,#wbOverlay:not([hidden]),#bpSheet[open],#v928FocusBar:not([hidden])';
  const navigate = tap => {
    // Let someone finish an open edit before routing. The native tap stays queued.
    if (document.hidden || document.querySelector(editing)) return false;
    if (!routeReminderTap(tap, state, {
      task(id) { planTab('tasks'); openModal('task', id); },
      habit: openHabit,
      week() { tab('week'); window.BlueprintWeekly.open(); }
    }, localToday())) window.BlueprintSheet.toast('This reminder’s item is no longer in your planner.');
    return true;
  };
  const controller = native ? reminderController({
    call: (method, options = {}) => caps.nativePromise('BlueprintReminders', method, options),
    planner: fromState, navigate,
    report(result) {
      report = result;
      updateDeviceStatus();
    }
  }) : null;

  function updateDeviceStatus() {
    if (!native) {
      statusText.textContent = 'Alerts are delivered by the Blueprint app on iPhone and iPad.';
      return;
    }
    if (!report) return;
    if (!device.disabled) device.checked = report.enabled;
    settings.hidden = !report.enabled || !['denied', 'quiet'].includes(report.permission);
    statusText.textContent = !report.enabled ? 'Alerts are off on this device.' :
      report.permission === 'denied' ? 'Allow Blueprint notifications in iOS Settings.' :
      report.permission === 'quiet' ? 'Turn on alerts in iOS Settings to see reminder banners.' :
      report.permission !== 'authorized' ? 'Enable Blueprint notifications on this device.' :
      report.failed ? 'Some alerts could not be scheduled. Reopen Blueprint to retry.' :
      report.limited ? (report.next ? 'Next scheduled alert ' + display(report.next) + '. ' : '') +
        'Some alerts are waiting for space on this device.' :
      report.next ? 'Next scheduled alert ' + display(report.next) : 'No upcoming alerts on this device.';
  }
  function refresh() {
    // Leave the native schedule alone when local planner loading failed.
    if (native && !canvasLoadError) controller.refresh().catch(fail);
  }
  function enabledReminder() {
    if (!native || canvasLoadError) return;
    controller.enable('reminder').catch(fail);
  }
  function preview(container) {
    const field = container.querySelector('[data-bp-reminder-field]');
    if (!field) return;
    const input = field.querySelector('input');
    const output = field.querySelector('small');
    const clear = field.querySelector('button');
    const kind = field.dataset.bpReminderField;
    clear.hidden = output.hidden = !input.value;
    input.setCustomValidity(kind === 'task' && input.value && !localTaskDate(input.value)
      ? 'Choose a date and time that exists in your local time zone.' : '');
    if (!input.value) { output.textContent = ''; return; }
    const schedule = [...container.querySelectorAll('[name="schedule"]:checked')].map(day => Number(day.value));
    const planner = kind === 'task' ? {tasks: [{id: 1, reminderAt: input.value, done: field.dataset.done === 'true'}]} :
      {habits: [{id: 1, reminderTime: input.value, schedule}]};
    const next = reminderRequests(planner)[0]?.next;
    output.textContent = next ? 'Next alert time ' + display(next) :
      kind === 'habit' ? 'Select a repeat day to schedule an alert.' :
      field.dataset.done === 'true' ? 'Completed tasks have no scheduled alert.' : 'Choose a future time for an alert.';
  }
  function bindFields(container) {
    if (!container.querySelector('[data-bp-reminder-field]')) return;
    preview(container);
    container.addEventListener('input', () => preview(container));
    container.addEventListener('click', event => {
      const button = event.target.closest('[data-bp-reminder-clear]');
      if (!button) return;
      const input = button.parentElement.querySelector('input');
      input.value = '';
      input.dispatchEvent(new Event('input', {bubbles: true}));
      input.focus();
    });
  }
  // Bind the persistent main form once. Weekly draft forms each have a new container.
  let mainBound = false;
  window.BlueprintReminders = {
    fields(kind, item) {
      if (kind !== 'task' && kind !== 'habit') return '';
      const task = kind === 'task';
      const raw = task ? item?.reminderAt : item?.reminderTime;
      const value = (task ? localTaskDate(raw) : timePattern.test(raw || '')) ? raw : '';
      return '<div class="stack" data-bp-reminder-field="' + kind + '" data-done="' + !!item?.done + '">' +
        '<label>' + (task ? 'Reminder date and time (optional)' : 'Remind me at (optional)') +
        '<input aria-describedby="bpReminderPreview-' + kind + '" name="' + (task ? 'reminderAt' : 'reminderTime') +
        '" type="' + (task ? 'datetime-local' : 'time') + '" value="' + value + '"></label>' +
        '<small class="muted" role="status" hidden id="bpReminderPreview-' + kind + '"></small>' +
        '<button type="button" class="text-button" data-bp-reminder-clear hidden>Clear reminder</button></div>';
    },
    mount(container) {
      if (container.id === 'modalFields') {
        if (mainBound) { preview(container); return; }
        if (!container.querySelector('[data-bp-reminder-field]')) return;
        mainBound = true;
      }
      bindFields(container);
    },
    enabledReminder
  };
  function updateWeekPreview() {
    const enabled = form.elements.weekReminderEnabled.checked;
    form.elements.weekday.disabled = !enabled;
    form.elements.time.disabled = !enabled;
    const request = enabled && reminderRequests({
      designWeekReminder: {weekday: Number(form.elements.weekday.value), time: form.elements.time.value}
    })[0];
    form.querySelector('small').textContent = request ? 'Next alert time ' + display(request.next) : '';
  }
  function readWeek() {
    const week = state.designWeekReminder;
    const enabled = !!week && days[week.weekday] != null && timePattern.test(week.time || '');
    form.elements.weekReminderEnabled.checked = enabled;
    form.elements.weekday.value = enabled ? week.weekday : 0;
    form.elements.time.value = enabled ? week.time : '18:00';
    updateWeekPreview();
  }
  form.elements.weekday.replaceChildren(...days.map((name, day) => new Option(name, day)));
  readWeek();
  form.addEventListener('input', () => {
    form.dataset.dirty = 'true';
    updateWeekPreview();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const previous = state.designWeekReminder;
    const enabled = form.elements.weekReminderEnabled.checked;
    if (enabled) state.designWeekReminder = {
      weekday: Number(form.elements.weekday.value), time: form.elements.time.value
    };
    else delete state.designWeekReminder;
    if (!save(true)) {
      if (previous === undefined) delete state.designWeekReminder;
      else state.designWeekReminder = previous;
      return;
    }
    delete form.dataset.dirty;
    readWeek();
    if (enabled) enabledReminder();
  });
  pane.querySelector('[data-bp-reminder-device-row]').hidden = !native;
  updateDeviceStatus();
  device.addEventListener('change', async () => {
    device.disabled = true;
    try {
      if (device.checked) await controller.enable('device');
      else await controller.disable();
    } catch (error) {
      device.checked = !!report?.enabled;
      fail(error);
    } finally {
      device.disabled = false;
      if (report) device.checked = report.enabled;
    }
  });
  settings.addEventListener('click', () => caps.nativePromise('BlueprintReminders', 'openSettings', {}).catch(fail));
  window.addEventListener('blueprint:planner-saved', () => {
    if (!form.dataset.dirty) readWeek();
    refresh();
  });
  window.addEventListener('blueprintReminderTap', refresh);
  window.addEventListener('blueprint:sheet-change', () => { if (!document.querySelector('#bpSheet[open]')) refresh(); });
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  if (native) {
    // Retry a deferred tap when the edit or planner sheet closes.
    const observer = new MutationObserver(() => {
      if (!document.querySelector(editing)) refresh();
    });
    observer.observe(document.getElementById('modalBack'), {attributes: true, attributeFilter: ['class']});
    for (const id of ['wbOverlay', 'v928FocusBar']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {attributes: true, attributeFilter: ['hidden']});
    }
  }
  refresh();
}

if (typeof document !== 'undefined') install();
