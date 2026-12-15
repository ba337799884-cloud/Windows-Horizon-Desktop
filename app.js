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
  const appWindow = $('#appWindow');
  const appWindowBody = $('#appWindowBody');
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
  let activeAppId = null;
  const BROWSER_START_URL = 'https://www.google.com/';
  let browserHistory = [];
  let browserHistoryIndex = -1;
  let browserCurrentUrl = BROWSER_START_URL;
  let fpsMeterRunning = false;
  let fpsMeterRaf = 0;
  let fpsMeterFrames = 0;
  let fpsMeterLastTime = 0;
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
    initializeDesktopIcons();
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

  function centerWindow(element) {
    if (!element) return;
    element.hidden = false;
    element.classList.remove('minimized', 'maximized');
    element.style.left = '50%';
    element.style.top = '50%';
    element.style.right = 'auto';
    element.style.bottom = 'auto';
    element.style.transform = 'translate(-50%, -50%)';
    element.style.width = '';
    element.style.height = '';
  }

  function restoreWindow(element) {
    if (!element) return;
    const wasClosed = element.hidden;
    element.hidden = false;
    element.classList.remove('minimized');
    if (wasClosed) centerWindow(element);
    focusWindow(element);
  }

  function stopBrowserFpsMeter() {
    fpsMeterRunning = false;
    if (fpsMeterRaf) cancelAnimationFrame(fpsMeterRaf);
    fpsMeterRaf = 0;
    const state = $('#fpsMeterState');
    if (state) state.textContent = 'Monitor stopped';
  }

  function closeWindow(element) {
    if (!element) return;
    element.hidden = true;
    element.classList.remove('minimized', 'maximized');
    if (element === appWindow) {
      stopBrowserFpsMeter();
      activeAppId = null;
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
      element.style.transform = 'none';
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
  $$('[data-window-drag]').forEach(handle => {
    handle.addEventListener('dblclick', event => {
      if (event.target.closest('button,input,label')) return;
      const kind = handle.dataset.windowDrag;
      const target = kind === 'settings' ? settingsWindow : kind === 'explorer' ? systemWindow : kind === 'app' ? $('#appWindow') : filePreviewWindow;
      const button = target.querySelector('[data-window-action="maximize"],[data-system-action="maximize"],[data-viewer-action="maximize"],[data-app-action="maximize"]');
      toggleWindowMaximize(target, button);
    });
  });


  function openApplicationWindow(id, title, icon, contentHtml) {
    stopBrowserFpsMeter();
    activeAppId = id;
    closeFlyouts();
    centerWindow(appWindow);
    $('#appWindowTitle').textContent = title;
    $('#appWindowIcon').textContent = icon;
    $('#appWindowIcon').className = 'system-window-icon ' +
      (id === 'games' || id === 'game2048' ? 'game-app-logo' : id === 'efootball' ? 'efootball-app-logo' : id === 'graphics-ai' ? 'graphics-app-logo' : id === 'browser' ? 'browser-app-logo' : 'fps-app-logo');
    appWindowBody.innerHTML = contentHtml;
    $('#appLauncher').hidden = false;
    $('#appLauncher').classList.add('active');
    $('#startButton').setAttribute('aria-expanded', 'false');
    focusWindow(appWindow);
  }

  function openGamesApp() {
    const content = [
      '<div class="app-content games-app">',
      '  <div class="games-heading"><div><span class="games-eyebrow">HORIZON GAME LIBRARY</span><h2>Games</h2><p>One verified puzzle game is available from the selected source.</p></div></div>',
      '  <div class="games-card-grid"><article class="games-card">',
      '    <div class="games-card-art"><div class="game-2048-art"><span>2</span><span>4</span><span>8</span><span>16</span></div></div>',
      '    <div class="games-card-copy"><span class="games-card-kicker">PUZZLE · SINGLE PLAYER</span><h3>2048</h3>',
      '      <p>Slide numbered tiles. Matching values merge. Keep combining them to reach 2048.</p>',
      '      <div class="games-card-actions"><button type="button" data-launch-game="2048">Play</button><a href="https://github.com/beforeblazergithub/BlazerGames/tree/main/games/2048" target="_blank" rel="noopener noreferrer">Source</a></div>',
      '      <small>Included with its MIT license and attribution.</small>',
      '    </div></article></div>',
      '  <p class="games-source-note">This library only enables the 2048 puzzle entry. Other repository entries are not loaded into Horizon.</p>',
      '</div>'
    ].join('');
    openApplicationWindow('games', 'Games', '🎮', content);
  }

  function openEFootballApp() {
    const content = [
      '<div class="app-content efootball-app">',
      '  <section class="efootball-hero">',
      '    <div class="efootball-hero-copy">',
      '      <span class="efootball-eyebrow">OFFICIAL PC GAME LAUNCHER</span>',
      '      <h2>eFootball</h2>',
      '      <p>Open the real Konami football game through Steam. This is a launcher for the Windows game, not a browser-made copy.</p>',
      '      <div class="efootball-actions">',
      '        <a class="efootball-button primary" href="steam://run/1665460">Launch installed game in Steam ↗</a>',
      '        <a class="efootball-button secondary" href="https://store.steampowered.com/app/1665460/eFootball/" target="_blank" rel="noopener noreferrer">Get it on Steam</a>',
      '      </div>',
      '    </div>',
      '    <div class="efootball-ball-art" aria-hidden="true"><span></span><i></i></div>',
      '  </section>',
      '  <section class="efootball-info-grid">',
      '    <article class="efootball-info-card"><span class="efootball-card-label">PRICE</span><strong>Free to play</strong><p>Optional in-game purchases may be available.</p></article>',
      '    <article class="efootball-info-card"><span class="efootball-card-label">PLATFORM</span><strong>Windows PC · Steam</strong><p>Requires the Steam desktop app and an internet connection.</p></article>',
      '    <article class="efootball-info-card"><span class="efootball-card-label">INSTALL SPACE</span><strong>100 GB available</strong><p>Check free storage before installing.</p></article>',
      '  </section>',
      '  <section class="efootball-requirements">',
      '    <div><span class="efootball-eyebrow">PUBLISHED PC REQUIREMENTS</span><h3>Before you install</h3></div>',
      '    <div class="efootball-requirement-list">',
      '      <div><span>Operating system</span><strong>Windows 11 · 64-bit</strong></div>',
      '      <div><span>Memory</span><strong>8 GB RAM minimum</strong></div>',
      '      <div><span>Graphics</span><strong>GTX 960 4 GB / Radeon R9 380X 4 GB minimum</strong></div>',
      '      <div><span>DirectX</span><strong>Version 12</strong></div>',
      '      <div><span>Network</span><strong>Broadband internet</strong></div>',
      '    </div>',
      '  </section>',
      '  <section class="efootball-warning" role="note">',
      '    <strong>Current Windows 11 startup notice · December 3, 2026</strong>',
      '    <p>KONAMI says it is investigating an issue that may stop the Steam version from starting on Windows 11. The Launch button can open Steam, but the game itself may still fail to start while this issue remains.</p>',
      '    <a href="https://www.konami.com/efootball/en-us/topic/news/6193" target="_blank" rel="noopener noreferrer">Read the KONAMI notice ↗</a>',
      '  </section>',
      '  <p class="efootball-note">Steam must be installed. The Launch button asks your device to open Steam; it works only when Steam is available and the game is installed. Otherwise, use Get it on Steam. Horizon cannot download, stream, or run the full game inside this webpage.</p>',
      '  <p class="efootball-official-link"><a href="https://www.konami.com/efootball/en/" target="_blank" rel="noopener noreferrer">Official Konami eFootball website ↗</a></p>',
      '</div>'
    ].join('');
    openApplicationWindow('efootball', 'eFootball', 'eF', content);
  }

  function launch2048Game() {
    const content = [
      '<div class="games-player">',
      '  <div class="games-player-toolbar"><button type="button" data-games-back>← Games</button><strong>2048</strong><button type="button" data-game-restart>Restart</button></div>',
      '  <iframe id="gamesFrame" title="2048 puzzle game" src="./games/2048/index.html" allow="fullscreen"></iframe>',
      '</div>'
    ].join('');
    openApplicationWindow('game2048', '2048', '2', content);
  }

  function updateGraphicsRecommendation() {
    const resolution = $('#graphicsResolution');
    const workload = $('#graphicsWorkload');
    const output = $('#graphicsRecommendation');
    if (!resolution || !workload || !output) return;

    let title = '';
    let details = '';
    if (workload.value === 'cpu') {
      title = 'This may be CPU-limited';
      details = 'DLSS mostly helps when the graphics card is the limit. Try reducing view distance, simulation detail and background activity first. Check CPU and GPU usage in the game before changing graphics settings.';
    } else if (resolution.value === '1080') {
      title = 'Start with native resolution or DLSS Quality';
      details = 'At 1080p, lowering the internal resolution can make the picture look soft. Try native rendering first, then DLSS Quality in games that support it.';
    } else if (resolution.value === '1440') {
      title = 'Recommended starting point: DLSS Quality';
      details = 'At 1440p, DLSS Quality is a good first test. If the game is still GPU-limited and the frame rate is low, compare Balanced mode.';
    } else {
      title = 'Recommended starting point: DLSS Balanced';
      details = 'At 4K, DLSS Balanced can reduce the rendering workload. If performance is still low and the image remains acceptable, compare Performance mode.';
    }

    if (workload.value === 'raytracing') {
      details += ' With ray tracing enabled, also test lowering the ray-tracing preset. Use Frame Generation only when the game supports it and the base frame rate already feels smooth.';
    }
    output.innerHTML = '<strong>' + title + '</strong><div>' + details +
      '</div><ul><li>Enable NVIDIA Reflex when the game offers it.</li><li>Compare the same scene and settings before and after.</li><li>DLSS will not fix a CPU bottleneck or network lag.</li></ul>';
  }

  function openGraphicsAIApp() {
    const content = [
      '<div class="app-content graphics-app">',
      '  <div class="graphics-heading"><span class="graphics-eyebrow">GRAPHICS AI HELPER</span><h2>DLSS Setup Assistant</h2><p>Pick your resolution and what is slowing the game down. Horizon will suggest settings to test.</p></div>',
      '  <div class="graphics-status-grid">',
      '    <div class="graphics-status-card"><span>Saved hardware profile</span><strong>NVIDIA RTX 5070 Laptop GPU</strong><small>Based on the specs you shared earlier. This webpage cannot detect live GPU usage.</small></div>',
      '    <div class="graphics-status-card"><span>What this app can do</span><strong>Recommend settings</strong><small>It cannot inject DLSS or change a running game from inside the browser.</small></div>',
      '  </div>',
      '  <section class="graphics-advisor"><div class="graphics-advisor-title"><span class="graphics-ai-icon">✦</span><div><h3>Graphics recommendation</h3><p>Game-specific advice for supported titles</p></div></div>',
      '    <label class="graphics-field">Screen resolution<select id="graphicsResolution"><option value="1080">1080p</option><option value="1440" selected>1440p</option><option value="2160">4K</option></select></label>',
      '    <label class="graphics-field">Main problem<select id="graphicsWorkload"><option value="gpu">Low FPS / GPU usage is high</option><option value="raytracing">Ray tracing makes it lag</option><option value="cpu">CPU usage is high / stutters</option></select></label>',
      '    <div class="graphics-recommendation" id="graphicsRecommendation" aria-live="polite"><strong>Recommended starting point: DLSS Quality</strong><div>At 1440p, test DLSS Quality first. If the game is still GPU-limited and the frame rate is low, compare Balanced mode.</div></div>',
      '  </section>',
      '  <section class="graphics-guide"><h3>How to enable real DLSS</h3>',
      '    <div class="graphics-guide-row"><strong>1. Check support</strong><span>DLSS options appear only in compatible games. Check the official NVIDIA list.</span><a href="https://www.nvidia.com/en-us/geforce/news/nvidia-rtx-games-engines-apps.html" target="_blank" rel="noopener noreferrer">Supported games</a></div>',
      '    <div class="graphics-guide-row"><strong>2. Open game settings</strong><span>In the game Graphics menu, enable DLSS Super Resolution and start with Quality. Test Balanced or Performance only if needed.</span><a href="https://nvidia.custhelp.com/app/answers/detail/a_id/5620/" target="_blank" rel="noopener noreferrer">NVIDIA guide</a></div>',
      '    <div class="graphics-guide-row"><strong>3. Frame Generation</strong><span>Enable it only if the game supports it. Generated frames can raise displayed FPS, but input response is not identical to native frames.</span><a href="https://nvidia.custhelp.com/app/answers/detail/a_id/5825/" target="_blank" rel="noopener noreferrer">NVIDIA support</a></div>',
      '  </section>',
      '  <p class="graphics-safety-note">This is a settings helper, not an AI upscaler. Real DLSS runs through the NVIDIA GPU driver and a supported game. Horizon does not change drivers, system settings or game files.</p>',
      '</div>'
    ].join('');
    openApplicationWindow('graphics-ai', 'Graphics AI', '✦', content);
    updateGraphicsRecommendation();
  }

  function openFPSBoosterApp() {
    const content = [
      '<div class="app-content graphics-app">',
      '  <div class="graphics-heading"><span class="graphics-eyebrow">GAMING PERFORMANCE</span><h2>FPS Booster</h2><p>Measure this webpage, review common causes of lag, and find an open-source Windows FPS monitor.</p></div>',
      '  <div class="graphics-status-grid">',
      '    <div class="graphics-status-card"><span>Horizon page FPS</span><strong id="fpsMeterValue">— FPS</strong><small id="fpsMeterState">Press Start to measure this page.</small></div>',
      '    <div class="graphics-status-card"><span>Frame time</span><strong id="fpsMeterFrameTime">— ms</strong><small>This is not a measurement of a separate game.</small></div>',
      '  </div>',
      '  <section class="graphics-advisor"><div class="graphics-advisor-title"><span class="graphics-ai-icon">↗</span><div><h3>Live browser FPS meter</h3><p>Counts frames rendered by this Horizon window only</p></div></div>',
      '    <div class="games-card-actions"><button type="button" class="graphics-primary" data-fps-action="start">Start monitor</button><button type="button" class="fps-secondary" data-fps-action="stop">Stop</button></div>',
      '  </section>',
      '  <section class="graphics-guide"><h3>Safe Windows gaming checks</h3>',
      '    <div class="graphics-guide-row"><strong>Game Mode</strong><span>Open Settings → Gaming → Game Mode and check that it is on.</span><span>Windows setting</span></div>',
      '    <div class="graphics-guide-row"><strong>Dedicated GPU</strong><span>Open Settings → System → Display → Graphics. Choose your game and set High performance if it is using the wrong GPU.</span><span>RTX 5070</span></div>',
      '    <div class="graphics-guide-row"><strong>Background apps</strong><span>Close only apps you recognize and are not using. Keep Windows security and driver services enabled.</span><span>Safe check</span></div>',
      '    <div class="graphics-guide-row"><strong>Graphics helper</strong><span>Use the DLSS assistant to review settings in supported games.</span><button type="button" data-open-graphics>Open helper</button></div>',
      '  </section>',
      '  <section class="graphics-guide"><h3>GitHub FPS monitor project</h3>',
      '    <p>SysTuneX is a separate open-source Windows app with FPS and frame-time monitoring plus optional system tuning. It is not installed or run by Horizon. Some features require administrator rights and modify Windows settings, so review the source and every change before considering it.</p>',
      '    <a class="graphics-github-link" href="https://github.com/Anton-Babaskin/SysTuneX" target="_blank" rel="noopener noreferrer">View SysTuneX source on GitHub</a>',
      '  </section>',
      '  <p class="graphics-safety-note">A webpage cannot increase FPS in another game or activate DLSS. This app does not run PowerShell, edit the registry, change Windows services or alter drivers.</p>',
      '</div>'
    ].join('');
    openApplicationWindow('fps-booster', 'FPS Booster', 'FPS', content);
  }


  function resolveBrowserAddress(value) {
    const input = String(value || '').trim();
    if (!input) return 'https://www.google.com/';

    if (/^[a-z][a-z0-9+.-]*:/i.test(input)) {
      try {
        const parsed = new URL(input);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
        return parsed.href;
      } catch (_) {
        return null;
      }
    }

    const looksLikeAddress = /^(localhost|(?:[a-z0-9-]+\.)+[a-z]{2,}|(?:\d{1,3}\.){3}\d{1,3})(:\d+)?(?:[/?#].*)?$/i.test(input);
    if (looksLikeAddress) {
      try {
        return new URL('https://' + input).href;
      } catch (_) {
        return null;
      }
    }

    return 'https://www.google.com/search?q=' + encodeURIComponent(input);
  }

  function setBrowserStatus(message) {
    const status = $('#browserStatus');
    if (status) status.textContent = message;
  }

  function updateBrowserNavigationButtons() {
    const back = $('#browserBack');
    const forward = $('#browserForward');
    if (back) back.disabled = browserHistoryIndex <= 0;
    if (forward) forward.disabled = browserHistoryIndex < 0 || browserHistoryIndex >= browserHistory.length - 1;
  }

  function loadBrowserAddress(value, options = {}) {
    const address = resolveBrowserAddress(value);
    if (!address) {
      setBrowserStatus('Enter a valid http:// or https:// address, or type words to search Google.');
      return null;
    }

    if (Number.isInteger(options.historyIndex)) {
      browserHistoryIndex = options.historyIndex;
    } else {
      browserHistory = browserHistory.slice(0, browserHistoryIndex + 1);
      browserHistory.push(address);
      browserHistoryIndex = browserHistory.length - 1;
    }

    browserCurrentUrl = address;
    const input = $('#browserAddress');
    if (input) input.value = address;
    setBrowserStatus('Ready. Select Open to view this page in a new browser tab.');
    updateBrowserNavigationButtons();
    return address;
  }

  function moveBrowserHistory(direction) {
    const nextIndex = browserHistoryIndex + direction;
    if (nextIndex < 0 || nextIndex >= browserHistory.length) return;
    const address = loadBrowserAddress(browserHistory[nextIndex], {historyIndex: nextIndex});
    if (address) openBrowserInNewTab();
  }

  function openBrowserApp(startUrl = BROWSER_START_URL) {
    stopBrowserFpsMeter();
    const safeStartUrl = resolveBrowserAddress(startUrl) || 'https://www.google.com/';
    const content = [
      '<div class="web-app browser-app">',
      '  <form class="web-toolbar browser-toolbar" id="browserForm" autocomplete="off">',
      '    <button type="button" class="browser-nav-button" id="browserBack" data-browser-action="back" aria-label="Back" title="Back" disabled>←</button>',
      '    <button type="button" class="browser-nav-button" id="browserForward" data-browser-action="forward" aria-label="Forward" title="Forward" disabled>→</button>',
      '    <button type="button" class="browser-nav-button" data-browser-action="reload" aria-label="Open again" title="Open current page again">↗</button>',
      '    <button type="button" class="browser-nav-button" data-browser-action="home" aria-label="Home" title="Home">⌂</button>',
      '    <input id="browserAddress" type="text" inputmode="url" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Search or enter a web address" placeholder="Search Google or enter a web address" value="' + escapeHtml(safeStartUrl) + '">',
      '    <button type="submit" class="browser-go">Open</button>',
      '    <button type="button" class="browser-external" data-browser-action="external" title="Open the address in your normal browser">Open in browser ↗</button>',
      '  </form>',
      '  <p class="web-app-note" id="browserStatus" role="status">Horizon Browser is ready. Websites open in a regular browser tab so they do not get stuck in a blocked frame.</p>',
      '  <main class="browser-start-page">',
      '    <section class="browser-start-card">',
      '      <div class="browser-start-mark" aria-hidden="true">H</div>',
      '      <span class="browser-start-eyebrow">HORIZON BROWSER</span>',
      '      <h2>Search the web</h2>',
      '      <p>Type a website or search words in the address bar above, then select Open. The page will open in your regular browser.</p>',
      '      <button type="button" class="browser-google-button" data-browser-quick="https://www.google.com/">Open Google Search ↗</button>',
      '      <div class="browser-open-fallback" id="browserOpenFallback" hidden>',
      '        <strong>Your browser blocked the new tab.</strong>',
      '        <p>Use this link to open the page.</p>',
      '        <a id="browserOpenLink" href="https://www.google.com/" target="_blank" rel="noopener noreferrer">Open page ↗</a>',
      '      </div>',
      '      <p class="browser-start-footnote">Some websites do not allow embedding inside other pages. Horizon uses your regular browser for those sites.</p>',
      '    </section>',
      '  </main>',
      '</div>'
    ].join('');

    openApplicationWindow('browser', 'Horizon Browser', 'H', content);
    browserHistory = [];
    browserHistoryIndex = -1;
    browserCurrentUrl = safeStartUrl;
    loadBrowserAddress(safeStartUrl);
    const address = $('#browserAddress');
    if (address) address.focus();
  }

  function openBrowserInNewTab(value) {
    const address = typeof value === 'string' ? loadBrowserAddress(value) : browserCurrentUrl;
    if (!address) return;

    const fallback = $('#browserOpenFallback');
    const fallbackLink = $('#browserOpenLink');
    if (fallbackLink) {
      fallbackLink.href = address;
      try {
        fallbackLink.textContent = 'Open ' + new URL(address).hostname + ' ↗';
      } catch (_) {
        fallbackLink.textContent = 'Open page ↗';
      }
    }
    if (fallback) fallback.hidden = true;

    let opened = null;
    try {
      opened = window.open(address, '_blank');
    } catch (_) {
      opened = null;
    }
    if (opened) {
      opened.opener = null;
      setBrowserStatus('Opened ' + new URL(address).hostname + ' in a new browser tab.');
    } else {
      if (fallback) fallback.hidden = false;
      setBrowserStatus('Your browser blocked the new tab. Use the Open page link below or allow pop-ups for this site.');
    }
  }

  function startBrowserFpsMeter() {
    stopBrowserFpsMeter();
    fpsMeterRunning = true;
    fpsMeterFrames = 0;
    fpsMeterLastTime = 0;
    const value = $('#fpsMeterValue');
    const frameTime = $('#fpsMeterFrameTime');
    const state = $('#fpsMeterState');
    if (state) state.textContent = 'Measuring Horizon page frames…';

    const sample = now => {
      if (!fpsMeterRunning || activeAppId !== 'fps-booster' || appWindow.hidden || appWindow.classList.contains('minimized')) {
        stopBrowserFpsMeter();
        return;
      }
      if (!fpsMeterLastTime) fpsMeterLastTime = now;
      fpsMeterFrames += 1;
      const elapsed = now - fpsMeterLastTime;
      if (elapsed >= 1000) {
        const fps = Math.round(fpsMeterFrames * 1000 / elapsed);
        if (value) value.textContent = fps + ' FPS';
        if (frameTime) frameTime.textContent = (elapsed / fpsMeterFrames).toFixed(1) + ' ms';
        if (state) state.textContent = 'Live reading for this browser page';
        fpsMeterFrames = 0;
        fpsMeterLastTime = now;
      }
      fpsMeterRaf = requestAnimationFrame(sample);
    };
    fpsMeterRaf = requestAnimationFrame(sample);
  }

  appWindowBody.addEventListener('click', event => {
    const game = event.target.closest('[data-launch-game]');
    const back = event.target.closest('[data-games-back]');
    const restart = event.target.closest('[data-game-restart]');
    const fpsAction = event.target.closest('[data-fps-action]');
    const graphics = event.target.closest('[data-open-graphics]');
    const browserAction = event.target.closest('[data-browser-action]');
    const browserQuick = event.target.closest('[data-browser-quick]');

    if (browserQuick) openBrowserInNewTab(browserQuick.dataset.browserQuick);

    if (browserAction) {
      const action = browserAction.dataset.browserAction;
      if (action === 'back') moveBrowserHistory(-1);
      if (action === 'forward') moveBrowserHistory(1);
      if (action === 'reload' || action === 'external') openBrowserInNewTab();
      if (action === 'home') openBrowserInNewTab('https://www.google.com/');
    }

    if (game && game.dataset.launchGame === '2048') launch2048Game();
    if (back) {
      const frame = $('#gamesFrame');
      if (frame) frame.src = 'about:blank';
      openGamesApp();
    }
    if (restart) {
      const frame = $('#gamesFrame');
      if (frame) frame.src = './games/2048/index.html';
    }
    if (graphics) openGraphicsAIApp();
    if (fpsAction && fpsAction.dataset.fpsAction === 'start') startBrowserFpsMeter();
    if (fpsAction && fpsAction.dataset.fpsAction === 'stop') stopBrowserFpsMeter();
  });

  appWindowBody.addEventListener('submit', event => {
    if (event.target && event.target.id === 'browserForm') {
      event.preventDefault();
      openBrowserInNewTab($('#browserAddress').value);
    }
  });

  appWindowBody.addEventListener('change', event => {
    if (event.target.matches('#graphicsResolution, #graphicsWorkload')) updateGraphicsRecommendation();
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

  const DESKTOP_ICON_POSITION_KEY = 'horizon.desktopIconPositions.v1';
  let suppressDesktopClickUntil = 0;

  function clampDesktopIconPosition(icon, left, top, area) {
    const maxLeft = Math.max(0, area.clientWidth - icon.offsetWidth);
    const maxTop = Math.max(0, area.clientHeight - icon.offsetHeight);
    return {
      left: Math.max(0, Math.min(maxLeft, left)),
      top: Math.max(0, Math.min(maxTop, top))
    };
  }

  function readDesktopIconPositions() {
    try {
      const saved = localStorage.getItem(DESKTOP_ICON_POSITION_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch (_) {
      return {};
    }
  }

  function saveDesktopIconPositions(silent = false) {
    const area = $('#desktopIcons');
    if (!area) return;
    const positions = {};
    $('.desktop-icon', area).forEach(icon => {
      positions[icon.dataset.desktopItem] = {
        left: Number.parseFloat(icon.style.left) || 0,
        top: Number.parseFloat(icon.style.top) || 0
      };
    });
    try {
      localStorage.setItem(DESKTOP_ICON_POSITION_KEY, JSON.stringify(positions));
    } catch (_) {
      if (!silent) showToast('This browser did not allow saving icon positions.');
    }
  }

  function initializeDesktopIcons() {
    const area = $('#desktopIcons');
    if (!area) return;
    const icons = $('.desktop-icon', area);
    const saved = readDesktopIconPositions();
    const rowCount = Math.max(1, Math.floor((area.clientHeight + 10) / 88));

    icons.forEach((icon, index) => {
      const stored = saved && saved[icon.dataset.desktopItem];
      const defaultPosition = {
        left: Math.floor(index / rowCount) * 88,
        top: (index % rowCount) * 88
      };
      const position = stored && Number.isFinite(stored.left) && Number.isFinite(stored.top)
        ? clampDesktopIconPosition(icon, stored.left, stored.top, area)
        : clampDesktopIconPosition(icon, defaultPosition.left, defaultPosition.top, area);
      icon.style.left = position.left + 'px';
      icon.style.top = position.top + 'px';
    });
  }

  function keepDesktopIconsInView() {
    const area = $('#desktopIcons');
    if (!area || desktop.hidden) return;
    $('.desktop-icon', area).forEach(icon => {
      const position = clampDesktopIconPosition(
        icon,
        Number.parseFloat(icon.style.left) || 0,
        Number.parseFloat(icon.style.top) || 0,
        area
      );
      icon.style.left = position.left + 'px';
      icon.style.top = position.top + 'px';
    });
    saveDesktopIconPositions(true);
  }

  $('#desktopIcons').addEventListener('pointerdown', event => {
    const icon = event.target.closest('.desktop-icon');
    if (!icon || event.button !== 0) return;

    const area = $('#desktopIcons');
    const startX = event.clientX;
    const startY = event.clientY;
    const startLeft = Number.parseFloat(icon.style.left) || 0;
    const startTop = Number.parseFloat(icon.style.top) || 0;
    const pointerId = event.pointerId;
    let moved = false;

    const onMove = moveEvent => {
      if (moveEvent.pointerId !== pointerId) return;
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      if (!moved && Math.hypot(deltaX, deltaY) < 5) return;
      moved = true;
      moveEvent.preventDefault();
      icon.classList.add('dragging');
      const next = clampDesktopIconPosition(icon, startLeft + deltaX, startTop + deltaY, area);
      icon.style.left = next.left + 'px';
      icon.style.top = next.top + 'px';
    };

    const finish = upEvent => {
      if (upEvent && upEvent.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      icon.classList.remove('dragging');
      if (moved) {
        suppressDesktopClickUntil = Date.now() + 450;
        $('.desktop-icon', area).forEach(item => item.classList.toggle('selected', item === icon));
        saveDesktopIconPositions();
      }
    };

    window.addEventListener('pointermove', onMove, {passive:false});
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  });

  $('#desktopIcons').addEventListener('click', event => {
    if (Date.now() < suppressDesktopClickUntil) {
      event.preventDefault();
      return;
    }
    const icon = event.target.closest('[data-desktop-item]');
    if (!icon) return;
    $('.desktop-icon').forEach(item => item.classList.toggle('selected', item === icon));
  });
  $('#desktopIcons').addEventListener('dblclick', event => {
    if (Date.now() < suppressDesktopClickUntil) return;
    const icon = event.target.closest('[data-desktop-item]');
    if (!icon) return;
    if (icon.dataset.desktopItem === 'settings') {
      navigate('overview');
    } else if (icon.dataset.desktopItem === 'recycle-bin' || icon.dataset.desktopItem === 'this-pc') {
      openSystemWindow(icon.dataset.desktopItem);
    } else if (icon.dataset.desktopItem === 'browser') {
      openBrowserApp();
    } else if (icon.dataset.desktopItem === 'games') {
      openGamesApp();
    } else if (icon.dataset.desktopItem === 'efootball') {
      openEFootballApp();
    } else if (icon.dataset.desktopItem === 'graphics-ai') {
      openGraphicsAIApp();
    } else if (icon.dataset.desktopItem === 'fps-booster') {
      openFPSBoosterApp();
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
    else if (icon.dataset.desktopItem === 'browser') openBrowserApp();
    else if (icon.dataset.desktopItem === 'games') openGamesApp();
    else if (icon.dataset.desktopItem === 'efootball') openEFootballApp();
    else if (icon.dataset.desktopItem === 'graphics-ai') openGraphicsAIApp();
    else if (icon.dataset.desktopItem === 'fps-booster') openFPSBoosterApp();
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

  $$('[data-app-action]').forEach(button => {
    button.addEventListener('click', () => {
      const action = button.dataset.appAction;
      if (action === 'close') closeWindow(appWindow);
      if (action === 'minimize') {
        stopBrowserFpsMeter();
        appWindow.classList.add('minimized');
        $('#appLauncher').classList.remove('active');
      }
      if (action === 'maximize') toggleWindowMaximize(appWindow, button);
    });
  });

  $('#appLauncher').addEventListener('click', () => {
    restoreWindow(appWindow);
    $('#appLauncher').classList.add('active');
  });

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
    } else if (app && app.dataset.startApp === 'Browser') {
      openBrowserApp();
    } else if (app && app.dataset.startApp === 'Games') {
      openGamesApp();
    } else if (app && app.dataset.startApp === 'eFootball') {
      openEFootballApp();
    } else if (app && app.dataset.startApp === 'Graphics AI') {
      openGraphicsAIApp();
    } else if (app && app.dataset.startApp === 'FPS Booster') {
      openFPSBoosterApp();
    } else if (app) showToast(app.dataset.startApp + ' is a Start-menu preview shortcut.');
    if (recommendation) showToast(recommendation.dataset.recommendation + ' is a sample recommended item.');
    if (action) showToast(action.dataset.startAction === 'power' ? 'Power options are visual only in this preview.' : 'This Start-menu section is a visual preview.');
  });

  $('[data-taskbar-action]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.taskbarAction === 'Browser') openBrowserApp();
    else showToast(button.dataset.taskbarAction + ' is shown for desktop styling only.');
  }));

  $('#quickSettingsButton').addEventListener('click', () => {
    const willOpen = quickPanel.hidden;
    closeFlyouts();
    quickPanel.hidden = !willOpen;
    $('#quickSettingsButton').setAttribute('aria-expanded', String(willOpen));
  });
  $('#closeQuickPanel').addEventListener('click', closeFlyouts);

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l' && activeAppId === 'browser') {
      event.preventDefault();
      const address = $('#browserAddress');
      if (address) { address.focus(); address.select(); }
    }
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
      if (query.includes('efootball')) openEFootballApp();
      else if (query.includes('browser') || query.includes('edge') || query.includes('google') || query.includes('web')) openBrowserApp();
      else if (query.includes('2048') || query.includes('game')) openGamesApp();
      else if (query.includes('dlss') || query.includes('graphics')) openGraphicsAIApp();
      else if (query.includes('fps') || query.includes('boost')) openFPSBoosterApp();
      else if (!query || query.includes('setting') || query.includes('personal')) navigate('personalize');
      else showToast('No matching app was found in this preview.');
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
    keepDesktopIconsInView();
    [settingsWindow, systemWindow, filePreviewWindow, appWindow].forEach(win => {
      if (!win || win.hidden || win.classList.contains('minimized') || win.classList.contains('maximized')) return;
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