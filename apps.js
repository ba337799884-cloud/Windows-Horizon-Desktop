(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const win = $('#appWindow');
  const body = $('#appWindowBody');
  const launcher = $('#appLauncher');
  const toast = $('#desktopToast');
  if (!win || !body || !launcher) { console.error('Horizon apps: app window markup is missing.'); return; }
  const gameRepo = 'https://github.com/beforeblazergithub/BlazerGames';
  const gameUrl = 'https://cdn.jsdelivr.net/gh/beforeblazergithub/BlazerGames@main/games/2048/index.html';
  const nvidiaUrl = 'https://www.nvidia.com/en-us/software/nvidia-app/';
  const fpsRepo = 'https://github.com/Icaruk/open-perf-hud';
  const startWebUrl = 'https://www.google.com/goto?url=CAESXgHEIkXXtxM4se6RtrXZO2uZwia51IilPjGX0N_wdd5dhuyOL2hX4GuWk8gSqSyfkTTDJ4tDdZtMOycCfG80FvdDRRJJ16wzF0AA1Vgx5fZVu93MUWc6zmzFH5AKfUo&gsessionid=TP-DIV9uWZ8LLZg1y01WT-byLLAuWSOcbYlg4quMuN8uknuD9GT8iA';
  let activeApp = ''; let z = 50; let toastTimer = 0;
  function notify(message) { if (!toast) return; toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2500); }
  function center() { win.style.left = '50%'; win.style.top = '50%'; win.style.right = 'auto'; win.style.bottom = 'auto'; win.style.width = ''; win.style.height = ''; win.style.transform = 'translate(-50%, -50%)'; }
  function focus() { if (!win.hidden && !win.classList.contains('minimized')) win.style.zIndex = String(++z); }
  function open(name) { const wasHidden = win.hidden; activeApp = name; $('#appWindowTitle').textContent = name === 'Edge' ? 'Microsoft Edge' : name; $('#appWindowIcon').textContent = name === 'Games' ? 'G' : name === 'FPS Booster' ? '↗' : name === 'Edge' ? 'E' : '✦'; body.innerHTML = name === 'Edge' ? webMarkup() : name === 'Games' ? gamesMarkup() : name === 'Graphics AI' ? graphicsMarkup() : fpsBoosterMarkup(); win.hidden = false; win.classList.remove('minimized'); if (wasHidden) center(); launcher.hidden = false; launcher.classList.add('active'); closeStart(); focus(); if (name === 'Games') attachGames(); else if (name === 'Graphics AI') attachGraphics(); else if (name === 'FPS Booster') attachFpsBooster(); else attachWeb(); }
  function closeStart() { const menu = $('#startMenu'); const start = $('#startButton'); if (menu) menu.hidden = true; if (start) start.setAttribute('aria-expanded', 'false'); }
  function close() { const frame = $('#gamesFrame', body); if (frame) frame.src = 'about:blank'; const webFrame = $('#webFrame', body); if (webFrame) webFrame.src = 'about:blank'; win.hidden = true; win.classList.remove('minimized', 'maximized'); ['left','top','right','bottom','width','height','transform'].forEach(k => win.style[k] = ''); delete win.dataset.restoreGeometry; launcher.hidden = true; launcher.classList.remove('active'); activeApp = ''; }
  function minimize() { win.classList.add('minimized'); launcher.classList.remove('active'); }
  function maximize(button) { if (!win.classList.contains('maximized')) { const r = win.getBoundingClientRect(); win.dataset.restore = JSON.stringify({left:r.left,top:r.top,width:r.width,height:r.height}); win.classList.add('maximized'); ['left','top','right','bottom','width','height','transform'].forEach(k => win.style[k] = ''); } else { let p = null; try { p = JSON.parse(win.dataset.restore || 'null'); } catch (_) {} win.classList.remove('maximized'); if (p) { win.style.left = p.left+'px'; win.style.top = p.top+'px'; win.style.right='auto'; win.style.bottom='auto'; win.style.width=p.width+'px'; win.style.height=p.height+'px'; win.style.transform='none'; } else center(); delete win.dataset.restore; } if (button) button.setAttribute('aria-label', win.classList.contains('maximized') ? 'Restore window' : 'Maximize window'); focus(); }
  function webMarkup() { return "<div class='web-app'><div class='web-toolbar'><input id='webAddress' type='url' aria-label='Website address' spellcheck='false'><button type='button' id='webGo'>Go</button><button type='button' id='webReload'>Reload</button><button type='button' id='webExternal'>Open in new tab</button></div><p class='web-app-note'>Your Google redirect is preloaded. Some websites block being displayed inside another page. Use Open in new tab if the page does not appear.</p><iframe id='webFrame' title='Website opened inside Horizon' sandbox='allow-scripts allow-same-origin allow-forms allow-popups allow-downloads' referrerpolicy='no-referrer'></iframe></div>"; }
  function attachWeb() { const address=$('#webAddress',body); const frame=$('#webFrame',body); const load=()=>{ let parsed; try{parsed=new URL(address.value);}catch(_){notify('Enter a valid website address.');return;} if(parsed.protocol!=='https:' && parsed.protocol!=='http:'){notify('Only web addresses are supported.');return;} address.value=parsed.href; frame.src=parsed.href; }; address.value=startWebUrl; frame.src=startWebUrl; $('#webGo',body).addEventListener('click',load); address.addEventListener('keydown',event=>{if(event.key==='Enter')load();}); $('#webReload',body).addEventListener('click',()=>{try{frame.contentWindow.location.reload();}catch(_){frame.src=address.value;}}); $('#webExternal',body).addEventListener('click',()=>{const tab=window.open(address.value,'_blank','noopener,noreferrer');if(!tab)notify('Your browser blocked the new tab.');}); }

  function gamesMarkup() { return "<div class='app-content'><div class='games-app'><header class='games-heading'><div><span class='games-eyebrow'>HORIZON GAMES</span><h2>Game library</h2><p>Only games from the GitHub repository you selected appear here.</p></div><a class='games-source-link' href='"+gameRepo+"' target='_blank' rel='noopener noreferrer'>Source repository ↗</a></header><div class='games-card-grid' id='gamesLibrary'><article class='games-card'><div class='games-card-art'><div class='game-2048-art'><span>2</span><span>0</span><span>4</span><span>8</span></div></div><div class='games-card-copy'><span class='games-card-kicker'>NUMBER PUZZLE</span><h3>2048</h3><p>Join matching number tiles and build larger numbers.</p><div class='games-card-actions'><button type='button' id='play2048'>Play in this window</button><a href='"+gameRepo+"/tree/main/games/2048' target='_blank' rel='noopener noreferrer'>Game source</a></div><small>Included under its MIT license. <a href='"+gameRepo+"/blob/main/games/2048/LICENSE.txt' target='_blank' rel='noopener noreferrer'>View license</a>.</small></div></article></div><p class='games-source-note'>Only 2048 is included in this catalog.</p><section class='games-player' id='gamesPlayer' hidden><div class='games-player-toolbar'><button type='button' id='gamesBack'>← Game library</button><strong>2048</strong><a href='"+gameUrl+"' target='_blank' rel='noopener noreferrer'>Open separately ↗</a><button type='button' id='gamesReload'>Reload</button></div><iframe id='gamesFrame' title='2048 game from BlazerGames' loading='lazy' sandbox='allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-fullscreen' allow='fullscreen' referrerpolicy='no-referrer'></iframe></section></div></div>"; }
  function graphicsMarkup() { return "<div class='app-content'><div class='graphics-app'><header class='graphics-heading'><span class='graphics-eyebrow'>PERFORMANCE CENTER</span><h2>Graphics AI</h2><p>Choose what is happening to get safe suggestions. This helper cannot change your computer settings.</p></header><div class='graphics-status-grid'><div class='graphics-status-card'><span>Mode</span><strong>Safe recommendations</strong><small>No registry edits, driver changes, or system scripts.</small></div><div class='graphics-status-card'><span>Live game FPS access</span><strong>Not available in a webpage</strong><small>This page cannot read another game's FPS or GPU usage.</small></div></div><section class='graphics-advisor'><div class='graphics-advisor-title'><span class='graphics-ai-icon'>✦</span><div><h3>Smart graphics helper</h3><p>Suggestions are generated locally from your choices, not by a remote AI model.</p></div></div><label class='graphics-field'>What are you noticing?<select id='graphicsProblem'><option value='low'>Low FPS</option><option value='stutter'>Stuttering or sudden lag</option><option value='blurry'>Blurry graphics</option><option value='hot'>High heat or loud fans</option></select></label><label class='graphics-field'>What matters most?<select id='graphicsGoal'><option value='balanced'>Balance graphics and FPS</option><option value='fps'>Higher FPS</option><option value='quality'>Better image quality</option></select></label><div class='graphics-recommendation' id='graphicsRecommendation' aria-live='polite'></div><button type='button' class='graphics-primary' id='copyGraphicsTips'>Copy these tips</button></section><section class='graphics-guide'><h3>Real AI graphics features</h3><p>DLSS works through supported games and NVIDIA drivers. This browser app cannot add DLSS to every game or turn it on globally.</p><div class='graphics-guide-row'><strong>NVIDIA App</strong><span>Check supported game optimizations, driver updates, and DLSS options.</span><a href='"+nvidiaUrl+"' target='_blank' rel='noopener noreferrer'>Official NVIDIA App ↗</a></div><div class='graphics-guide-row'><strong>DLSS mode</strong><span>For supported games, try Balanced first. Try Performance if FPS is still low, or Quality if image detail matters more.</span></div><div class='graphics-guide-row'><strong>Frame Generation</strong><span>Use it only when your game and GPU support it. It can smooth displayed motion but does not replace a healthy base frame rate.</span></div><div class='graphics-guide-row'><strong>Heavy settings</strong><span>If FPS is low, test lower ray tracing and shadows one step at a time.</span></div></section><section class='graphics-guide'><h3>GitHub FPS monitor</h3><p>Open Perf HUD is an open-source FPS and system monitor. It measures performance; it is not an FPS booster, and this webpage cannot run its Windows program.</p><a class='graphics-github-link' href='"+fpsRepo+"' target='_blank' rel='noopener noreferrer'>View Open Perf HUD on GitHub ↗</a></section><p class='graphics-safety-note'>Keep Windows Security, Firewall, Secure Boot, and Windows Update enabled. Avoid unknown one-click booster scripts.</p></div></div>"; }
  function fpsBoosterMarkup() { return "<div class='app-content'><div class='graphics-app'><header class='graphics-heading'><span class='graphics-eyebrow'>PERFORMANCE CENTER</span><h2>FPS Booster</h2><p>Safe steps to reduce lag. This app does not secretly change Windows, drivers, or game files.</p></header><div class='graphics-status-grid'><div class='graphics-status-card'><span>What this app can do</span><strong>Guide and monitor links</strong><small>Help you choose safe settings to test.</small></div><div class='graphics-status-card'><span>What it cannot do</span><strong>Boost a running game from a webpage</strong><small>The browser cannot access another game process or GPU controls.</small></div></div><section class='graphics-advisor'><div class='graphics-advisor-title'><span class='graphics-ai-icon'>↗</span><div><h3>Safe FPS recommendations</h3><p>Choose your problem and the app will show steps to try.</p></div></div><label class='graphics-field'>Main problem<select id='fpsProblem'><option value='low'>FPS is too low</option><option value='stutter'>The game stutters</option><option value='heat'>The laptop gets too hot</option></select></label><label class='graphics-field'>Priority<select id='fpsGoal'><option value='balanced'>Balanced</option><option value='fps'>More FPS</option></select></label><div class='graphics-recommendation' id='fpsRecommendation' aria-live='polite'></div></section><section class='graphics-guide'><h3>Open-source FPS monitor</h3><p>Open Perf HUD is a GitHub project that displays FPS and hardware statistics. It is a monitor, not an FPS booster. Review its source and permissions before deciding whether to use separate Windows software.</p><a class='graphics-github-link' href='https://github.com/Icaruk/open-perf-hud' target='_blank' rel='noopener noreferrer'>View Open Perf HUD on GitHub ↗</a></section><section class='graphics-guide'><h3>Real NVIDIA optimization</h3><p>Use supported features through the official NVIDIA App and the graphics menu inside each compatible game.</p><a class='graphics-github-link' href='https://www.nvidia.com/en-us/software/nvidia-app/' target='_blank' rel='noopener noreferrer'>Official NVIDIA App ↗</a></section><p class='graphics-safety-note'>Keep Windows Security, Firewall, Secure Boot, and Windows Update enabled. Avoid random registry, PowerShell, or one-click booster scripts.</p></div></div>"; }

  function attachFpsBooster() { const problem=$('#fpsProblem',body); const goal=$('#fpsGoal',body); const output=$('#fpsRecommendation',body); const update=()=>{ if(problem.value==='low' && goal.value==='fps') output.innerHTML='<strong>Try these FPS-first steps</strong><ul><li>Use DLSS Balanced, then Performance in a supported game.</li><li>Lower ray tracing and shadows by one level.</li><li>Try Frame Generation only if your game supports it.</li></ul>'; else if(problem.value==='low') output.innerHTML='<strong>Try these balanced steps</strong><ul><li>Start with DLSS Balanced in a supported game.</li><li>Reduce one demanding graphics setting at a time.</li><li>Compare image quality and FPS after each change.</li></ul>'; else if(problem.value==='stutter') output.innerHTML='<strong>Check for stutter</strong><ul><li>Close apps and browser tabs you are not using.</li><li>Check available drive space.</li><li>Let shader compilation finish after updates.</li><li>Check whether downloads or updates are running.</li></ul>'; else output.innerHTML='<strong>Reduce heat</strong><ul><li>Use a hard, flat surface and keep cooling vents clear.</li><li>Try Balanced power mode if temperatures are too high.</li><li>Reduce demanding settings or set a stable FPS cap.</li><li>Let the laptop cool between long sessions.</li></ul>'; }; problem.addEventListener('change',update); goal.addEventListener('change',update); update(); }

  function advice(problem, goal) {
    if (problem === 'low' && goal === 'fps') return '<strong>FPS-first suggestions</strong><ul><li>Try DLSS Balanced, then Performance in supported games.</li><li>Lower ray tracing and shadows one level.</li><li>Try Frame Generation only if your game supports it.</li></ul>';
    if (problem === 'low' && goal === 'quality') return '<strong>Image-quality suggestions</strong><ul><li>Try DLSS Quality in supported games.</li><li>Lower ray tracing one level before lowering texture quality.</li><li>Keep output resolution matched to your display.</li></ul>';
    if (problem === 'low') return '<strong>Balanced suggestions</strong><ul><li>Try DLSS Balanced in supported games.</li><li>Lower ray tracing or shadows one step.</li><li>Compare FPS and image quality after each change.</li></ul>';
    if (problem === 'stutter') return '<strong>Stutter checks</strong><ul><li>Close browser tabs and programs you are not using.</li><li>Check that the game drive has free storage.</li><li>Let shader compilation finish after game or driver updates.</li><li>Check whether downloads are running in the background.</li></ul>';
    if (problem === 'blurry') return '<strong>Image clarity suggestions</strong><ul><li>Try DLSS Quality instead of Performance.</li><li>Set game output resolution to match your display.</li><li>Adjust sharpening gently.</li></ul>';
    return '<strong>Heat and fan-noise suggestions</strong><ul><li>Use the laptop on a hard, flat surface with vents unobstructed.</li><li>Try Balanced power mode if heat or fan noise is too high.</li><li>Reduce ray tracing or cap FPS if the laptop runs very hot.</li><li>Let it cool before another long session.</li></ul>';
  }
  function attachGames() {
    const library = $('#gamesLibrary', body); const player = $('#gamesPlayer', body); const frame = $('#gamesFrame', body);
    $('#play2048', body).addEventListener('click', () => { player.hidden=false; library.hidden=true; $('.games-source-note', body).hidden=true; frame.src=gameUrl; });
    $('#gamesBack', body).addEventListener('click', () => { frame.src='about:blank'; player.hidden=true; library.hidden=false; $('.games-source-note', body).hidden=false; });
    $('#gamesReload', body).addEventListener('click', () => { frame.src='about:blank'; setTimeout(() => { if (!player.hidden) frame.src=gameUrl; }, 50); });
  }
  function attachGraphics() {
    const problem=$('#graphicsProblem',body); const goal=$('#graphicsGoal',body); const box=$('#graphicsRecommendation',body);
    const update=()=>{ box.innerHTML=advice(problem.value,goal.value); };
    problem.addEventListener('change',update); goal.addEventListener('change',update); update();
    $('#copyGraphicsTips',body).addEventListener('click',async()=>{
      try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(box.innerText); notify('Graphics tips copied.'); }
        else { const t=document.createElement('textarea'); t.value=box.innerText; t.style.position='fixed'; t.style.opacity='0'; document.body.appendChild(t); t.select(); const ok=document.execCommand('copy'); t.remove(); notify(ok?'Graphics tips copied.':'Copy is not supported here.'); }
      } catch (_) { notify('Copy is not available in this browser.'); }
    });
  }
  function notify(message) { if (!toast) return; toast.textContent=message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),2400); }
  $('[data-start-app="Edge"],[data-start-app="Games"],[data-start-app="Graphics AI"],[data-start-app="FPS Booster"]').forEach(button => {
    button.addEventListener('click',event=>{ event.preventDefault(); event.stopPropagation(); open(button.dataset.startApp); });
  });
  const appSearch = $('#startSearch');
  if (appSearch) appSearch.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    const query = event.currentTarget.value.trim().toLowerCase();
    const match = query === 'games' || query === 'game' ? 'Games' :
      query.includes('fps') || query.includes('booster') ? 'FPS Booster' :
      query.includes('graphics') ? 'Graphics AI' :
      query.includes('edge') ? 'Edge' : '';
    if (!match) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const wasClosed = win.hidden;
    activeApp = match;
    $('#appWindowTitle').textContent = match;
    $('#appWindowIcon').textContent = match === 'Games' ? 'G' : match === 'FPS Booster' ? '↗' : match === 'Edge' ? 'E' : '✦';
    body.innerHTML = match === 'Edge' ? webMarkup() : match === 'Games' ? gamesMarkup() : match === 'Graphics AI' ? graphicsMarkup() : fpsBoosterMarkup();
    win.hidden = false;
    win.classList.remove('minimized');
    if (wasClosed) center();
    launcher.hidden = false;
    launcher.classList.add('active');
    closeStart();
    focus();
    if (match === 'Games') attachGames();
    else if (match === 'Graphics AI') attachGraphics();
    else if (match === 'FPS Booster') attachFpsBooster();
    else attachWeb();
    event.currentTarget.value = '';
  }, true);

  const edgeTaskbar = $('[data-taskbar-action="Microsoft Edge"]');
  if (edgeTaskbar) edgeTaskbar.addEventListener('click', event => { event.preventDefault(); event.stopImmediatePropagation(); open('Edge'); }, true);
  appLauncher.addEventListener('click',()=>{ winRestore(); });
  function winRestore() { const hidden=win.hidden; win.hidden=false; win.classList.remove('minimized'); if (hidden) center(); focus(); launcher.classList.add('active'); }
  $$('[data-app-action]').forEach(button=>button.addEventListener('click',()=>{
    const action=button.dataset.appAction;
    if(action==='close') close();
    if(action==='minimize') minimize();
    if(action==='maximize') maximize(button);
  }));
  const appTitlebar = $('[data-window-drag="app"]', win);
  if (appTitlebar) appTitlebar.addEventListener('dblclick', event => {
    if (event.target.closest('button')) return;
    maximize($('[data-app-action="maximize"]', win));
  });
  window.addEventListener('resize',()=>{if(win.hidden||win.classList.contains('minimized')||win.classList.contains('maximized'))return;const r=win.getBoundingClientRect();if(r.right>innerWidth||r.bottom>innerHeight-45)center();});
})();