/* =========================================================
   VATSAL PORWAL — Interactive UI Behaviors (app.js)
   - Work filter tabs
   - Live Architecture Demo modal
   - Before/After draggable slider (+ post-build sweep)
   - Count-up stats (triggered after build)
   - Active nav scroll-spy
   - Contact wave canvas
   ========================================================= */

(function () {
  'use strict';

  // ---- Mobile menu ----
  var mobileBtn = document.getElementById('mobileMenuBtn');
  var mobileDrawer = document.getElementById('mobileDrawer');
  if (mobileBtn && mobileDrawer) {
    mobileBtn.addEventListener('click', function () {
      var open = mobileDrawer.classList.toggle('is-open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    mobileDrawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        mobileDrawer.classList.remove('is-open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ---- Work filter tabs ----
  var filterTabs = document.querySelectorAll('.filter-tab');
  var projectCards = document.querySelectorAll('.project-card');
  filterTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var filter = tab.dataset.filter;
      filterTabs.forEach(function (t) {
        var active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      projectCards.forEach(function (card) {
        var show = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-filtered-out', !show);
      });
    });
  });

  // ---- Live Architecture Demo Modal ----
  var archData = {
    pitwall: {
      summary: 'PITWALL pairs a high-throughput FastAPI (uvicorn) backend with a responsive Next.js frontend for low-latency telemetry and decision workflows.',
      repo: 'https://github.com/vatsalporwal68/PITWALL',
      nodes: [
        { tag: 'CLIENT', title: 'Next.js Frontend', desc: 'SSR/CSR dashboard with live state & interactive views.' },
        { tag: 'GATEWAY', title: 'FastAPI + Uvicorn', desc: 'Async typed REST endpoints with sub-20ms response overhead.' },
        { tag: 'LOGIC', title: 'Analytics Engine', desc: 'Python data processing, validation & aggregation layer.' },
        { tag: 'DEPLOY', title: 'Vercel + Cloud API', desc: 'Zero-friction CI/CD deployment pipeline.' }
      ]
    },
    swarm: {
      summary: 'multi-agent-swarm-simulator models coordinated autonomous agents in Python, testing message passing, spatial frontiers, and emergent task allocation.',
      repo: 'https://github.com/vatsalporwal68/multi-agent-swarm-simulator',
      nodes: [
        { tag: 'CORE', title: 'Scheduler Loop', desc: 'Assigns nearest idle agent to the highest-priority task.' },
        { tag: 'AGENTS', title: 'Autonomous Workers', desc: 'Independent state machines with curved motion & telemetry.' },
        { tag: 'COMMS', title: 'Shared State Bus', desc: 'Lightweight blackboard preventing duplicate task locks.' },
        { tag: 'EVAL', title: 'Run Metrics', desc: 'Tracks throughput, convergence time & swarm efficiency.' }
      ]
    },
    dbt: {
      summary: 'dbt-snowflake-data-pipeline transforms raw cloud warehouse tables into tested, analytics-ready marts powering BI and downstream AI layers.',
      repo: 'https://github.com/vatsalporwal68/dbt-snowflake-data-pipeline',
      nodes: [
        { tag: 'SOURCE', title: 'Raw Landing Zone', desc: 'Ingested CSV/JSON events & operational extracts.' },
        { tag: 'STAGING', title: 'dbt Staging Models', desc: 'Type casting, deduplication & standardized naming.' },
        { tag: 'MARTS', title: 'Snowflake Star Schema', desc: 'Fact & dimension tables built for fast analytical SQL.' },
        { tag: 'QUALITY', title: 'Automated Tests', desc: 'Not-null, unique, freshness & referential integrity checks.' }
      ]
    }
  };

  var demoModal = document.getElementById('demoModal');
  var demoModalBody = document.getElementById('demoModalBody');
  var openDemoBtn = document.getElementById('openDemoBtn');
  var contactActionBtn = document.getElementById('contactActionBtn');
  var closeDemoModal = document.getElementById('closeDemoModal');
  var modalTabs = document.querySelectorAll('.modal-tab');

  function renderArch(key) {
    var data = archData[key] || archData.pitwall;
    var nodesHtml = data.nodes.map(function (n) {
      return (
        '<div class="arch-node">' +
          '<span>' + n.tag + '</span>' +
          '<strong>' + n.title + '</strong>' +
          '<p>' + n.desc + '</p>' +
        '</div>'
      );
    }).join('');
    demoModalBody.innerHTML =
      '<div class="arch-flow">' + nodesHtml + '</div>' +
      '<p class="arch-summary">' + data.summary + '</p>' +
      '<a href="' + data.repo + '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Open Repository on GitHub ↗</a>';
  }

  function openModal() {
    renderArch('pitwall');
    modalTabs.forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.arch === 'pitwall');
    });
    demoModal.hidden = false;
    demoModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    demoModal.hidden = true;
    demoModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  if (openDemoBtn) {
    openDemoBtn.addEventListener('click', openModal);
    openDemoBtn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal();
      }
    });
  }
  if (contactActionBtn) contactActionBtn.addEventListener('click', openModal);
  if (closeDemoModal) closeDemoModal.addEventListener('click', closeModal);
  if (demoModal) {
    demoModal.addEventListener('click', function (e) {
      if (e.target === demoModal) closeModal();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && demoModal && !demoModal.hidden) closeModal();
  });
  modalTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      modalTabs.forEach(function (t) { t.classList.toggle('is-active', t === tab); });
      renderArch(tab.dataset.arch);
    });
  });

  // ---- Draggable Before/After Compare Slider ----
  var compareFrame = document.getElementById('compareFrame');
  var compareBefore = document.getElementById('compareBefore');
  var compareDivider = document.getElementById('compareDivider');
  var compareHandle = document.getElementById('compareHandle');
  var currentPct = 50;
  var dragging = false;

  function setComparePct(pct) {
    currentPct = Math.max(5, Math.min(95, pct));
    if (compareBefore) compareBefore.style.clipPath = 'inset(0 ' + (100 - currentPct) + '% 0 0)';
    if (compareDivider) compareDivider.style.left = currentPct + '%';
    if (compareHandle) compareHandle.setAttribute('aria-valuenow', String(Math.round(currentPct)));
  }

  function pointerToPct(clientX) {
    var rect = compareFrame.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * 100;
  }

  if (compareFrame) {
    compareFrame.addEventListener('pointerdown', function (e) {
      dragging = true;
      compareFrame.setPointerCapture(e.pointerId);
      setComparePct(pointerToPct(e.clientX));
    });
    compareFrame.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      setComparePct(pointerToPct(e.clientX));
    });
    compareFrame.addEventListener('pointerup', function () { dragging = false; });
    compareFrame.addEventListener('pointercancel', function () { dragging = false; });
  }
  if (compareHandle) {
    compareHandle.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') setComparePct(currentPct - 5);
      if (e.key === 'ArrowRight') setComparePct(currentPct + 5);
    });
  }

  function sweepCompareSlider() {
    if (!compareFrame) return;
    var start = performance.now();
    var dur = 1600;
    function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var pct = 50 + Math.sin(t * Math.PI * 2) * 26 * (1 - t * 0.15);
      setComparePct(pct);
      if (t < 1 && !dragging) requestAnimationFrame(step);
      else if (!dragging) setComparePct(50);
    }
    requestAnimationFrame(step);
  }

  // ---- Count-up stats ----
  function runCounters() {
    document.querySelectorAll('.stat-value[data-count]').forEach(function (el) {
      var target = Number(el.dataset.count) || 0;
      var suffix = el.dataset.suffix || '';
      var start = performance.now();
      var duration = 900;
      el.textContent = '0' + suffix;
      function tick(now) {
        var p = Math.min(1, (now - start) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(eased * target) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  // ---- Active nav scroll-spy ----
  var navLinks = Array.from(document.querySelectorAll('.site-nav .nav-link'));
  var spyEnabled = false;
  function updateScrollSpy() {
    if (!spyEnabled) return;
    var scrollPos = window.scrollY + 140;
    var currentId = '';
    document.querySelectorAll('main section[id]').forEach(function (sec) {
      if (sec.offsetTop <= scrollPos) currentId = sec.id;
    });
    navLinks.forEach(function (link) {
      link.classList.toggle('is-active', link.getAttribute('href') === '#' + currentId);
    });
  }
  window.addEventListener('scroll', updateScrollSpy, { passive: true });

  // ---- Looping muted wave canvas in Contact card ----
  var waveCanvas = document.getElementById('contactWaveCanvas');
  if (waveCanvas) {
    var ctx = waveCanvas.getContext('2d');
    var wt = 0;
    function resizeWave() {
      waveCanvas.width = waveCanvas.offsetWidth || 420;
      waveCanvas.height = waveCanvas.offsetHeight || 360;
    }
    resizeWave();
    window.addEventListener('resize', resizeWave);

    function drawWave() {
      var w = waveCanvas.width;
      var h = waveCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // Faint grid
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (var gy = 0; gy < h; gy += 32) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      // Layered red/grey node waves
      for (var l = 0; l < 3; l++) {
        ctx.beginPath();
        ctx.strokeStyle = l === 0 ? 'rgba(229,34,45,0.55)' : 'rgba(244,241,236,0.14)';
        ctx.lineWidth = l === 0 ? 1.8 : 1;
        for (var x = 0; x <= w; x += 10) {
          var y = h * 0.5 + Math.sin(x * 0.014 + wt + l * 1.4) * (28 + l * 14) + Math.cos(x * 0.008 - wt * 0.6) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Subtle nodes
        if (l === 0) {
          for (var nx = 40; nx < w; nx += 76) {
            var ny = h * 0.5 + Math.sin(nx * 0.014 + wt) * 28 + Math.cos(nx * 0.008 - wt * 0.6) * 18;
            ctx.fillStyle = '#e5222d';
            ctx.beginPath();
            ctx.arc(nx, ny, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      var paused = document.documentElement.dataset.buildPaused === 'true';
      var spd = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--speed')) || 1;
      if (!paused) wt += 0.018 * spd;
      requestAnimationFrame(drawWave);
    }
    requestAnimationFrame(drawWave);
  }

  // ---- Hook called when build completes (or is skipped) ----
  window.onPortfolioBuildComplete = function () {
    spyEnabled = true;
    updateScrollSpy();
    runCounters();
    sweepCompareSlider();
  };
})();
