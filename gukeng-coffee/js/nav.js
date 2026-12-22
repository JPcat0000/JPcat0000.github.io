/**
 * Shared Navigation, Mode Switcher (Showcase vs. Tech Mode),
 * and Cross-Page State Manager (localStorage) for 古坑咖啡物語.
 */
(function () {
  const PAGES = [
    { href: 'index.html', label: '總覽', id: 'index' },
    { href: 'play.html', label: '3D 互動試玩', id: 'play' },
    { href: 'studio.html', label: '拉花與合影', id: 'studio' },
    { href: 'architecture.html', label: '系統與教學', id: 'architecture' },
    { href: 'archive.html', label: '企劃與海報', id: 'archive' },
  ];

  // Shared cross-page state
  const STATE_KEY = 'gukeng_coffee_state_v1';
  const defaultState = {
    techMode: false,
    beanProcess: '水洗（花香・柑橘）',
    roastLevel: '中焙',
    lattePattern: 'heart',
    latteStep: 4,
    completedStages: [],
  };

  window.GukengState = {
    get() {
      try {
        return Object.assign({}, defaultState, JSON.parse(localStorage.getItem(STATE_KEY) || '{}'));
      } catch {
        return Object.assign({}, defaultState);
      }
    },
    set(patch) {
      const next = Object.assign(this.get(), patch);
      try { localStorage.setItem(STATE_KEY, JSON.stringify(next)); } catch {}
      window.dispatchEvent(new CustomEvent('gukeng:state', { detail: next }));
      return next;
    },
  };

  function getCurrentPageId() {
    const path = location.pathname.split('/').pop() || 'index.html';
    const found = PAGES.find((p) => p.href === path);
    return found ? found.id : 'index';
  }

  function applyTechMode(enabled) {
    document.body.classList.toggle('tech-mode', !!enabled);
    const btn = document.getElementById('modeToggleBtn');
    if (btn) {
      btn.querySelector('.mode-label').textContent = enabled ? '技術模式 ON' : '展演模式';
      btn.setAttribute('aria-pressed', String(!!enabled));
    }
  }

  function renderNavAndFooter() {
    const activeId = getCurrentPageId();
    const state = window.GukengState.get();

    // Inject Navbar
    const nav = document.createElement('header');
    nav.className = 'site-nav';
    nav.innerHTML = `
      <a class="nav-brand" href="index.html">
        <span class="badge-dot"></span>
        <span>古坑咖啡物語</span>
        <span class="brand-sub" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-muted);font-weight:400;">115-1</span>
      </a>
      <nav class="nav-links" aria-label="主導覽列">
        ${PAGES.map((p) => `<a href="${p.href}" class="${p.id === activeId ? 'active' : ''}">${p.label}</a>`).join('')}
      </nav>
      <div class="nav-actions">
        <button id="modeToggleBtn" class="mode-toggle" type="button" title="切換展演模式與評審技術模式">
          <span class="dot"></span>
          <span class="mode-label">${state.techMode ? '技術模式 ON' : '展演模式'}</span>
        </button>
      </div>
    `;
    document.body.prepend(nav);

    // Inject Tech Mode Telemetry Banner (visible only in tech-mode)
    const banner = document.createElement('div');
    banner.className = 'tech-banner tech-only';
    banner.innerHTML = `
      <div><span class="tag">[TECH / REVIEW MODE]</span> 感測器模擬面板、Serial 封包紀錄與系統規格已開啟</div>
      <div>架構：MediaPipe + Arduino (MPU6050 / 微動開關) + Unity / WebGL 備援</div>
    `;
    nav.insertAdjacentElement('afterend', banner);

    // Inject Footer if not present
    if (!document.querySelector('.site-footer')) {
      const footer = document.createElement('footer');
      footer.className = 'site-footer';
      footer.innerHTML = `
        <div class="container footer-inner">
          <div>
            <strong>國立雲林科技大學 · 115-1 互動媒體整合期末專題</strong><br>
            組員：彭怡甄、奚美瑜、洪芷芸、林祺仁 ｜ 指導老師：王照明
          </div>
          <div style="font-family:var(--font-mono);font-size:0.78rem;opacity:0.8;">
            古坑咖啡物語 Web Showcase v1.0
          </div>
        </div>
      `;
      document.body.appendChild(footer);
    }

    // Bind Mode Toggle
    document.getElementById('modeToggleBtn').addEventListener('click', () => {
      const cur = window.GukengState.get().techMode;
      const next = !cur;
      window.GukengState.set({ techMode: next });
      applyTechMode(next);
    });

    applyTechMode(state.techMode);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderNavAndFooter);
  } else {
    renderNavAndFooter();
  }
})();
