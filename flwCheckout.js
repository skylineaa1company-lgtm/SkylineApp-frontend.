// ============================================================
// flwCheckout.js — Skyline × Flutterwave payments (shared)
// Used by Plan.html and Pricing.html. Currency toggle, hosted
// checkout redirect, and return-from-payment verification.
// ============================================================

(function () {
    'use strict';

    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
    let currency = 'USD';
    let currentPlan = null; // { tier, active } — set by loadCurrentPlan

    // ── Toast ──────────────────────────────────────────────────
    function showToast(message, type) {
        type = type || 'info';
        const colors = {
            success: { bg: 'rgba(34,197,94,0.15)', border: '#22C55E', text: '#22C55E' },
            error:   { bg: 'rgba(255,85,85,0.15)', border: '#ff5555', text: '#ff5555' },
            info:    { bg: 'rgba(0,229,255,0.15)', border: '#00E5FF', text: '#00E5FF' }
        };
        const c = colors[type] || colors.info;
        const toast = document.createElement('div');
        toast.textContent = message;
        Object.assign(toast.style, {
            position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
            padding: '14px 24px', borderRadius: '10px', background: c.bg,
            border: '1px solid ' + c.border, color: c.text, fontFamily: 'Inter, sans-serif',
            fontSize: '14px', fontWeight: '600', zIndex: '99999', maxWidth: '90%',
            textAlign: 'center', backdropFilter: 'blur(10px)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
        });
        document.body.appendChild(toast);
        setTimeout(function () { toast.remove(); }, 5000);
    }

    // ── Currency toggle (USD default worldwide, NGN in Nigeria) ──
    function setCurrency(cur) {
        currency = String(cur).toUpperCase() === 'NGN' ? 'NGN' : 'USD';
        try { localStorage.setItem('skb_currency', currency); } catch (_) {}
        document.querySelectorAll('[data-usd]').forEach(function (node) {
            const text = currency === 'NGN' ? node.getAttribute('data-ngn') : node.getAttribute('data-usd');
            if (text) node.textContent = text;
        });
        document.querySelectorAll('.cur-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-cur') === currency);
        });
    }

    function initCurrency() {
        let saved = null;
        try { saved = localStorage.getItem('skb_currency'); } catch (_) {}
        if (saved === 'NGN' || saved === 'USD') return setCurrency(saved);
        const tz = (window.Intl && Intl.DateTimeFormat().resolvedOptions().timeZone) || '';
        setCurrency(tz.indexOf('Africa/Lagos') === 0 ? 'NGN' : 'USD');
    }

    // ── Refresh amounts from the backend price API (single source of truth) ──
    async function refreshPrices() {
        try {
            const res = await fetch(BACKEND_URL + '/api/payments/flw/prices', { credentials: 'include' });
            const data = await res.json();
            if (!res.ok || !data.ok) return;
            document.querySelectorAll('[data-flw-price]').forEach(function (node) {
                const ref = String(node.getAttribute('data-flw-price') || '').split(':');
                const item = (ref[0] === 'plan' ? data.plans : data.packs)[ref[1]];
                if (!item) return;
                node.setAttribute('data-usd', '$' + item.USD);
                node.setAttribute('data-ngn', '\u20A6' + Number(item.NGN).toLocaleString('en-NG'));
            });
            setCurrency(currency);
        } catch (_) { /* offline or API down — static prices remain */ }
    }

    // ── Purchase ───────────────────────────────────────────────
    async function startPurchase(payload) {
        // Renew/extend notice for the same plan.
        if (payload.type === 'plan' && currentPlan && currentPlan.active && currentPlan.tier === payload.tier) {
            const renewLabel = String(payload.tier).charAt(0).toUpperCase() + String(payload.tier).slice(1);
            if (!window.confirm('Renew / extend ' + renewLabel + ': 30 days will be added to your current expiry date. Continue?')) return;
        }
        // Fair-switch notice when changing plans mid-cycle.
        if (payload.type === 'plan' && currentPlan && currentPlan.active && currentPlan.tier && currentPlan.tier !== payload.tier) {
            const RANK = { free: 0, starter: 1, growth: 2, agency: 3 };
            const up = (RANK[payload.tier] || 0) > (RANK[currentPlan.tier] || 0);
            const label = String(payload.tier).charAt(0).toUpperCase() + String(payload.tier).slice(1);
            const msg = up
                ? 'Upgrade to ' + label + ': takes effect immediately \u2014 you get the full ' + label + ' credit allowance right away and keep your remaining days. Continue?'
                : 'Switch to ' + label + ': your unused monthly credits move to your credit pack balance (valid 90 days) \u2014 nothing is lost. Continue?';
            if (!window.confirm(msg)) return;
        }
        payload.currency = currency;
        showToast('Opening secure checkout\u2026', 'info');
        try {
            const res = await fetch(BACKEND_URL + '/api/payments/flw/checkout', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.assign({ redirectUrl: window.location.origin + '/Plan.html' }, payload))
            });
            const data = await res.json().catch(function () { return {}; });
            if (res.status === 401) {
                showToast('Please log in to upgrade.', 'error');
                setTimeout(function () { window.location.href = 'Login.html'; }, 1500);
                return;
            }
            if (!res.ok || !data.link) {
                showToast(
                    (data.error === 'PAYMENTS_DISABLED' || data.error === 'PAYMENTS_NOT_CONFIGURED')
                        ? 'Payments are being set up \u2014 please check back soon.'
                        : 'Could not start checkout. Please try again.',
                    'error'
                );
                return;
            }
            window.location.href = data.link;
        } catch (_) {
            showToast('Network error \u2014 please try again.', 'error');
        }
    }

    function buyPlan(tier) { return startPurchase({ type: 'plan', tier: tier }); }
    function buyPack(packId) { return startPurchase({ type: 'pack', packId: packId }); }

    // ── Current plan banner (Plan.html) — shows tier + verified status ──
    async function loadCurrentPlan() {
        const box = document.getElementById('currentPlanBox');
        if (!box) return;
        try {
            const res = await fetch(BACKEND_URL + '/api/subscription/me', { credentials: 'include' });
            if (res.status === 401) return; // hidden for logged-out visitors
            const data = await res.json();
            if (!res.ok || !data.ok) return;
            const tier = String(data.tier || 'free');
            const active = data.isActive === true;
            currentPlan = { tier: tier, active: active };
            const title = document.getElementById('cpTitle');
            const detail = document.getElementById('cpDetail');
            const badge = document.getElementById('cpBadge');
            if (title) title.textContent = 'Current plan: ' + tier.charAt(0).toUpperCase() + tier.slice(1);
            if (detail) {
                detail.textContent = active && data.endDate
                    ? 'Active until ' + new Date(data.endDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' \u00B7 verified payment'
                    : (tier === 'free' ? 'Free plan \u2014 upgrade anytime' : 'Not active');
            }
            if (badge) {
                badge.textContent = active ? 'Verified \u2713' : (tier === 'free' ? 'Free plan' : 'Inactive');
                badge.style.background = active ? 'rgba(34,197,94,.18)' : 'rgba(148,163,184,.18)';
                badge.style.color = active ? '#22c55e' : '#94a3b8';
            }
            box.hidden = false;
        } catch (_) { /* stays hidden */ }
        renderPlanButtons();
    }

    // ── Plan-card button states: Current plan / Upgrade / Switch / Renew ──
    function renderPlanButtons() {
        const RANK = { free: 0, starter: 1, growth: 2, agency: 3 };
        document.querySelectorAll('[data-flw-type="plan"]').forEach(function (btn) {
            const key = String(btn.getAttribute('data-flw-key') || '').toLowerCase();
            const cardRank = RANK[key] === undefined ? 0 : RANK[key];
            if (!currentPlan) return; // logged out → keep "Pay now"
            const curRank = RANK[currentPlan.tier] === undefined ? 0 : RANK[currentPlan.tier];
            const active = currentPlan.active === true;
            let text = 'Pay now';
            let mode = 'buy';
            if (active && cardRank === curRank) { text = 'Current plan \u2713'; mode = 'current'; }
            else if (cardRank === curRank) { text = 'Renew plan'; }
            else if (cardRank > curRank) { text = 'Upgrade'; }
            else { text = 'Switch plan'; }
            btn.textContent = text;
            if (mode === 'current') {
                btn.classList.add('flw-current');
                btn.setAttribute('onclick', 'return false;');
                const card = btn.closest ? btn.closest('.plan') : null;
                if (card && !card.querySelector('.flw-ribbon')) {
                    const ribbon = document.createElement('span');
                    ribbon.className = 'flw-ribbon';
                    ribbon.textContent = 'CURRENT PLAN';
                    card.appendChild(ribbon);
                }
                if (card && !card.querySelector('.flw-renew')) {
                    const renew = document.createElement('a');
                    renew.className = 'flw-renew';
                    renew.href = '#';
                    renew.textContent = 'Renew / extend +30 days';
                    renew.onclick = function (e) { e.preventDefault(); window.SkylineFlw.buyPlan(key); };
                    btn.parentNode.insertBefore(renew, btn.nextSibling);
                }
            }
        });
    }

    // ── Return from Flutterwave checkout: Plan.html?flw=1&tx_ref=... ──
    async function handleReturn() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('flw') !== '1') return;
        const txRef = params.get('tx_ref') || '';
        try { window.history.replaceState(null, '', window.location.pathname); } catch (_) {}

        const banner = document.getElementById('flwResultBanner');
        function setBanner(cls, text) {
            if (banner) { banner.className = 'flw-result ' + cls; banner.textContent = text; banner.hidden = false; }
        }
        if (!txRef) {
            setBanner('error', 'We could not confirm this payment automatically \u2014 please contact support.');
            return;
        }
        setBanner('pending', 'Confirming your payment\u2026');
        try {
            const res = await fetch(BACKEND_URL + '/api/payments/flw/verify', {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ txRef: txRef })
            });
            const data = await res.json().catch(function () { return {}; });
            if (res.ok && data.granted) {
                setBanner('success', data.already
                    ? 'Payment already confirmed \u2014 thank you!'
                    : 'Payment confirmed! Your plan or credits are active.');
                showToast('Payment confirmed', 'success');
            } else if (res.ok && data.status === 'failed') {
                setBanner('error', 'Payment was not completed. You have not been charged.');
            } else if (res.ok && data.status === 'mismatch') {
                setBanner('error', 'Payment amount did not match \u2014 our team will review this transaction.');
            } else {
                setBanner('pending', 'Payment received \u2014 final confirmation is processing. Refresh this page in a moment.');
            }
        } catch (_) {
            setBanner('pending', 'We could not confirm instantly \u2014 your payment is safe. Refresh in a moment.');
        }
    }

    // ── Public API ─────────────────────────────────────────────
    window.SkylineFlw = {
        buyPlan: buyPlan,
        buyPack: buyPack,
        setCurrency: setCurrency,
        showToast: showToast
    };

    function boot() {
        initCurrency();
        refreshPrices();
        loadCurrentPlan();
        handleReturn();
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    console.log('OK [FLW] flwCheckout.js loaded');
})();
