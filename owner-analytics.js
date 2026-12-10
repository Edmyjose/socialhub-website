/**
 * EJS Studios - Owner-Only Visit Counter & Self-Exclusion Engine
 * Uses Abacus lightweight counter API (CORS-enabled).
 * - External visitors: invisible, counts +1 total & +1 referral/UTM once per session.
 * - Owner mode (?admin=excluir): never increments, displays private floating counter widget.
 */
(function () {
  'use strict';

  const currentScript = document.currentScript || document.querySelector('script[data-namespace]');
  const NS = (currentScript && currentScript.getAttribute('data-namespace')) || 'ejsstudios-site';
  const SITE_LABEL = (currentScript && currentScript.getAttribute('data-site-label')) || document.location.hostname || 'EJS Studios';
  const KEY_TOTAL = 'total_visits';
  const KEY_REFERRAL = 'referral_visits';
  const API_BASE = 'https://abacus.jasoncameron.dev';
  const OWNER_KEY = 'ejs_owner_mode';
  const SESSION_KEY = 'ejs_visit_counted_' + NS;

  async function callCounter(action, key) {
    try {
      const res = await fetch(`${API_BASE}/${action}/${NS}/${key}`, { cache: 'no-store' });
      if (res.status === 404) return 0;
      if (!res.ok) return null;
      const data = await res.json();
      return typeof data.value === 'number' ? data.value : 0;
    } catch (e) {
      return null;
    }
  }

  function hasExternalReferralOrUtm() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('utm_source') || params.get('utm_campaign') || params.get('ref')) return true;
    } catch (e) {}
    try {
      if (document.referrer) {
        const refHost = new URL(document.referrer).hostname.toLowerCase();
        const curHost = window.location.hostname.toLowerCase();
        if (refHost && refHost !== curHost) return true;
      }
    } catch (e) {}
    return false;
  }

  function injectStyles() {
    if (document.getElementById('ejs-owner-stats-style')) return;
    const style = document.createElement('style');
    style.id = 'ejs-owner-stats-style';
    style.textContent = `
      .ejs-owner-widget {
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 99999;
        width: 275px;
        background: rgba(11, 15, 25, 0.95);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(6, 182, 212, 0.45);
        border-radius: 16px;
        padding: 14px 16px;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55), 0 0 20px rgba(6, 182, 212, 0.16);
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        color: #f9fafb;
        line-height: 1.4;
      }
      .ejs-owner-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      .ejs-owner-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #10b981;
      }
      .ejs-owner-actions {
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .ejs-owner-icon-btn {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #cbd5e1;
        width: 26px;
        height: 26px;
        border-radius: 7px;
        cursor: pointer;
        font-size: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
      }
      .ejs-owner-icon-btn:hover {
        color: #ffffff;
        border-color: #06b6d4;
        background: rgba(6, 182, 212, 0.18);
      }
      .ejs-owner-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
        margin-bottom: 10px;
      }
      .ejs-owner-box {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 9px 8px;
        text-align: center;
      }
      .ejs-owner-val {
        font-size: 22px;
        font-weight: 800;
        color: #ffffff;
        line-height: 1.15;
      }
      .ejs-owner-val.cyan { color: #22d3ee; }
      .ejs-owner-lbl {
        font-size: 10.5px;
        color: #9ca3af;
        margin-top: 3px;
      }
      .ejs-owner-foot {
        font-size: 11px;
        color: #9ca3af;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ejs-owner-exit {
        background: none;
        border: none;
        color: #f87171;
        font-size: 11px;
        cursor: pointer;
        text-decoration: underline;
        padding: 0;
      }
      @media print { .ejs-owner-widget { display: none !important; } }
    `;
    document.head.appendChild(style);
  }

  async function refreshWidget() {
    const totalEl = document.getElementById('ejsOwnerTotal');
    const refEl = document.getElementById('ejsOwnerReferral');
    if (totalEl) totalEl.textContent = '...';
    if (refEl) refEl.textContent = '...';
    const [total, refCount] = await Promise.all([
      callCounter('get', KEY_TOTAL),
      callCounter('get', KEY_REFERRAL)
    ]);
    if (totalEl) totalEl.textContent = total !== null ? total.toLocaleString('es-VE') : '—';
    if (refEl) refEl.textContent = refCount !== null ? refCount.toLocaleString('es-VE') : '—';
  }

  function mountWidget() {
    injectStyles();
    const widget = document.createElement('aside');
    widget.className = 'ejs-owner-widget';
    widget.setAttribute('aria-label', 'Panel de visitas del propietario');
    widget.innerHTML = `
      <div class="ejs-owner-header">
        <span class="ejs-owner-badge">🛡️ Admin · ${SITE_LABEL}</span>
        <div class="ejs-owner-actions">
          <button type="button" class="ejs-owner-icon-btn" id="ejsOwnerRefresh" title="Actualizar">↻</button>
          <button type="button" class="ejs-owner-icon-btn" id="ejsOwnerClose" title="Ocultar">✕</button>
        </div>
      </div>
      <div class="ejs-owner-grid">
        <div class="ejs-owner-box">
          <div class="ejs-owner-val" id="ejsOwnerTotal">...</div>
          <div class="ejs-owner-lbl">👁️ Visitas Totales</div>
        </div>
        <div class="ejs-owner-box">
          <div class="ejs-owner-val cyan" id="ejsOwnerReferral">...</div>
          <div class="ejs-owner-lbl">🔗 Enlaces / UTM</div>
        </div>
      </div>
      <div class="ejs-owner-foot">
        <span>Tus visitas NO se cuentan</span>
        <button type="button" class="ejs-owner-exit" id="ejsOwnerExit">Salir</button>
      </div>
    `;
    document.body.appendChild(widget);

    document.getElementById('ejsOwnerRefresh').addEventListener('click', refreshWidget);
    document.getElementById('ejsOwnerClose').addEventListener('click', () => {
      widget.style.display = 'none';
    });
    document.getElementById('ejsOwnerExit').addEventListener('click', () => {
      try { localStorage.removeItem(OWNER_KEY); } catch (e) {}
      window.location.reload();
    });

    refreshWidget();
  }

  function init() {
    if (window.__EJS_IS_OWNER__) {
      mountWidget();
    } else {
      let alreadyCounted = false;
      try { alreadyCounted = sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) {}
      if (!alreadyCounted) {
        try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
        callCounter('hit', KEY_TOTAL);
        if (hasExternalReferralOrUtm()) {
          callCounter('hit', KEY_REFERRAL);
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
