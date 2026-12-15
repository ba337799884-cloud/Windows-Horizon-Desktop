(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const bootScreen = $('#bootScreen');
  const lockScreen = $('#lockScreen');
  const desktop = $('#desktop');
  const settingsWindow = $('#settingsWindow');
  const systemWindow = $('#systemWindow');
  const systemWindowContent = $('#systemWindowContent');
  const filePreviewWindow = $('#filePreviewWindow');
  const filePreviewBody = $('#filePreviewBody');
  const localFileInput = $('#localFileInput');
  const localFolderInput = $('#localFolderInput');
  const startMenu = $('#startMenu');
  const quickPanel = $('#quickPanel');
  const toast = $('#desktopToast');
  let toastTimer = 0;
  let clockTimer = 0;
  let nextWindowZ = 20;
  let explorerFiles = [];
  let currentExplorerView = 'this-pc';
  let selectedExplorerFile = null;
  const activeObjectUrls = new Set();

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
    lockScreen.hidden = true;
    desktop.hidden = false;
    updateClock();
    updateSessionDetails();
    startMenu.hidden = false;
    $('#startButton').setAttribute('aria-expanded', 'true');
  }

  window.setTimeout(() => {
    $('#bootMessage').textContent = 'Preparing your workspace';
    bootScreen.classList.add('boot-leave');
    window.setTimeout(() => {
      bootScreen.hidden = true;
      openDesktop();
    }, reduceMotion ? 40 : 320);
  }, reduceMotion ? 250 : 2300);

  $('#enterDesktop').addEventListener('click', openDesktop);
  $('#settingsLauncher').addEventListener('click', () => {
    closeFlyouts();
    const alreadyVisible = !settingsWindow.hidden && !settingsWindow.classList.contains('minimized');
    if (alreadyVisible) {
      settingsWindow.classList.add('minimized');
      $('#settingsLauncher').classList.remove('active');
    } else {
      setWindowVisible(true);
    }
  });

  $('#explorerLauncher').addEventListener('click', () => {
    const alreadyVisible = !systemWindow.hidden && !systemWindow.classList.contains('minimized');
    if (alreadyVisible) {
      systemWindow.classList.add('minimized');
      $('#explorerLauncher').classList.remove('active');
    } else {
      openSystemWindow(currentExplorerView === 'selected-files' ? 'selected-files' : 'this-pc');
      $('#explorerLauncher').classList.add('active');
    }
  });

  function setWindowVisible(visible) {
    if (visible) {
      restoreWindow(settingsWindow);
      startMenu.hidden = true;
      $('#startButton').setAttribute('aria-expanded', 'false');
      $('#settingsLauncher').classList.add('active');
    } else {
      settingsWindow.classList.add('minimized');
      $('#settingsLauncher').classList.remove('active');
    }
  }

  const folderNames = ['Desktop', 'Documents', 'Downloads', 'Pictures'];
  function folderTile(name) {
    return '<button type="button" class="explorer-item" data-folder-name="' + name + '"><span class="explorer-folder"><svg><use href="#i-folder"/></svg></span><strong>' + name + '</strong><small>Folder</small></button>';
  }

  function focusWindow(element) {
    if (!element || element.hidden) return;
    nextWindowZ += 1;
    element.style.zIndex = String(nextWindowZ);
  }

  function toggleWindowMaximize(element, button) {
    if (!element.classList.contains('maximized')) {
      element.dataset.restoreGeometry = JSON.stringify({
        left: element.style.left, top: element.style.top,
        right: element.style.right, bottom: element.style.bottom,
        width: element.style.width, height: element.style.height,
        transform: element.style.transform
      });
      ['left','top','right','bottom','width','height','transform'].forEach(prop => { element.style[prop] = ''; });
      element.classList.add('maximized');
    } else {
      element.classList.remove('maximized');
      let previous = {};
      try { previous = JSON.parse(element.dataset.restoreGeometry || '{}'); } catch (_) {}
      Object.keys(previous).forEach(prop => { element.style[prop] = previous[prop] || ''; });
    }
    if (button) button.setAttribute('aria-label', element.classList.contains('maximized') ? 'Restore window' : 'Maximize window');
    focusWindow(element);
  }

  function restoreWindow(element) {
    if (!element) return;
    const wasClosed = element.hidden;
    element.hidden = false;
    element.classList.remove('minimized');
    if (wasClosed) {
      element.style.left = '50%';
      element.style.top = '50%';
      element.style.right = 'auto';
      element.style.bottom = 'auto';
      element.style.transform = 'translate(-50%, -50%)';
      element.style.width = '';
      element.style.height = '';
    }
    focusWindow(element);
  }

  function closeWindow(element) {
    if (!element) return;
    element.hidden = true;
    element.classList.remove('minimized', 'maximized');
    if (element === $('#appWindow')) {
      $('#appLauncher').hidden = true;
      $('#appLauncher').classList.remove('active');
      const gameFrame = $('#gamesFrame');
      const webFrame = $('#webFrame');
      if (gameFrame) gameFrame.src = 'about:blank';
      if (webFrame) webFrame.src = 'about:blank';
    }
    if (element === filePreviewWindow) {
      const objectUrl = element.dataset.objectUrl;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      delete element.dataset.objectUrl;
      activeObjectUrls.clear();
      $('#viewerLauncher').hidden = true;
    }
  }

  function makeExplorerFileCard(file, index) {
    const path = file.webkitRelativePath || file.name;
    const ext = file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'FILE';
    return '<button type="button" class="explorer-item explorer-file-item" data-file-index="' + index + '">' +
      '<span class="explorer-file-symbol">' + escapeHtml(ext.slice(0, 4)) + '</span>' +
      '<strong>' + escapeHtml(file.name) + '</strong><small>' + escapeHtml(formatFileSize(file.size)) + '</small></button>';
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function renderSelectedFiles(files, sourceLabel) {
    explorerFiles = Array.from(files || []);
    currentExplorerView = 'selected-files';
    $('#systemWindowTitle').textContent = sourceLabel || 'Selected files';
    $('#systemBreadcrumb').textContent = sourceLabel || 'Selected files';
    systemWindowContent.replaceChildren();
    const heading = document.createElement('div');
    heading.className = 'explorer-section-title';
    heading.textContent = explorerFiles.length + ' item' + (explorerFiles.length === 1 ? '' : 's');
    systemWindowContent.appendChild(heading);
    if (!explorerFiles.length) {
      const empty = document.createElement('div');
      empty.className = 'recycle-empty folder-empty';
      empty.innerHTML = '<h3>No files selected</h3><p>Choose files or a folder from your device to view them here.</p>';
      systemWindowContent.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'explorer-items';
      explorerFiles.forEach((file,index)=>{
        const wrapper = document.createElement('div');
        wrapper.innerHTML = makeExplorerFileCard(file,index);
        grid.appendChild(wrapper.firstElementChild);
      });
      systemWindowContent.appendChild(grid);
    }
    $('#systemWindowStatus').textContent = explorerFiles.length + ' selected item' + (explorerFiles.length === 1 ? '' : 's');
    focusWindow(systemWindow);
  }

  function openFilePreview(file) {
    if (!file) return;
    selectedExplorerFile = file;
    $('#filePreviewTitle').textContent = file.name;
    filePreviewBody.replaceChildren();
    const previousUrl = filePreviewWindow.dataset.objectUrl;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const url = URL.createObjectURL(file);
    filePreviewWindow.dataset.objectUrl = url;
    activeObjectUrls.clear();
    activeObjectUrls.add(url);
    const type = file.type || '';
    const name = file.name.toLowerCase();
    const extension = name.includes('.') ? name.split('.').pop() : '';
    if (type.startsWith('image/')) {
      const image = document.createElement('img');
      image.className = 'file-preview-image';
      image.src = url;
      image.alt = file.name;
      filePreviewBody.appendChild(image);
    } else if (type === 'application/pdf' || extension === 'pdf') {
      const frame = document.createElement('iframe');
      frame.className = 'file-preview-frame';
      frame.src = url;
      frame.title = file.name;
      filePreviewBody.appendChild(frame);
    } else if (type.startsWith('text/') || ['txt','md','json','csv','log','html','css','js','xml'].includes(extension)) {
      const pre = document.createElement('pre');
      pre.className = 'file-preview-text';
      file.text().then(content => {
        if (!filePreviewWindow.hidden && selectedExplorerFile === file) pre.textContent = content;
      }).catch(()=>{pre.textContent='This text file could not be read.';});
      filePreviewBody.appendChild(pre);
    } else if (type.startsWith('audio/') || type.startsWith('video/')) {
      const media = document.createElement(type.startsWith('audio/') ? 'audio' : 'video');
      media.className = 'file-preview-media';
      media.controls = true;
      media.src = url;
      filePreviewBody.appendChild(media);
    } else {
      const message = document.createElement('div');
      message.className = 'file-preview-unsupported';
      message.innerHTML = '<h3>File selected</h3><p>This file type is not previewed inside Horizon. You can still open or save it using your browser.</p>';
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.textContent = 'Download a copy';
      message.appendChild(link);
      filePreviewBody.appendChild(message);
    }
    restoreWindow(filePreviewWindow);
    $('#viewerLauncher').hidden = false;
  }

  function beginWindowDrag(element, handle) {
    if (!element || !handle) return;
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button,input,label,a')) return;
      if (element.classList.contains('maximized')) return;
      focusWindow(element);
      const rect = element.getBoundingClientRect();
      const offsetX = event.clientX - rect.left;
      const offsetY = event.clientY - rect.top;
      element.style.left = rect.left + 'px';
      element.style.top = rect.top + 'px';
      element.style.right = 'auto';
      element.style.bottom = 'auto';
      if (element === systemWindow) element.style.transform = 'none';
      const move = moveEvent => {
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        const left = Math.max(0, Math.min(window.innerWidth - Math.min(width, window.innerWidth), moveEvent.clientX - offsetX));
        const top = Math.max(0, Math.min(window.innerHeight - 46, moveEvent.clientY - offsetY));
        element.style.left = left + 'px';
        element.style.top = top + 'px';
      };
      const finish = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', finish);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', finish);
    });
  }

  function makeResizableWindow(element, titlebar) {
    beginWindowDrag(element, titlebar);
    element.addEventListener('pointerdown', () => focusWindow(element));
  }

  makeResizableWindow(settingsWindow, $('[data-window-drag="settings"]'));
  makeResizableWindow(systemWindow, $('[data-window-drag="explorer"]'));
  makeResizableWindow(filePreviewWindow, $('[data-window-drag="viewer"]'));
  makeResizableWindow($('#appWindow'), $('[data-window-drag="app"]'));
  $('[data-window-drag]:not([data-window-drag="app"])').forEach(handle => {
    handle.addEventListener('dblclick', event => {
      if (event.target.closest('button,input,label')) return;
      const kind = handle.dataset.windowDrag;
      const target = kind === 'settings' ? settingsWindow : kind === 'explorer' ? systemWindow : kind === 'app' ? $('#appWindow') : filePreviewWindow;
      const button = target.querySelector('[data-window-action="maximize"],[data-system-action="maximize"],[data-viewer-action="maximize"],[data-app-action="maximize"]');
      toggleWindowMaximize(target, button);
    });
  });

  function openSystemWindow(view) {
    closeFlyouts();
    restoreWindow(systemWindow);
    $('#explorerLauncher').classList.add('active');
    currentExplorerView = view;
    const title = view === 'recycle-bin' ? 'Recycle Bin' : view === 'this-pc' ? 'This PC' : view;
    $('#systemWindowTitle').textContent = title;
    $('#systemBreadcrumb').textContent = title;
    $('#systemWindowStatus').textContent = title;
    if (view === 'this-pc') {
      systemWindowContent.innerHTML =
        '<div class="explorer-section-title">Folders</div><div class="explorer-items">' + folderNames.map(folderTile).join('') + '</div>' +
        '<div class="explorer-section-title drive-heading">Devices and drives</div>' +
        '<div class="drive-tile"><span class="drive-picture"><svg><use href="#i-drive"/></svg></span><div class="drive-copy"><strong>Local files</strong><span>Choose a folder or files from your device</span><div class="drive-meter"><i></i></div></div></div>' +
        '<div class="explorer-help">Use <b>Open files</b> or <b>Open folder</b> to browse files that you choose to share with this website.</div>';
      $('#systemWindowStatus').textContent = 'This PC · Browser file access';
    } else if (view === 'recycle-bin') {
      systemWindowContent.innerHTML =
        '<div class="recycle-empty"><span class="recycle-empty-icon"><svg><use href="#i-trash"/></svg></span><h3>Recycle Bin preview</h3><p>This preview cannot view or restore items in your real Windows Recycle Bin.</p></div>';
      $('#systemWindowStatus').textContent = 'Preview only';
    } else if (folderNames.includes(view)) {
      systemWindowContent.innerHTML =
        '<div class="explorer-section-title">' + escapeHtml(view) + '</div>' +
        '<div class="recycle-empty folder-empty"><span class="recycle-empty-icon"><svg><use href="#i-folder"/></svg></span><h3>Choose a folder to open it</h3><p>Click Open folder above, then select ' + escapeHtml(view) + ' in the file picker. The browser will only share the folder you select.</p></div>';
      $('#systemWindowStatus').textContent = 'Folder picker required';
    } else if (view === 'selected-files') {
      renderSelectedFiles(explorerFiles, 'Selected files');
    }
  }

  $('#desktopIcons').addEventListener('click', event => {
    const icon = event.target.closest('[data-desktop-item]');
    if (!icon) return;
    $$('.desktop-icon').forEach(item => item.classList.toggle('selected', item === icon));
  });
  $('#desktopIcons').addEventListener('dblclick', event => {
    const icon = event.target.closest('[data-desktop-item]');
    if (!icon) return;
    if (icon.dataset.desktopItem === 'settings') {
      navigate('overview');
    } else if (icon.dataset.desktopItem === 'recycle-bin' || icon.dataset.desktopItem === 'this-pc') {
      openSystemWindow(icon.dataset.desktopItem);
    } else {
      showToast(icon.dataset.desktopItem + ' is shown as a desktop icon in this preview.');
    }
  });
  $('#desktopIcons').addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    const icon = event.target.closest('[data-desktop-item]');
    if (!icon) return;
    if (icon.dataset.desktopItem === 'settings') navigate('overview');
    else if (icon.dataset.desktopItem === 'recycle-bin' || icon.dataset.desktopItem === 'this-pc') openSystemWindow(icon.dataset.desktopItem);
    else showToast(icon.dataset.desktopItem + ' is shown as a desktop icon in this preview.');
  });

  systemWindowContent.addEventListener('click', event => {
    const item = event.target.closest('[data-file-index]');
    if (item) {
      selectedExplorerFile = explorerFiles[Number(item.dataset.fileIndex)] || null;
      $$('.explorer-file-item').forEach(row => row.classList.toggle('selected', row === item));
    }
  });
  systemWindowContent.addEventListener('dblclick', event => {
    const folder = event.target.closest('[data-folder-name]');
    const fileItem = event.target.closest('[data-file-index]');
    if (folder) openSystemWindow(folder.dataset.folderName);
    if (fileItem) openFilePreview(explorerFiles[Number(fileItem.dataset.fileIndex)]);
  });
  $('#systemBack').addEventListener('click', () => openSystemWindow('this-pc'));
  $('#systemForward').addEventListener('click', () => showToast('No next location in this preview.'));

  $$('[data-system-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.systemAction;
      if (action === 'close') {
        closeWindow(systemWindow);
        $('#explorerLauncher').classList.remove('active');
      }
      if (action === 'minimize') {
        systemWindow.classList.add('minimized');
        $('#explorerLauncher').classList.remove('active');
      }
      if (action === 'maximize') toggleWindowMaximize(systemWindow, button);
    });
  });

  $$('[data-viewer-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.viewerAction;
      if (action === 'close') closeWindow(filePreviewWindow);
      if (action === 'minimize') filePreviewWindow.classList.add('minimized');
      if (action === 'maximize') toggleWindowMaximize(filePreviewWindow, button);
    });
  });

  $('#viewerLauncher').addEventListener('click', () => restoreWindow(filePreviewWindow));

  $('#openLocalFiles').addEventListener('click', () => {
    localFolderInput.value = '';
    localFileInput.click();
  });
  $('#openLocalFolder').addEventListener('click', () => {
    localFileInput.value = '';
    localFolderInput.click();
  });
  localFileInput.addEventListener('change', event => {
    if (event.target.files && event.target.files.length) renderSelectedFiles(event.target.files, 'Selected files');
  });
  localFolderInput.addEventListener('change', event => {
    if (event.target.files && event.target.files.length) renderSelectedFiles(event.target.files, 'Selected folder');
  });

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
      if (action === 'maximize') toggleWindowMaximize(settingsWindow, button);
      if (action === 'close') {
        closeWindow(settingsWindow);
        $('#settingsLauncher').classList.remove('active');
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

  startMenu.addEventListener('click', event => {
    const app = event.target.closest('[data-start-app]');
    const recommendation = event.target.closest('[data-recommendation]');
    const action = event.target.closest('[data-start-action]');
    if (app && app.dataset.startApp === 'File Explorer') {
      openSystemWindow('this-pc');
      $('#explorerLauncher').classList.add('active');
    } else if (app && app.dataset.startApp === 'Settings') {
      setWindowVisible(true);
      navigate('overview');
    } else if (app) showToast(app.dataset.startApp + ' is a Start-menu preview shortcut.');
    if (recommendation) showToast(recommendation.dataset.recommendation + ' is a sample recommended item.');
    if (action) showToast(action.dataset.startAction === 'power' ? 'Power options are visual only in this preview.' : 'This Start-menu section is a visual preview.');
  });

  $$('[data-taskbar-action]').forEach(button => button.addEventListener('click', () => {
    showToast(button.dataset.taskbarAction + ' is shown for desktop styling only.');
  }));

  $('#quickSettingsButton').addEventListener('click', () => {
    const willOpen = quickPanel.hidden;
    closeFlyouts();
    quickPanel.hidden = !willOpen;
    $('#quickSettingsButton').setAttribute('aria-expanded', String(willOpen));
  });
  $('#closeQuickPanel').addEventListener('click', closeFlyouts);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeFlyouts();
    if (event.altKey && event.key === 'F4') {
      event.preventDefault();
      const windows = [$('#appWindow'), filePreviewWindow, systemWindow, settingsWindow];
      const topWindow = windows.filter(win => win && !win.hidden && !win.classList.contains('minimized'))
        .sort((a,b)=>Number(b.style.zIndex || 0)-Number(a.style.zIndex || 0))[0];
      if (topWindow) closeWindow(topWindow);
    }
    if ((event.metaKey || event.key === 'Meta') && event.key.toLowerCase() === 'r') {
      event.preventDefault();
    }
  });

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

  const careChecklist = $('#careChecklist');
  if (careChecklist) {
    const careChecks = $$('[data-care-check]', careChecklist);
    const updateCareProgress = () => {
      const completed = careChecks.filter(check => check.checked).length;
      $('#careCount').textContent = completed + ' of ' + careChecks.length + ' reviewed';
      $('#careProgress').style.width = (completed / careChecks.length * 100) + '%';
      careChecks.forEach(check => check.closest('[data-care-card]').classList.toggle('reviewed', check.checked));
    };
    careChecks.forEach(check => check.addEventListener('change', updateCareProgress));
    updateCareProgress();
  }

  window.addEventListener('resize', () => {
    updateSessionDetails();
    [settingsWindow, systemWindow, filePreviewWindow].forEach(win => {
      if (!win || win.hidden || win.classList.contains('maximized')) return;
      const rect = win.getBoundingClientRect();
      if (rect.right > window.innerWidth) win.style.left = Math.max(8, window.innerWidth - win.offsetWidth - 8) + 'px';
      if (rect.bottom > window.innerHeight - 44) win.style.top = Math.max(8, window.innerHeight - win.offsetHeight - 52) + 'px';
    });
  });
  window.addEventListener('online', updateSessionDetails);
  window.addEventListener('offline', updateSessionDetails);
  clockTimer = window.setInterval(updateClock, 15000);
  updateClock();
})();