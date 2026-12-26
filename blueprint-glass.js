'use strict';

(() => {
  const root = document.documentElement;
  const { platform, maxTouchPoints, userAgent } = navigator;
  // iPadOS can send a desktop Mac user agent, including in its native web view.
  const isIPad = /iPad/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  root.classList.toggle('bp-ipad-workspace', isIPad);
  const wide = window.matchMedia('(min-width: 740px) and (min-height: 600px)');
  const solid = window.matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
  const storageKey = 'blueprint-tab-bar-opacity';
  let savedOpacity = null;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lens = null;
  let landing = null;

  function resetMotion() {
    lens?.remove();
    landing?.cancel();
    landing = null;
  }

  function dockButton(name) {
    const selector = name === 'customize' ? '#paletteLauncher' : `[data-tab="${name}"]`;
    return document.querySelector('.bottom-nav > ' + selector);
  }

  // Sample geometry once, before moving the live panes. During a drag the
  // existing navigation loop supplies the fraction, including reversals.
  function track(from, to) {
    const source = dockButton(from);
    const target = dockButton(to);
    if (root.hasAttribute("data-duo") || !root.classList.contains('bp-glass-tabs') || reduced.matches || solid.matches ||
        !source || !target || !target.animate) {
      resetMotion();
      return;
    }
    const bar = target.parentElement;
    const bounds = bar.getBoundingClientRect();
    // A second tap picks up the lens wherever the first animation got to.
    const start = (lens?.node || source).getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const left = end.left - bounds.left - bar.clientLeft;
    const top = end.top - bounds.top - bar.clientTop;
    resetMotion();
    if (!start.width || !end.width) return;

    const node = document.createElement('i');
    node.className = 'bp-glass-lens';
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, {
      left: left + 'px',
      top: top + 'px',
      width: end.width + 'px',
      height: end.height + 'px'
    });
    const dx = start.left + start.width / 2 - end.left - end.width / 2;
    const transform = progress => {
      const distance = dx * (1 - progress);
      const stretch = .15 * Math.sin(progress * Math.PI);
      const width = 1 + (start.width / end.width - 1) * (1 - progress) + stretch;
      return `translate3d(${distance}px,0,0) scale(${width},${1 - stretch * .28})`;
    };
    let animation;
    const current = {
      node,
      paint(progress) { node.style.transform = transform(progress); },
      settle(commit, duration, easing) {
        if (lens !== current) return;
        animation = node.animate([
          { transform: node.style.transform },
          { transform: transform(commit ? 1 : 0) }
        ], { duration, easing, fill: 'both' });
      },
      glide() {
        animation = node.animate([0, .5, 1].map(progress => ({ transform: transform(progress) })),
          { duration: 285, easing: 'cubic-bezier(.24,.78,.22,1.08)', fill: 'both' });
        animation.onfinish = current.remove;
      },
      remove() {
        if (lens !== current) return;
        animation?.cancel();
        node.remove();
        bar.classList.remove('bp-tracking');
        lens = null;
      }
    };
    lens = current;
    current.paint(0);
    bar.classList.add('bp-tracking');
    bar.append(node);
    return current;
  }

  function select(from, to, swiped) {
    if (!swiped) track(from, to)?.glide();
    const icon = dockButton(to)?.querySelector('svg');
    if (!icon?.animate || reduced.matches || solid.matches || !root.classList.contains('bp-glass-tabs')) return;
    landing?.cancel();
    landing = icon.animate([
      { transform: 'scale(.92)' },
      { transform: 'translateY(-2px) scale(1.13)', offset: .38 },
      { transform: 'translateY(.4px) scale(.98)', offset: .74 },
      { transform: 'none' }
    ], { duration: 320, easing: 'ease-out' });
  }

  window.BlueprintGlass = { track, select };
  reduced.addEventListener('change', resetMotion);
  solid.addEventListener('change', resetMotion);
  window.addEventListener('resize', resetMotion, { passive: true });
  window.addEventListener('pagehide', resetMotion);

  function updateNavigationLayout() {
    root.classList.toggle('bp-glass-tabs', isIPad || !wide.matches || root.hasAttribute("data-duo"));
  }

  function applyOpacity(value) {
    root.style.setProperty('--bp-glass-opacity', `${value}%`);
  }

  try {
    const saved = localStorage.getItem(storageKey);
    if (/^(?:100|[0-9]{1,2})$/.test(saved ?? '')) savedOpacity = Number(saved);
  } catch {}
  if (savedOpacity !== null) applyOpacity(savedOpacity);

  updateNavigationLayout();
  wide.addEventListener('change', updateNavigationLayout);

  document.addEventListener('DOMContentLoaded', () => {
    if (!isIPad) {
      const palette = document.getElementById('paletteLauncher');
      palette.querySelector('span')?.remove();
      document.querySelector('.app-header').prepend(palette);
    }

    // The bottom bar and side dock have independent label preferences.
    const tabLabels=document.createElement('button');
    tabLabels.id='bpTabLabels';
    tabLabels.type='button';
    tabLabels.className='bp-switch';
    tabLabels.setAttribute('role','switch');
    tabLabels.textContent='Show tab bar labels';
    document.getElementById('duoLabels').before(tabLabels);
    const labelKey='blueprint-tab-labels';
    for(const tab of document.querySelectorAll('.bottom-nav [data-tab]')){
      if(!tab.hasAttribute('aria-label'))tab.setAttribute('aria-label',tab.textContent.trim());
    }
    function showLabels(show){
      root.toggleAttribute('data-icons-only',!show);
      tabLabels.setAttribute('aria-checked',String(show));
    }
    let visible=true;
    try{visible=localStorage.getItem(labelKey)!=='false'}catch{}
    showLabels(visible);
    tabLabels.onclick=()=>{
      const show=root.hasAttribute('data-icons-only');
      showLabels(show);
      try{localStorage.setItem(labelKey,String(show))}catch{}
    };

    const slider = document.getElementById('bpGlassOpacity');
    const valueLabel = document.getElementById('bpGlassOpacityValue');
    const notice = document.getElementById('bpGlassOpacityNotice');
    if (!slider || !valueLabel || !notice) return;

    function previewOpacity() {
      applyOpacity(slider.value);
      valueLabel.value = `${slider.value}%`;
      slider.setAttribute('aria-valuetext', valueLabel.value);
    }

    function updateControl() {
      root.toggleAttribute('data-solid-cards',solid.matches);
      slider.disabled = solid.matches;
      notice.hidden = !solid.matches;
      if (solid.matches) slider.setAttribute('aria-describedby', notice.id);
      else slider.removeAttribute('aria-describedby');
    }

    if (savedOpacity !== null) slider.value = String(savedOpacity);
    previewOpacity();
    updateControl();
    solid.addEventListener('change', updateControl);
    slider.addEventListener('input', previewOpacity);
    slider.addEventListener('change', () => {
      try {
        localStorage.setItem(storageKey, slider.value);
      } catch {}
    });
  });
})();

