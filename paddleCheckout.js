// ============================================================
// paddleCheckout.js
// Shared Paddle.js checkout logic — Skyline AI
// ============================================================

(function () {
    'use strict';

    // ══════════════════════════════════════════════════════
    //  CONFIG
    // ══════════════════════════════════════════════════════
    // ⚠️ REPLACE WITH YOUR PRODUCTION TOKEN WHEN LIVE
    const PADDLE_CLIENT_TOKEN = 'test_0fae0416512899df10737baf29d';
    const PADDLE_ENVIRONMENT = 'sandbox';

    const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';

    // ✅ All keys LOWERCASE so tier lookup is case-insensitive
    const PRICE_IDS = {
        starter:      'pri_01m8np1cmcs2djtmx1xk80aygw',   // $39/mo
        growth:       'pri_01m8np6mnmx4qxvn29ftxmr0w2',   // $99/mo
        agency:       'pri_01m8npbp16cevq7p0c945qqybr',   // $249/mo
        agencycredit: 'pri_01m8npgmtn9591c6bbw81rbq3y'    // $59 one-time
    };

    // Canonical tier name sent to backend (matches webhook expectations)
    const TIER_NAMES = {
        starter:      'starter',
        growth:       'growth',
        agency:       'agency',
        agencycredit: 'agencyCredit'
    };

    // ══════════════════════════════════════════════════════
    //  INIT PADDLE.JS
    // ══════════════════════════════════════════════════════
    let paddleReady = false;

    function waitForPaddle(callback, attemptsLeft) {
        attemptsLeft = typeof attemptsLeft === 'number' ? attemptsLeft : 60;
        if (typeof window.Paddle !== 'undefined') {
            callback();
            return;
        }
        if (attemptsLeft <= 0) {
            console.error('❌ [PADDLE] Paddle.js failed to load');
            return;
        }
        setTimeout(function () { waitForPaddle(callback, attemptsLeft - 1); }, 100);
    }

    waitForPaddle(function () {
        try {
            if (PADDLE_ENVIRONMENT === 'sandbox') {
                window.Paddle.Environment.set('sandbox');
            }
            window.Paddle.Initialize({ token: PADDLE_CLIENT_TOKEN });
            paddleReady = true;
            console.log('✅ [PADDLE] Checkout initialized');
        } catch (err) {
            console.error('❌ [PADDLE] Init failed:', err);
        }
    });

    // ══════════════════════════════════════════════════════
    //  FETCH CURRENT USER ID
    // ══════════════════════════════════════════════════════
    async function getCurrentUserId() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/auth/me`, { credentials: 'include' });
            if (!res.ok) throw new Error(`Auth failed (${res.status})`);
            const data = await res.json();
            return data?.user?._id || null;
        } catch (err) {
            console.error('❌ [PADDLE] Could not get user ID:', err.message);
            return null;
        }
    }

    // ══════════════════════════════════════════════════════
    //  FETCH CURRENT SUBSCRIPTION  ✅ RESTORED
    // ══════════════════════════════════════════════════════
    async function getSubscription() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/subscription/me`, {
                credentials: 'include'
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (err) {
            console.error('❌ [PADDLE] Could not fetch subscription:', err);
            return null;
        }
    }

    // ══════════════════════════════════════════════════════
    //  SHOW TOAST
    // ══════════════════════════════════════════════════════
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
        setTimeout(() => toast.remove(), 5000);
    }

    // ══════════════════════════════════════════════════════
    //  OPEN CHECKOUT
    // ══════════════════════════════════════════════════════
    async function openCheckout(tier) {
        const key = String(tier || '').toLowerCase().trim();

        // Free plan is the default state — nothing to purchase
        if (key === 'free' || key === 'trial' || key === 'freetrial') {
            showToast('You are already on the Free plan.', 'info');
            return;
        }

        const priceId = PRICE_IDS[key];
        if (!priceId) {
            console.error('❌ [PADDLE] No price ID for tier:', tier, '→ normalized:', key);
            showToast('❌ Invalid plan selected', 'error');
            return;
        }

        if (!paddleReady) {
            showToast('⏳ Checkout loading… please wait', 'info');
            await new Promise(r => setTimeout(r, 1000));
            if (!paddleReady) {
                showToast('❌ Checkout could not load. Please refresh the page.', 'error');
                return;
            }
        }

        showToast('⏳ Preparing checkout…', 'info');
        const userId = await getCurrentUserId();

        if (!userId) {
            showToast('❌ Please log in to upgrade.', 'error');
            setTimeout(() => { window.location.href = 'Login.html'; }, 2000);
            return;
        }

        const canonicalTier = TIER_NAMES[key] || key;

        try {
            console.log(`📦 [PADDLE] Opening checkout — tier: ${canonicalTier}, price: ${priceId}`);
            window.Paddle.Checkout.open({
                items: [{ priceId: priceId, quantity: 1 }],
                customData: { userId: userId, tier: canonicalTier },
                settings: {
                    displayMode: 'overlay',
                    theme: 'dark',
                    locale: 'en',
                    successUrl: `${window.location.origin}/Plan.html?payment=success`
                },
                eventCallback: function (data) {
                    console.log('📣 [PADDLE] Event:', data.name);
                    if (data.name === 'checkout.completed') {
                        showToast('✅ Payment successful! Updating plan…', 'success');
                        setTimeout(() => {
                            window.location.href = 'Plan.html?payment=success';
                        }, 2000);
                    }
                    if (data.name === 'checkout.error') {
                        showToast('❌ Payment error. Please try again.', 'error');
                    }
                }
            });
        } catch (err) {
            console.error('❌ [PADDLE] Checkout failed:', err);
            showToast('❌ Could not open checkout', 'error');
        }
    }

    // ══════════════════════════════════════════════════════
    //  EXPOSE GLOBALLY  ✅ getSubscription restored
    // ══════════════════════════════════════════════════════
    window.SkylinePaddle = {
        openCheckout,
        getSubscription,
        showToast
    };

    console.log('✅ [PADDLE] paddleCheckout.js loaded');
})();
