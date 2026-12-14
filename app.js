(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const bootScreen = $('#bootScreen');
  const lockScreen = $('#lockScreen');
  const desktop = $('#desktop');
  const settingsWindow = $('#settingsWindow');
  const startMenu = $('#startMenu');
  const quickPanel = $('#quickPanel');
  const toast = $('#desktopToast');
  let toastTimer = 0;
  let clockTimer = 0;

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) document.body.classList.add('reduce-motion');

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function updateClock() {
    const now = new Date();
    const time = new Intl.DateTimeFormat(undefined, {hour:'numeric', minute:'2-digit'}).format(now);
    const shortTime = new Intl.DateTimeFormat(undefined, {hour:'2-digit', minute:'2-digit'}).format(now);
    const date = new Intl.DateTimeFormat(undefined, {month:'numeric', day:'numeric', year:'numeric'}).format(now);
    const longDate = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric'}).format(now);
    $('#taskbarClock').textContent = time;
    $('#taskbarDate').textContent = date;
    $('#lockTime').textContent = shortTime;
    $('#lockDate').textContent = longDate;
  }

  function browserLabel() {
    const ua = navigator.userAgent || '';
    if (/Edg\//.test(ua)) return 'Microsoft Edge';
    if (/OPR\//.test(ua)) return 'Opera';
    if (/Firefox\//.test(ua)) return 'Mozilla Firefox';
    if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) return 'Google Chrome';
    if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'Safari';
    return 'Browser not identified';
  }

  function updateSessionDetails() {
    const size = window.innerWidth + ' × ' + window.innerHeight + ' px';
    $('#overviewResolution').textContent = window.innerWidth + ' × ' + window.innerHeight;
    $('#displayResolution').textContent = size;
    $('#systemResolution').textContent = size;
    $('#browserName').textContent = browserLabel();
    $('#platformName').textContent = navigator.platform || 'Not provided by browser';
    $('#languageName').textContent = navigator.language || 'Not provided';
    $('#connectionName').textContent = navigator.onLine ? 'Browser reports online' : 'Browser reports offline';
    $('#motionPreference').textContent = reduceMotion ? 'Reduced motion on' : 'Default motion';
  }

  function openDesktop() {
    lockScreen.classList.add('leaving');
    window.setTimeout(() => {
      lockScreen.hidden = true;
      desktop.hidden = false;
      updateClock();
      updateSessionDetails();
    }, 260);
  }

  window.setTimeout(() => {
    $('#bootMessage').textContent = 'Preparing your workspace';
    bootScreen.classList.add('boot-leave');
    window.setTimeout(() => {
      bootScreen.hidden = true;
      lockScreen.hidden = false;
      updateClock();
    }, 380);
  }, reduceMotion ? 250 : 2300);

  $('#enterDesktop').addEventListener('click', openDesktop);
  $('#welcomeOpen').addEventListener('click', () => setWindowVisible(true));
  $('#settingsLauncher').addEventListener('click', () => setWindowVisible(true));

  function setWindowVisible(visible) {
    settingsWindow.classList.toggle('minimized', !visible);
    $('#settingsLauncher').classList.toggle('active', visible);
    if (visible) {
      startMenu.hidden = true;
      $('#startButton').setAttribute('aria-expanded', 'false');
    }
  }

  function closeFlyouts() {
    startMenu.hidden = true;
    quickPanel.hidden = true;
    $('#startButton').setAttribute('aria-expanded', 'false');
    $('#quickSettingsButton').setAttribute('aria-expanded', 'false');
  }

  function navigate(section) {
    const target = $('[data-page="' + section + '"]');
    if (!target) return;
    $$('.settings-page').forEach(page => page.classList.toggle('active', page === target));
    $$('.nav-item').forEach(item => {
      const active = item.dataset.section === section;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    setWindowVisible(true);
    closeFlyouts();
    $('#settingsContent').scrollTop = 0;
  }

  $('#sectionNav').addEventListener('click', event => {
    const button = event.target.closest('[data-section]');
    if (button) navigate(button.dataset.section);
  });

  $$('[data-open-section]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.openSection)));

  $$('[data-window-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.windowAction;
      if (action === 'minimize') setWindowVisible(false);
      if (action === 'maximize') {
        settingsWindow.classList.toggle('maximized');
        button.setAttribute('aria-label', settingsWindow.classList.contains('maximized') ? 'Restore window' : 'Maximize window');
      }
      if (action === 'close') {
        setWindowVisible(false);
        showToast('Settings closed. Open it again from the taskbar.');
      }
    });
  });

  $('#startButton').addEventListener('click', () => {
    const willOpen = startMenu.hidden;
    closeFlyouts();
    startMenu.hidden = !willOpen;
    $('#startButton').setAttribute('aria-expanded', String(willOpen));
  });

  $('#startSettings').addEventListener('click', () => {
    navigate('overview');
    setWindowVisible(true);
  });

  $('#quickSettingsButton').addEventListener('click', () => {
    const willOpen = quickPanel.hidden;
    closeFlyouts();
    quickPanel.hidden = !willOpen;
    $('#quickSettingsButton').setAttribute('aria-expanded', String(willOpen));
  });
  $('#closeQuickPanel').addEventListener('click', closeFlyouts);

  document.addEventListener('pointerdown', event => {
    if (!startMenu.hidden && !startMenu.contains(event.target) && !$('#startButton').contains(event.target)) {
      startMenu.hidden = true;
      $('#startButton').setAttribute('aria-expanded', 'false');
    }
    if (!quickPanel.hidden && !quickPanel.contains(event.target) && !$('#quickSettingsButton').contains(event.target)) {
      quickPanel.hidden = true;
      $('#quickSettingsButton').setAttribute('aria-expanded', 'false');
    }
  });

  function setTheme(theme) {
    document.body.dataset.theme = theme;
    $$('[data-theme-choice]').forEach(button => button.classList.toggle('selected', button.dataset.themeChoice === theme));
    const themeName = theme === 'dark' ? 'Dark' : 'Light';
    $('#quickTheme').querySelector('span').textContent = themeName;
    $('#quickTheme').querySelector('svg use').setAttribute('href', theme === 'dark' ? '#i-moon' : '#i-sun');
  }

  $$('[data-theme-choice]').forEach(button => button.addEventListener('click', () => setTheme(button.dataset.themeChoice)));
  $('#quickTheme').addEventListener('click', () => setTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark'));

  $$('[data-accent]').forEach(button => {
    button.addEventListener('click', () => {
      const color = button.dataset.accent;
      document.documentElement.style.setProperty('--accent', color);
      const rgb = color.match(/[a-f0-9]{2}/gi).map(value => parseInt(value, 16));
      document.documentElement.style.setProperty('--accent-rgb', rgb.join(','));
      $$('[data-accent]').forEach(item => item.classList.toggle('active', item === button));
    });
  });

  $$('[data-wallpaper-choice]').forEach(button => {
    button.addEventListener('click', () => {
      const wallpaper = button.dataset.wallpaperChoice;
      document.body.dataset.wallpaper = wallpaper;
      desktop.dataset.wallpaper = wallpaper;
      $$('[data-wallpaper-choice]').forEach(item => item.classList.toggle('active', item === button));
    });
  });

  $$('[data-quick-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const active = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('active', active);
      showToast(button.querySelector('strong').textContent + ' appearance ' + (active ? 'enabled' : 'disabled') + ' for this preview.');
    });
  });

  $('#motionToggle').addEventListener('change', event => {
    document.body.classList.toggle('reduce-motion', !event.target.checked);
    showToast(event.target.checked ? 'Interface motion enabled.' : 'Interface motion reduced.');
  });

  function searchSettings(query) {
    const clean = query.trim().toLowerCase();
    if (!clean) return;
    const pages = $$('.settings-page');
    const match = pages.find(page => {
      const section = page.dataset.page;
      const nav = $('[data-section="' + section + '"]');
      return (page.textContent + ' ' + (nav ? nav.textContent : '')).toLowerCase().includes(clean);
    });
    if (match) navigate(match.dataset.page);
    else showToast('No matching setting in this preview.');
  }

  $('#settingsSearch').addEventListener('keydown', event => {
    if (event.key === 'Enter') searchSettings(event.currentTarget.value);
    if (event.key === 'Escape') event.currentTarget.value = '';
  });
  $('#startSearch').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      const query = event.currentTarget.value.trim().toLowerCase();
      if (!query || query.includes('setting') || query.includes('personal')) navigate('personalize');
      else showToast('No extra apps or games are included.');
      event.currentTarget.value = '';
    }
  });

  $('#clockButton').addEventListener('click', () => showToast(new Intl.DateTimeFormat(undefined, {dateStyle:'full', timeStyle:'short'}).format(new Date())));
  $('#motionPreference').textContent = reduceMotion ? 'Reduced motion on' : 'Default motion';

  window.addEventListener('resize', () => {
    updateSessionDetails();
    if (settingsWindow.classList.contains('maximized')) settingsWindow.classList.remove('maximized');
  });
  window.addEventListener('online', updateSessionDetails);
  window.addEventListener('offline', updateSessionDetails);
  clockTimer = window.setInterval(updateClock, 15000);
  updateClock();
})();