// Keep the same navigation, forms and notebook mounted across window changes.
document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  // Some mobile WebKit views expose touch events without a coarse pointer.
  // Keep the phone and geometry checks independent of attached pointing devices.
  const touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  if (root.classList.contains('bp-ipad-workspace') || !/iPhone/.test(navigator.userAgent) || !touch) return;

  // A conventional tall phone keeps its original four-tab bar. Once a
  // roomy inner window opens, keep Duo active even in narrow split views.
  const roomy = matchMedia('(min-width: 740px) and (min-height: 500px) and (orientation: landscape)');
  const shortPhone = matchMedia('(min-width: 400px) and (min-height: 500px) and (min-aspect-ratio: 2/3) and (orientation: portrait)');
  // Keep the existing tablet/desktop portrait startup. A phone may cold-start
  // on either display. Geometry alone drives every subsequent transition.
  if (shortPhone.matches) return startDuo();
  if (!roomy.matches) {
    shortPhone.addEventListener('change',startDuo,{once:true});
    roomy.addEventListener('change', startDuo, {once:true});
    return;
  }
  startDuo();
});

function startDuo() {
  const root = document.documentElement;
  if (root.dataset.duo) return;
  const nav = document.querySelector('.bottom-nav');
  const expanded = matchMedia('(min-width: 590px) and (min-height: 500px)');
  const landscape = matchMedia('(min-width: 740px) and (orientation: landscape)');
  const active = () => document.querySelector('.view.active')?.id;
  const planner = () => ['today','week'].includes(active());
  const key = name => 'blueprint-duo-' + name;
  function read(name) {
    try { return localStorage.getItem(key(name)); } catch { return null; }
  }
  function remember(name, value) {
    try { localStorage.setItem(key(name), value); } catch {}
  }
  const picker = document.createElement('select');
  picker.id = 'duoView';
  picker.setAttribute('aria-label','Planner view for this window size');
  picker.innerHTML = '<option value="auto">Auto</option><option value="today">Today</option><option value="week">Week</option>';
  const field = document.createElement('label');
  field.className = 'duo-view-setting';
  const caption = document.createElement('span');
  field.append(caption,picker);
  document.getElementById('duoLabels').before(field);

  const palette = document.getElementById('paletteLauncher');
  const name = document.createElement('span');
  name.textContent = 'Customize';
  palette.append(name);
  palette.setAttribute('aria-label','Customize');
  palette.title = 'Customize';
  nav.append(palette);

  // Move the original controls once. The select keeps the notebook's
  // existing selection, save, page menu and native drawing listeners.
  const pageControls = document.querySelector('#v76Editor .v76-page-controls');
  const projectTools = document.querySelector('#projectWorkspace .v814-project-tools');
  if (pageControls && projectTools) projectTools.append(pageControls);

  const labels = document.getElementById('duoLabels');
  labels.hidden = false;
  function setLabels(on) {
    root.toggleAttribute('data-duo-labels',on);
    labels.setAttribute('aria-checked',String(on));
  }
  setLabels(read('labels')==='true');
  labels.onclick = () => {
    const on = !root.hasAttribute('data-duo-labels');
    setLabels(on);
    remember('labels',String(on));
  };
  // Follow the existing week grid. Keep its day sheet as the editor.
  const grid = document.getElementById('weekGrid');
  const detail = document.createElement('section');
  detail.className = 'card duo-day';
  detail.innerHTML = '<div class="card-heading"><h2></h2><button type="button" class="text-button">Open day</button></div><ul></ul>';
  grid.closest('.week-layout').append(detail);
  let selectedDay;
  function updateDay() {
    if (root.dataset.duo!=='rail') return;
    const days = [...grid.querySelectorAll('[data-week-event-date]')];
    if (!days.length) return;
    const selected = days.find(el=>el.dataset.weekEventDate===selectedDay) ||
      days.find(el=>el.dataset.weekEventDate===localToday()) || days[0];
    selectedDay = selected.dataset.weekEventDate;
    detail.querySelector('h2').textContent = new Date(selectedDay+'T12:00:00')
      .toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
    detail.querySelector('button').onclick = () => selected.click();
    const {events,scheduled,due} = weekDayItems(selectedDay);
    const rows = [];
    let projects;
    function row(item,caption) {
      const li = document.createElement('li');
      if (item.projectId && !projects) projects = new Map(state.projects.map(p=>[String(p.id),p]));
      const project = item.projectId && projects.get(String(item.projectId));
      li.textContent = [caption,item.title,project?.title].filter(Boolean).join(' · ');
      rows.push(li);
    }
    events.forEach(item=>row(item,item.time || 'Event'));
    scheduled.forEach(item=>row(item,item.done?'Done':item.dueDate===selectedDay?'Due':item.scheduledTime || 'Scheduled'));
    due.forEach(item=>row(item,item.done?'Done':'Due'));
    if (!rows.length) row({title:'No events or tasks'});
    detail.querySelector('ul').replaceChildren(...rows);
  }
  new MutationObserver(updateDay).observe(grid,{childList:true});
  grid.addEventListener('click',event=>{
    const cell = event.target.closest('[data-week-event-date]');
    if (cell) { selectedDay = cell.dataset.weekEventDate; updateDay(); }
  },true);
  const viewKey = () => expanded.matches ? 'wide' : 'small';
  const target = () => picker.value === 'auto' ? (expanded.matches?'week':'today') : picker.value;
  let pending = false;
  function adapt() {
    if (!planner()) { pending = false; return; }
    pending = [...document.querySelectorAll('dialog[open],.modal-back.open,[aria-modal="true"]')]
      .some(el => el.getClientRects().length) ||
      document.activeElement.matches('input,textarea,[contenteditable="true"]');
    if (!pending && active() !== target()) tab(target());
  }
  picker.onchange = () => { remember(viewKey(),picker.value); refresh(); };
  let lastContext;
  function refresh() {
    const context = [active(),target(),document.getElementById('projectWorkspace').hidden].join('/');
    if (context === lastContext) return;
    lastContext = context;
    // Done and the palette toggle return to the configured planner view.
    // Preserve the return path to Plan or a project when editing settings there.
    if (active()==='customize' && ['today','week'].includes(lastMainTab))
      lastMainTab = target();
    if (!planner()) pending = false;
    const current = planner()?active():target();
    for (const name of ['today','week']) {
      const button = nav.querySelector('[data-tab="'+name+'"]');
      button.hidden = name!==current;
    }
    const capture = document.getElementById('duoCapture');
    if (capture) capture.hidden = active()!=='brainstorm' || document.getElementById('projectWorkspace').hidden;
  }
  for (const button of nav.querySelectorAll('[data-tab]'))
    button.setAttribute('aria-label',button.textContent.trim());
  const capture = document.createElement('button');
  capture.type = 'button';
  capture.id = 'duoCapture';
  capture.textContent = 'New note page';
  capture.onclick = () => {
    document.getElementById('bpQuickAdd').click();
    if (document.getElementById('projectNotes').hidden)
      document.querySelector('[data-project-tab="notes"]').click();
    if (!document.getElementById('projectNotes').hidden) document.getElementById('v76NewPage').click();
  };
  document.getElementById('bpQuickAddMenu').append(capture);
  const observer = new MutationObserver(refresh);
  document.querySelectorAll('.view,#projectWorkspace').forEach(el =>
    observer.observe(el,{attributes:true,attributeFilter:['class','hidden']}));
  let scheduled = false;
  function resume() {
    if (!pending || scheduled) return;
    scheduled = true;
    requestAnimationFrame(()=>{ scheduled = false; if (pending) adapt(); });
  }
  const dialogs = new MutationObserver(resume);
  document.querySelectorAll('.modal-back,.wb-back,#v87EventBack,#bpDayBack').forEach(el =>
    dialogs.observe(el,{attributes:true,attributeFilter:['class','hidden']}));
  document.addEventListener('focusout',resume);
  document.addEventListener('close',resume,true);
  document.addEventListener('click',resume);
  const reduceDock = matchMedia('(prefers-reduced-motion: reduce)');
  let transition;
  function stopTransition() {
    transition?.cancel();
    transition = null;
  }
  reduceDock.addEventListener('change',stopTransition);
  nav.addEventListener('pointerdown',stopTransition,{passive:true});
  // Keyboard shortcuts can open Quick Add mid-fold. Measure the settled dock.
  document.getElementById('bpQuickAdd').addEventListener('click',stopTransition,true);
  new MutationObserver(()=>{
    if (root.dataset.worldMotion==='still') stopTransition();
  }).observe(root,{attributes:true,attributeFilter:['data-world-motion']});
  function layout() {
    const mode = expanded.matches ? (landscape.matches?'rail':'portrait') : 'compact';
    if (root.dataset.duo===mode) return;
    const oldMode = root.dataset.duo;
    root.dataset.duo = mode;
    updateDay();
    root.classList.add('bp-glass-tabs');
    caption.textContent = expanded.matches ? 'Expanded planner view' : 'Compact planner view';
    const saved = read(viewKey());
    picker.value = ['today','week'].includes(saved)?saved:'auto';
    document.dispatchEvent(new Event('blueprint-layout'));
    if (!oldMode || (oldMode==='compact') !== (mode==='compact')) adapt();
    refresh();
    stopTransition();
    if (oldMode && (oldMode==='rail') !== (mode==='rail') && document.getElementById('bpQuickAddMenu').hidden && nav.animate && !reduceDock.matches && root.dataset.worldMotion!=='still') {
      // Keep the thumb end anchored. Animate only the composited dock.
      transition = nav.animate([
        {transform:mode==='rail'?'translateX(6px)':'translateY(6px)',opacity:.86},
        {transform:'none',opacity:1}
      ],{duration:180,easing:'cubic-bezier(.2,.8,.24,1)'});
    }
  }
  expanded.addEventListener('change',layout);
  landscape.addEventListener('change',layout);
  layout();

  // Drag only a task title. The normal task editor previews the change and
  // requires Save, just like keyboard/touch editing through Plan.
  const priorities = document.getElementById('priorities');
  function markTasks() {
    priorities.querySelectorAll('[data-bp-jump-task],[data-edit-task]').forEach(el=>el.draggable=true);
  }
  new MutationObserver(markTasks).observe(priorities,{childList:true,subtree:true});
  markTasks();
  let drag;
  priorities.addEventListener('dragstart',event=>{
    const el = event.target.closest('[data-bp-jump-task],[data-edit-task]');
    if (!el || !expanded.matches) return;
    drag = el.dataset.bpJumpTask || el.dataset.editTask;
    event.dataTransfer.setData('application/x-blueprint-task',drag);
  });
  document.addEventListener('dragend',()=>{drag=null;});
  const week = document.getElementById('week');
  week.addEventListener('dragover',event=>{
    if (drag && event.target.closest('[data-week-event-date]')) event.preventDefault();
  });
  week.addEventListener('drop',event=>{
    const day = event.target.closest('[data-week-event-date]');
    if (!day || !drag || !expanded.matches || event.dataTransfer.getData('application/x-blueprint-task')!==drag) return;
    event.preventDefault();
    const id = drag;
    drag = null;
    if (!state.tasks.some(t=>String(t.id)===id)) return;
    openModal('task',id);
    const field = document.querySelector('#modalFields input[name="scheduledDate"]');
    if (field) { field.value = day.dataset.weekEventDate; field.focus(); }
  });
}
