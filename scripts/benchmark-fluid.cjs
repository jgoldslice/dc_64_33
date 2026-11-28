const { chromium } = require('@playwright/test');

const viewports = [
  { width: 390, height: 844 },
  { width: 834, height: 1194 }
];

function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = p => Number(sorted[Math.ceil(sorted.length * p) - 1].toFixed(3));
  return { p50: percentile(.5), p95: percentile(.95) };
}

async function measure(browser, url, viewport) {
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    const origin = new URL(url).origin;
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(url);
    await page.waitForFunction(() => window.__blueprintMotionDebug && document.querySelector('#openingOverlay').hidden);
    const samples = await page.evaluate(async () => {
      const nextFrame = () => new Promise(requestAnimationFrame);
      const swipes = [];
      const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
      for (let i = 0; i < 25; i++) {
        const from = i % 2 ? 'week' : 'today';
        const to = i % 2 ? 'today' : 'week';
        const target = document.querySelector('#' + from + ' .view-header h1');
        const bounds = target.getBoundingClientRect();
        const x = bounds.left + Math.min(85, bounds.width / 2), y = bounds.top + bounds.height / 2;
        const touch = dx => new Touch({ identifier: 1, target, clientX: x + dx, clientY: y });
        const start = touch(0), end = touch(i % 2 ? 135 : -135);
        const send = (type, touches, changedTouches) => target.dispatchEvent(new TouchEvent(type, {
          bubbles: true, cancelable: true, touches, changedTouches
        }));
        await nextFrame();
        send('touchstart', [start], [start]);
        send('touchmove', [end], [end]);
        let widthReads = 0;
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { ...width, get() {
          if (this.classList.contains('v94-live-pane')) widthReads++;
          return width.get.call(this);
        } });
        const release = performance.now();
        let releaseMs;
        try {
          send('touchend', [], [end]);
          releaseMs = performance.now() - release;
        } finally {
          Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
        }
        const frameIntervals = [];
        let lastFrame = await nextFrame();
        while (document.querySelector('.v94-live-pane') && performance.now() - release < 1000) {
          const stamp = await nextFrame();
          frameIntervals.push(stamp - lastFrame);
          lastFrame = stamp;
        }
        if (document.querySelector('.view.active').id !== to || document.querySelector('.v94-live-pane')) {
          throw Error(`Swipe ${i + 1} failed to settle on ${to}`);
        }
        if (i >= 5) swipes.push({ widthReads, releaseMs, frameIntervals });
      }

      const date = '2026-11-25';
      const originalTasks = state.tasks;
      const calendar = [];
      try {
        state.tasks = Array.from({ length: 500 }, (_, i) => ({
          id: i, title: 'Synthetic calendar task ' + i, done: i % 5 === 0,
          scheduledDate: i % 2 ? date : '', scheduledTime: i % 2 ? '09:00' : '', dueDate: date
        }));
        for (let sample = 0; sample < 25; sample++) {
          const start = performance.now();
          for (let run = 0; run < 20; run++) dayLines(date);
          if (sample >= 5) calendar.push((performance.now() - start) / 20);
        }
      } finally {
        state.tasks = originalTasks;
      }
      return { swipes, calendar };
    });
    return {
      viewport, swipes: samples.swipes.length,
      releaseHandlerMs: summarize(samples.swipes.map(s => s.releaseMs)),
      livePaneWidthReadsAtRelease: samples.swipes.reduce((sum, s) => sum + s.widthReads, 0),
      headlessFrameIntervalMs: summarize(samples.swipes.flatMap(s => s.frameIntervals)),
      calendarMarkupMsPerCall: summarize(samples.calendar)
    };
  } finally {
    await page.close();
  }
}

async function main() {
  const urls = process.argv.slice(2);
  if (!urls.length) throw Error('Pass one or more Blueprint preview URLs.');
  const browser = await chromium.launch();
  try {
    for (const url of urls) {
      const results = [];
      for (const viewport of viewports) results.push(await measure(browser, url, viewport));
      console.log(JSON.stringify({ url, chromium: browser.version(), results }, null, 2));
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
