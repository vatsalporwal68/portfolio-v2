/* =========================================================
   VATSAL PORWAL — Live Multi-Agent Build Engine (builder.js)
   Assembles the portfolio live using colorful AI agent cursors
   on a simulated clock with touring, speed (1x/2x/4x), pause,
   skip, replay, pixel rulers, selection boxes & particle finale.
   ========================================================= */

(function () {
  'use strict';

  var AGENT_NAMES = [
    'Agent-01', 'SqlBot', 'PyNode', 'Synth', 'Vector', 'Kernel',
    'Trace', 'Patch', 'Shard', 'Pulse', 'Nova', 'Helix',
    'Drift', 'Relay', 'Apex', 'Delta', 'Orbit', 'Nexus',
    'Cortex', 'Flux', 'Byte', 'Cipher', 'Forge', 'Prism',
    'Echo', 'Velo', 'Grid', 'Axis', 'Spark', 'Loom'
  ];

  var AGENT_COLORS = [
    '#e5222d', '#3b82f6', '#10b981', '#f59e0b', '#a855f7', '#06b6d4',
    '#ec4899', '#f97316', '#22c55e', '#6366f1', '#14b8a6', '#ef4444'
  ];

  var SPEEDS = [1, 2, 4];
  var BAND_SIZE = 60;

  // DOM refs
  var overlay = document.getElementById('agentOverlay');
  var rulerTop = document.getElementById('rulerTop');
  var rulerLeft = document.getElementById('rulerLeft');
  var rulerCorner = document.getElementById('rulerCorner');
  var regMarks = document.getElementById('regMarks');
  var barAvatars = document.getElementById('barAvatars');
  var barStatus = document.getElementById('barStatus');
  var barProgressFill = document.getElementById('barProgressFill');
  var barControls = document.getElementById('barControls');
  var tourBtn = document.getElementById('tourBtn');
  var speedBtn = document.getElementById('speedBtn');
  var pauseBtn = document.getElementById('pauseBtn');
  var skipBtn = document.getElementById('skipBtn');
  var replayBtn = document.getElementById('replayBtn');

  // Check skip conditions
  var params = new URLSearchParams(window.location.search);
  var isMobile = window.innerWidth < 640;
  var INITIAL_AGENTS = isMobile ? 6 : 12;
  var MAX_AGENTS = isMobile ? 12 : 30;
  var skipOnBoot = params.has('nobuild') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // State
  var layers = [];
  var agents = [];
  var particles = [];
  var running = false;
  var finished = false;
  var paused = false;
  var touring = true;
  var speedIdx = 0;
  var speed = 1;
  var simTime = 0; // ms
  var lastFrame = 0;
  var nextSpawnTime = 2000;
  var builtCount = 0;
  var totalCount = 0;
  var rafId = null;
  var finaleActive = false;
  var finaleStart = 0;

  // Build fixed pixel rulers
  function buildRulers() {
    if (!rulerTop || !rulerLeft) return;
    rulerTop.innerHTML = '';
    rulerLeft.innerHTML = '';
    var w = Math.max(window.innerWidth, 1600);
    var h = Math.max(window.innerHeight, 1000);
    for (var x = 0; x < w; x += 100) {
      var tx = document.createElement('span');
      tx.className = 'ruler-tick-x';
      tx.style.left = x + 'px';
      tx.textContent = x;
      rulerTop.appendChild(tx);
    }
    for (var y = 0; y < h; y += 100) {
      var ty = document.createElement('span');
      ty.className = 'ruler-tick-y';
      ty.style.top = y + 'px';
      ty.textContent = y;
      rulerLeft.appendChild(ty);
    }
  }
  buildRulers();
  window.addEventListener('resize', buildRulers);

  function setRulersVisible(visible) {
    if (rulerTop) rulerTop.classList.toggle('is-faded', !visible);
    if (rulerLeft) rulerLeft.classList.toggle('is-faded', !visible);
    if (rulerCorner) rulerCorner.classList.toggle('is-faded', !visible);
    if (regMarks) regMarks.classList.toggle('is-faded', !visible);
  }

  function applySpeedAndPause() {
    document.documentElement.style.setProperty('--speed', String(speed));
    document.documentElement.dataset.buildPaused = String(paused);
    var playState = paused ? 'paused' : 'running';
    document.querySelectorAll('.pulse-dot').forEach(function (el) {
      el.style.animationPlayState = playState;
    });
  }

  function formatTagLabel(el, rect) {
    var tag = el.tagName.toLowerCase();
    var cls = '';
    if (typeof el.className === 'string' && el.className.trim()) {
      var parts = el.className.trim().split(/\s+/).filter(function (c) {
        return c !== 'b' && c !== 'build-hidden';
      });
      if (parts.length) cls = '.' + parts[0];
    }
    return tag + cls + ' · ' + Math.round(rect.width) + ' × ' + Math.round(rect.height);
  }

  function getDocRect(el) {
    var r = el.getBoundingClientRect();
    return {
      left: r.left + window.scrollX,
      top: r.top + window.scrollY,
      width: Math.max(8, r.width),
      height: Math.max(8, r.height)
    };
  }

  function detectKind(el) {
    if (el.closest('#heroBgWord') && el.tagName === 'SPAN') return 'hero-letter';
    var explicit = el.dataset.bKind;
    if (explicit === 'visual') return 'visual';
    if (explicit === 'container') return 'container';
    var tag = el.tagName.toLowerCase();
    if (tag === 'img' || tag === 'svg' || tag === 'canvas') return 'visual';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'p' || tag === 'a' || tag === 'button' || tag === 'li' || tag === 'span') return 'text';
    return 'container';
  }

  // Collect buildable layers
  function collectLayers() {
    var candidates = document.querySelectorAll(
      '#siteHeader, #siteHeader a, #siteHeader button, #siteHeader .status-pill,' +
      '#heroBgWord span,' +
      'main .b, main h1, main h2, main h3, main p, main li, main a.btn, main button, main .chip, main .wordmark-strip span,' +
      '.site-footer, .site-footer .footer-meta span, .site-footer .footer-meta a, .site-footer .footer-wordmark'
    );

    var collected = [];
    var nonContainerSet = new Set();

    candidates.forEach(function (el, domIdx) {
      if (el.closest('#demoModal') || el.closest('#builderBar') || el.closest('#mobileDrawer')) return;
      // Skip hidden elements
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      var rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;

      // Skip children of already-collected non-container elements
      var parent = el.parentElement;
      while (parent) {
        if (nonContainerSet.has(parent)) return;
        parent = parent.parentElement;
      }

      var kind = detectKind(el);
      if (kind !== 'container') {
        nonContainerSet.add(el);
      }

      collected.push({
        el: el,
        domIdx: domIdx,
        kind: kind,
        rect: getDocRect(el),
        status: 'pending', // pending | active | done
        progress: 0,
        savedStyle: {
          clipPath: el.style.clipPath,
          filter: el.style.filter,
          transform: el.style.transform,
          transformOrigin: el.style.transformOrigin,
          opacity: el.style.opacity,
          transition: el.style.transition
        }
      });
    });

    // Sort top-to-bottom in ~60px bands, DOM order inside each band
    collected.sort(function (a, b) {
      var bandA = Math.floor(a.rect.top / BAND_SIZE);
      var bandB = Math.floor(b.rect.top / BAND_SIZE);
      if (bandA !== bandB) return bandA - bandB;
      return a.domIdx - b.domIdx;
    });

    return collected;
  }

  function createCursorEl(name, color) {
    var wrap = document.createElement('div');
    wrap.className = 'agent-cursor';
    wrap.innerHTML =
      '<svg width="20" height="22" viewBox="0 0 20 22" fill="none">' +
        '<path d="M2 1.5L17.5 11.2L10.3 12.6L13.5 19.3L10.6 20.6L7.4 13.9L2.2 18.2V1.5Z" fill="' + color + '" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>' +
      '</svg>' +
      '<span class="agent-tag" style="background:' + color + '">' + name + '</span>';
    return wrap;
  }

  function createSelBox(color, label) {
    var box = document.createElement('div');
    box.className = 'sel-box';
    box.style.setProperty('--c', color);
    box.innerHTML =
      '<span class="corner tl"></span><span class="corner tr"></span>' +
      '<span class="corner bl"></span><span class="corner br"></span>' +
      '<span class="sel-label">' + label + '</span>' +
      '<div class="sel-prog"></div>';
    return box;
  }

  function spawnAgent(fromLeft) {
    var idx = agents.length;
    if (idx >= MAX_AGENTS) return null;
    var name = AGENT_NAMES[idx % AGENT_NAMES.length];
    var color = AGENT_COLORS[idx % AGENT_COLORS.length];
    var el = createCursorEl(name, color);
    overlay.appendChild(el);

    var startY = window.scrollY + 80 + Math.random() * Math.max(200, window.innerHeight - 180);
    var startX = fromLeft ? -40 - Math.random() * 80 : Math.random() * window.innerWidth;

    var agent = {
      idx: idx,
      name: name,
      color: color,
      el: el,
      x: startX,
      y: startY,
      state: 'idle', // idle | flying | building | resting | fleeing
      task: null,
      selBox: null,
      selProg: null,
      flyStart: 0,
      flyDur: 400,
      p0: { x: startX, y: startY },
      pc: { x: startX, y: startY },
      p1: { x: startX, y: startY },
      buildStart: 0,
      buildDur: 500,
      restUntil: 0,
      vx: 0,
      vy: 0
    };

    agents.push(agent);
    updateAvatars();
    return agent;
  }

  function updateAvatars() {
    if (!barAvatars) return;
    var shown = Math.min(agents.length, 5);
    if (barAvatars.children.length === shown) return;
    barAvatars.innerHTML = '';
    for (var i = 0; i < shown; i++) {
      var dot = document.createElement('span');
      dot.className = 'bar-avatar';
      dot.style.background = agents[i].color;
      barAvatars.appendChild(dot);
    }
  }

  function updateBar() {
    var pct = totalCount ? (builtCount / totalCount) * 100 : 100;
    if (barProgressFill) barProgressFill.style.width = pct.toFixed(1) + '%';
    if (!finished && barStatus) {
      barStatus.textContent = agents.length + ' agents · ' + builtCount + ' / ' + totalCount + ' layers';
    }
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function quadBezier(p0, pc, p1, t) {
    var inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * pc.x + t * t * p1.x,
      y: inv * inv * p0.y + 2 * inv * t * pc.y + t * t * p1.y
    };
  }

  // Choose next pending layer near frontier
  function getFrontierIndex() {
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].status === 'pending') return i;
    }
    return -1;
  }

  function assignTask(agent) {
    var fIdx = getFrontierIndex();
    if (fIdx === -1) return false;
    var windowEnd = Math.min(layers.length, fIdx + Math.max(8, Math.floor(agents.length * 0.9)));
    var pickIdx = -1;
    for (var i = fIdx; i < windowEnd; i++) {
      if (layers[i].status === 'pending') {
        pickIdx = i;
        break;
      }
    }
    if (pickIdx === -1) pickIdx = fIdx;

    var layer = layers[pickIdx];
    layer.status = 'active';
    // Re-measure right before building for accuracy
    layer.rect = getDocRect(layer.el);

    var targetX = layer.rect.left;
    var targetY = layer.rect.top;
    if (layer.kind === 'visual') {
      targetX = layer.rect.left + layer.rect.width * 0.2;
      targetY = layer.rect.top;
    } else if (layer.kind === 'hero-letter') {
      targetX = layer.rect.left + layer.rect.width * 0.5;
      targetY = layer.rect.top + layer.rect.height * 0.6;
    }

    var dx = targetX - agent.x;
    var dy = targetY - agent.y;
    var dist = Math.hypot(dx, dy);

    agent.task = layer;
    agent.state = 'flying';
    agent.flyStart = simTime;
    agent.flyDur = Math.max(240, Math.min(620, 220 + dist * 0.35));
    agent.p0 = { x: agent.x, y: agent.y };
    agent.p1 = { x: targetX, y: targetY };
    var arcSign = agent.idx % 2 === 0 ? 1 : -1;
    agent.pc = {
      x: (agent.x + targetX) * 0.5 - dy * 0.16 * arcSign,
      y: (agent.y + targetY) * 0.5 + dx * 0.12 * arcSign - 40
    };
    return true;
  }

  function startBuilding(agent) {
    var layer = agent.task;
    var r = layer.rect;
    agent.state = 'building';
    agent.buildStart = simTime;
    agent.buildDur =
      layer.kind === 'hero-letter' ? 420 :
      layer.kind === 'visual' ? 680 :
      layer.kind === 'container' ? 520 :
      Math.max(280, Math.min(620, 240 + r.width * 0.45));

    // Create selection box
    var box = createSelBox(agent.color, formatTagLabel(layer.el, r));
    box.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';
    overlay.appendChild(box);
    agent.selBox = box;
    agent.selProg = box.querySelector('.sel-prog');

    // Reveal element from opacity:0 using its matched transition
    layer.el.classList.remove('build-hidden');
    layer.el.style.transition = 'none';
  }

  function updateBuilding(agent) {
    var layer = agent.task;
    var r = layer.rect;
    var t = Math.min(1, (simTime - agent.buildStart) / agent.buildDur);
    var e = easeOutCubic(t);

    if (agent.selProg) agent.selProg.style.width = (t * 100).toFixed(1) + '%';

    if (layer.kind === 'text') {
      // Wipe left → right while cursor rides like a typing caret
      layer.el.style.clipPath = 'inset(0 ' + ((1 - e) * 100).toFixed(1) + '% 0 0)';
      agent.x = r.left + r.width * e;
      agent.y = r.top + r.height * 0.52;
    } else if (layer.kind === 'visual') {
      // Scan top → bottom from blurry bright greyscale to sharp color
      var blur = ((1 - e) * 12).toFixed(2);
      var gray = (1 - e).toFixed(2);
      var bright = (1 + (1 - e) * 0.45).toFixed(2);
      layer.el.style.clipPath = 'inset(0 0 ' + ((1 - e) * 100).toFixed(1) + '% 0)';
      layer.el.style.filter = 'blur(' + blur + 'px) grayscale(' + gray + ') brightness(' + bright + ')';
      agent.x = r.left + r.width * (0.15 + 0.7 * Math.abs(Math.sin(t * Math.PI * 1.5)));
      agent.y = r.top + r.height * e;
    } else if (layer.kind === 'hero-letter') {
      // Rise from blur one by one
      var yOff = (1 - e) * 54;
      layer.el.style.transform = 'translate3d(0,' + yOff.toFixed(1) + 'px,0)';
      layer.el.style.filter = 'blur(' + ((1 - e) * 16).toFixed(1) + 'px)';
      agent.x = r.left + r.width * 0.5;
      agent.y = r.top + r.height * (0.75 - 0.25 * e);
    } else {
      // Container grows from top-left as cursor drags bottom-right corner
      var rightPct = (1 - e) * 100;
      var botPct = (1 - e) * 100;
      layer.el.style.clipPath = 'inset(0 ' + rightPct.toFixed(1) + '% ' + botPct.toFixed(1) + '% 0)';
      agent.x = r.left + r.width * e;
      agent.y = r.top + r.height * e;
    }

    if (t >= 1) {
      finishLayer(agent);
    }
  }

  function restoreLayerStyle(layer) {
    layer.el.classList.remove('build-hidden');
    layer.el.style.clipPath = layer.savedStyle.clipPath;
    layer.el.style.filter = layer.savedStyle.filter;
    layer.el.style.transform = layer.savedStyle.transform;
    layer.el.style.transformOrigin = layer.savedStyle.transformOrigin;
    layer.el.style.opacity = layer.savedStyle.opacity;
    layer.el.style.transition = layer.savedStyle.transition;
  }

  function finishLayer(agent) {
    var layer = agent.task;
    restoreLayerStyle(layer);
    layer.status = 'done';
    builtCount++;
    updateBar();

    if (agent.selBox) {
      var oldBox = agent.selBox;
      oldBox.style.opacity = '0';
      setTimeout(function () { oldBox.remove(); }, 260);
      agent.selBox = null;
      agent.selProg = null;
    }

    agent.task = null;
    agent.state = 'resting';
    agent.restUntil = simTime + 80 + Math.random() * 140;
  }

  function spawnTrailParticle(x, y, color) {
    var dot = document.createElement('span');
    dot.className = 'trail-dot';
    dot.style.background = color;
    dot.style.boxShadow = '0 0 8px ' + color;
    dot.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    overlay.appendChild(dot);
    particles.push({ el: dot, x: x, y: y, life: 1 });
  }

  function startFinale() {
    if (finaleActive) return;
    finaleActive = true;
    finaleStart = simTime;
    setRulersVisible(false);
    agents.forEach(function (a) {
      a.state = 'fleeing';
      a.vx = 520 + Math.random() * 480;
      a.vy = -340 - Math.random() * 340;
    });
    if (barControls) barControls.hidden = true;
    if (replayBtn) replayBtn.hidden = false;
    var secs = (simTime / 1000).toFixed(1);
    if (barStatus) barStatus.textContent = 'Rebuilt by ' + agents.length + ' agents in ' + secs + 's';
    if (barProgressFill) barProgressFill.style.width = '100%';
    finished = true;
    if (typeof window.onPortfolioBuildComplete === 'function') {
      window.onPortfolioBuildComplete();
    }
  }

  function finishImmediately() {
    running = false;
    finished = true;
    finaleActive = true;
    if (rafId) cancelAnimationFrame(rafId);
    layers.forEach(restoreLayerStyle);
    builtCount = totalCount;
    overlay.innerHTML = '';
    agents.forEach(function (a) { a.selBox = null; });
    particles = [];
    setRulersVisible(false);
    document.documentElement.classList.remove('building-init');
    if (barControls) barControls.hidden = true;
    if (replayBtn) replayBtn.hidden = false;
    if (barProgressFill) barProgressFill.style.width = '100%';
    if (barStatus) barStatus.textContent = 'Build ready · ' + totalCount + ' layers';
    if (typeof window.onPortfolioBuildComplete === 'function') {
      window.onPortfolioBuildComplete();
    }
  }

  function tick(now) {
    if (!running) return;
    var rawDt = Math.min(50, Math.max(0, now - lastFrame));
    lastFrame = now;

    if (!paused) {
      var dt = rawDt * speed;
      simTime += dt;

      // Spawn reinforcements every ~2s up to MAX_AGENTS
      if (!finaleActive && agents.length < MAX_AGENTS && simTime >= nextSpawnTime) {
        spawnAgent(true);
        nextSpawnTime += 2000;
      }

      // Fade registration marks early (~4s)
      if (simTime > 4000 && regMarks && !regMarks.classList.contains('is-faded')) {
        regMarks.classList.add('is-faded');
      }

      // Assign idle agents to pending tasks (nearest idle agent takes each job)
      if (!finaleActive) {
        var idleAgents = agents.filter(function (a) { return a.state === 'idle' || (a.state === 'resting' && simTime >= a.restUntil); });
        if (idleAgents.length) {
          var fIdx = getFrontierIndex();
          if (fIdx !== -1) {
            var fRect = layers[fIdx].rect;
            idleAgents.sort(function (a, b) {
              return Math.hypot(a.x - fRect.left, a.y - fRect.top) - Math.hypot(b.x - fRect.left, b.y - fRect.top);
            });
            idleAgents.forEach(function (a) {
              if (!assignTask(a)) a.state = 'idle';
            });
          }
        }
      }

      // Update agents
      var frontierY = null;
      var activeFrontier = getFrontierIndex();
      if (activeFrontier !== -1) frontierY = layers[activeFrontier].rect.top;

      agents.forEach(function (a) {
        if (a.state === 'flying') {
          var t = Math.min(1, (simTime - a.flyStart) / a.flyDur);
          var pos = quadBezier(a.p0, a.pc, a.p1, easeOutCubic(t));
          a.x = pos.x;
          a.y = pos.y;
          if (t >= 1) startBuilding(a);
        } else if (a.state === 'building') {
          updateBuilding(a);
        } else if (a.state === 'idle' || a.state === 'resting') {
          // Gentle drift near frontier
          if (frontierY !== null) {
            a.x += Math.sin(simTime * 0.002 + a.idx) * 0.6;
            a.y += ((frontierY - a.y) * 0.015) + Math.cos(simTime * 0.0018 + a.idx) * 0.5;
          }
        } else if (a.state === 'fleeing') {
          a.x += a.vx * (dt / 1000);
          a.y += a.vy * (dt / 1000);
          if (Math.random() < 0.75) spawnTrailParticle(a.x + 6, a.y + 6, a.color);
        }
        a.el.style.transform = 'translate3d(' + a.x.toFixed(1) + 'px,' + a.y.toFixed(1) + 'px,0)';
      });

      // Update trail particles
      for (var p = particles.length - 1; p >= 0; p--) {
        var pt = particles[p];
        pt.life -= dt / 650;
        if (pt.life <= 0) {
          pt.el.remove();
          particles.splice(p, 1);
        } else {
          pt.el.style.opacity = pt.life.toFixed(2);
          pt.el.style.transform = 'translate3d(' + pt.x + 'px,' + pt.y + 'px,0) scale(' + pt.life.toFixed(2) + ')';
        }
      }

      // Auto-scroll touring so frontier sits ~30% down the viewport
      if (touring && !finaleActive && frontierY !== null) {
        var desiredScroll = Math.max(0, frontierY - window.innerHeight * 0.30);
        var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        var target = Math.min(maxScroll, desiredScroll);
        var cur = window.scrollY;
        if (Math.abs(target - cur) > 4) {
          window.scrollTo({ top: cur + (target - cur) * Math.min(1, dt * 0.0045), behavior: 'auto' });
        }
      }

      // Trigger finale when all layers are placed
      if (!finaleActive && builtCount >= totalCount && totalCount > 0) {
        startFinale();
      }

      // Stop loop once finale fly-off completes
      if (finaleActive && simTime - finaleStart > 2200) {
        overlay.innerHTML = '';
        particles = [];
        running = false;
        return;
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function startBuild() {
    if (rafId) cancelAnimationFrame(rafId);
    overlay.innerHTML = '';
    agents = [];
    particles = [];
    builtCount = 0;
    simTime = 0;
    nextSpawnTime = 2000;
    finished = false;
    finaleActive = false;
    paused = false;
    touring = true;
    running = true;

    if (barControls) barControls.hidden = false;
    if (replayBtn) replayBtn.hidden = true;
    if (pauseBtn) pauseBtn.textContent = 'Pause';
    if (tourBtn) tourBtn.classList.add('is-active');
    setRulersVisible(true);
    applySpeedAndPause();

    window.scrollTo({ top: 0, behavior: 'auto' });

    // Measure document-stable layout before hiding individual layers
    layers = collectLayers();
    totalCount = layers.length;
    layers.forEach(function (l) {
      l.el.classList.add('build-hidden');
    });

    // Reveal outer shell now that layers themselves are hidden
    document.documentElement.classList.remove('building-init');

    for (var i = 0; i < INITIAL_AGENTS; i++) {
      spawnAgent(true);
    }
    updateBar();

    lastFrame = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  // Turn off touring on manual scroll/touch/keys
  function disableTouring() {
    if (!running || finaleActive || !touring) return;
    touring = false;
    if (tourBtn) tourBtn.classList.remove('is-active');
  }
  window.addEventListener('wheel', disableTouring, { passive: true });
  window.addEventListener('touchmove', disableTouring, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].indexOf(e.key) !== -1) {
      disableTouring();
    }
  });

  // Control bar events
  if (tourBtn) {
    tourBtn.addEventListener('click', function () {
      touring = !touring;
      tourBtn.classList.toggle('is-active', touring);
    });
  }
  if (speedBtn) {
    speedBtn.addEventListener('click', function () {
      speedIdx = (speedIdx + 1) % SPEEDS.length;
      speed = SPEEDS[speedIdx];
      speedBtn.textContent = speed + 'x';
      applySpeedAndPause();
    });
  }
  if (pauseBtn) {
    pauseBtn.addEventListener('click', function () {
      paused = !paused;
      pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      pauseBtn.classList.toggle('is-active', paused);
      applySpeedAndPause();
    });
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', finishImmediately);
  }
  if (replayBtn) {
    replayBtn.addEventListener('click', startBuild);
  }

  // Boot
  window.addEventListener('load', function () {
    if (skipOnBoot) {
      document.documentElement.classList.remove('building-init');
      layers = collectLayers();
      totalCount = layers.length;
      builtCount = totalCount;
      setRulersVisible(false);
      if (barControls) barControls.hidden = true;
      if (replayBtn) replayBtn.hidden = false;
      if (barProgressFill) barProgressFill.style.width = '100%';
      if (barStatus) barStatus.textContent = 'Build skipped · ' + totalCount + ' layers';
      if (typeof window.onPortfolioBuildComplete === 'function') {
        window.onPortfolioBuildComplete();
      }
    } else {
      startBuild();
    }
  });
})();
