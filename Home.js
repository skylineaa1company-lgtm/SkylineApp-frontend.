(() => {
      'use strict';

      const BACKEND_URL = 'https://skyline-backend-8s0b.onrender.com';
      const MAX_QUERY_LENGTH = 4000;
      // ResultsV2 re-encodes q with encodeURIComponent for Render. Keep ample room
      // below common 16 KB request-line/header limits for that second URL and cookies.
      const MAX_RESULTS_ENCODED_LENGTH = 11500;
      const MAX_HOME_URL_LENGTH = 12000;
      const REQUEST_TIMEOUT_MS = 10000;

      // ── Pass 1: onboarding banner + ?q= deep-link prefill (self-contained) ──
      (() => {
        try {
          const params = new URLSearchParams(location.search);
          const q = params.get('q');
          const input = document.getElementById('searchInput');
          if (q && input && !input.value) {
            input.value = q.slice(0, 4000);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            const err = document.getElementById('searchError');
            if (err) err.hidden = true;
          }
          const banner = document.getElementById('onboardingBanner');
          const dismissBtn = document.getElementById('dismissOnboardingBtn');
          if (banner) {
            fetch(BACKEND_URL + '/api/subscription/me', { credentials: 'include' })
              .then((r) => (r.ok ? r.json() : null))
              .then((j) => {
                if (!j || j.ok !== true) return;
                const ob = j.onboarding || {};
                const dismissedRecently = ob.dismissedAt && (Date.now() - new Date(ob.dismissedAt).getTime()) < 7 * 24 * 60 * 60 * 1000;
                if (!ob.doneAt && !dismissedRecently) banner.hidden = false;
              })
              .catch(() => {});
            if (dismissBtn) dismissBtn.addEventListener('click', () => {
              banner.hidden = true;
              fetch(BACKEND_URL + '/api/subscription/onboarding', {
                method: 'POST', credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dismissed: true })
              }).catch(() => {});
            });
          }
        } catch (_) { /* non-critical */ }
      })();

      const form = document.getElementById('researchForm');


      const searchInput = document.getElementById('searchInput');
      const charCounter = document.getElementById('charCounter');
      const searchError = document.getElementById('searchError');
      const findBtn = document.getElementById('findBtn');
      const findBtnLabel = document.getElementById('findBtnLabel');
      const planLoading = document.getElementById('planLoading');
      const planPill = document.getElementById('planPill');
      const planName = document.getElementById('planName');
      const planError = document.getElementById('planError');
      const usageBadge = document.getElementById('usageBadge');
      const hintText = document.getElementById('hintText');
      const searchHint = document.getElementById('searchHint');
      const DEFAULT_HINT = hintText.textContent;

      let isNavigating = false;
      let isCheckingSession = false;

      // Native required/maxlength remain available without JS; enhanced validation takes over here.
      form.noValidate = true;

      function safeSlice(value, maxLength) {
        let result = value.slice(0, maxLength);
        const next = value.charAt(maxLength);
        // Do not split an emoji/surrogate pair at the character boundary.
        if (/^[\uD800-\uDBFF]$/.test(result.charAt(result.length - 1)) && /^[\uDC00-\uDFFF]$/.test(next)) {
          result = result.slice(0, -1);
        }
        return result;
      }

      function updateCounter() {
        if (searchInput.value.length > MAX_QUERY_LENGTH) {
          searchInput.value = safeSlice(searchInput.value, MAX_QUERY_LENGTH);
        }
        const length = searchInput.value.length;
        charCounter.textContent = `${length.toLocaleString('en-US')} / 4,000`;
        charCounter.classList.toggle('is-near', length >= 3600 && length < MAX_QUERY_LENGTH);
        charCounter.classList.toggle('is-max', length === MAX_QUERY_LENGTH);
      }

      function clearSearchError() {
        searchError.hidden = true;
        searchError.textContent = '';
        searchInput.removeAttribute('aria-invalid');
      }

      function showSearchError(message) {
        searchError.textContent = message;
        searchError.hidden = false;
        searchInput.setAttribute('aria-invalid', 'true');
        searchInput.focus();
      }

      function resetSubmitButton() {
        isNavigating = false;
        findBtn.disabled = false;
        findBtn.removeAttribute('aria-busy');
        findBtnLabel.textContent = 'Research companies';
      }

      function submitResearch() {
        if (isNavigating) return;
        clearSearchError();

        const raw = searchInput.value.trim();
        const query = safeSlice(raw, MAX_QUERY_LENGTH);

        if (!query) {
          showSearchError('Describe the companies you want to research before continuing.');
          updateCounter();
          return;
        }

        // Keep the visible brief, counter, and outgoing query identical.
        searchInput.value = query;
        updateCounter();

        const params = new URLSearchParams();
        params.append('q', query);
        params.append('new', '1');
        if (templateState.id && !templateState.edited) {
          params.append('templateId', templateState.id);
        }
        const target = `Results.html?${params.toString()}`;
        const resultsEncodedLength = encodeURIComponent(query).length;

        if (target.length > MAX_HOME_URL_LENGTH || resultsEncodedLength > MAX_RESULTS_ENCODED_LENGTH) {
          showSearchError('This brief is too detailed for a single research link. Shorten it slightly and keep the most important criteria.');
          return;
        }

        isNavigating = true;
        findBtn.disabled = true;
        findBtn.setAttribute('aria-busy', 'true');
        findBtnLabel.textContent = 'Opening research…';
        window.location.href = target;
      }

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        submitResearch();
      });

      searchInput.addEventListener('input', () => {
        updateCounter();
        if (!searchError.hidden) clearSearchError();
      });

      searchInput.addEventListener('keydown', (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          form.requestSubmit();
        }
      });

      window.addEventListener('pageshow', (event) => {
        if (event.persisted) resetSubmitButton();
      });

      // ---- Community template chip (Discover -> Use template) ----
      const templateChipSlot = document.getElementById('templateChipSlot');
      const templateChipName = document.getElementById('templateChipName');
      const templateChipMeta = document.getElementById('templateChipMeta');
      const templateChipNote = document.getElementById('templateChipNote');
      const templateChipRemove = document.getElementById('templateChipRemove');
      const browseTemplatesBtn = document.getElementById('browseTemplatesBtn');
      const templateState = { id: null, name: '', version: 1, baseline: null, edited: false };

      function updateTemplateChip() {
        if (!templateState.id) { templateChipSlot.hidden = true; return; }
        templateChipSlot.hidden = false;
        templateChipName.textContent = templateState.name;
        const versionText = `v${templateState.version}`;
        if (templateState.edited) {
          templateChipMeta.textContent = `Edited ${versionText}`;
          templateChipMeta.classList.add('is-edited');
          templateChipNote.textContent = 'You changed the template text. This run will parse your edited brief instead of the template\u2019s saved structured criteria.';
        } else {
          templateChipMeta.textContent = `Using as-is ${versionText}`;
          templateChipMeta.classList.remove('is-edited');
          templateChipNote.textContent = 'This run will use the template\u2019s saved structured criteria. You can still edit the brief before starting.';
        }
      }

      function clearTemplate() {
        templateState.id = null;
        templateState.baseline = null;
        templateState.edited = false;
        updateTemplateChip();
      }

      if (browseTemplatesBtn) {
        browseTemplatesBtn.addEventListener('click', () => { window.location.href = 'Discover.html'; });
      }
      if (templateChipRemove) {
        templateChipRemove.addEventListener('click', () => {
          clearTemplate();
          try {
            const params = new URLSearchParams(window.location.search);
            if (params.has('templateId')) {
              params.delete('templateId');
              const search = params.toString() ? `?${params.toString()}` : '';
              window.history.replaceState(null, '', `${window.location.pathname}${search}`);
            }
          } catch {}
        });
      }

      async function loadTemplateChip() {
        let templateId = null;
        try { templateId = new URLSearchParams(window.location.search).get('templateId'); } catch {}
        if (!templateId || !/^[A-Za-z0-9_-]{20,40}$/.test(templateId)) return;
        try {
          const res = await fetch(`${BACKEND_URL}/api/templates/${encodeURIComponent(templateId)}`, {
            credentials: 'include',
            headers: { Accept: 'application/json' }
          });
          if (!res.ok) {
            clearTemplate();
            return;
          }
          const payload = await res.json();
          const t = payload && payload.template;
          if (!t) { clearTemplate(); return; }
          templateState.id = t.id || templateId;
          templateState.name = t.title || 'Community template';
          templateState.version = Number(t.version || 1);
          if (!searchInput.value.trim()) {
            searchInput.value = t.summary || t.title || '';
            updateCounter();
          }
          templateState.baseline = searchInput.value;
          templateState.edited = false;
          updateTemplateChip();
        } catch {
          clearTemplate();
        }
      }
      loadTemplateChip();

      searchInput.addEventListener('input', () => {
        if (templateState.id && templateState.baseline !== null) {
          const edited = searchInput.value !== templateState.baseline;
          if (edited !== templateState.edited) {
            templateState.edited = edited;
            updateTemplateChip();
          }
        }
      });


      async function fetchWithTimeout(path) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        try {
          return await fetch(`${BACKEND_URL}${path}`, {
            credentials: 'include',
            signal: controller.signal
          });
        } finally {
          clearTimeout(timeoutId);
        }
      }

      function redirectToLogin() {
        window.location.href = 'Login.html';
      }

      function showPlanLoading() {
        planLoading.hidden = false;
        planPill.hidden = true;
        planError.hidden = true;
      }

      function showPlanError() {
        planLoading.hidden = true;
        planPill.hidden = true;
        planError.hidden = false;
        usageBadge.hidden = true;
        hintText.textContent = DEFAULT_HINT;
        searchHint.classList.remove('is-warning');
      }

      function renderUsage(usage) {
        usageBadge.hidden = true;
        hintText.textContent = DEFAULT_HINT;
        searchHint.classList.remove('is-warning');
        if (!usage || typeof usage !== 'object') return;

        const hasLimitValue = usage.creditLimit != null || usage.searchLimit != null;
        const limit = Number(usage.creditLimit ?? usage.searchLimit ?? 0);
        const used = Number(usage.creditsUsed ?? usage.searchesUsed ?? 0);
        const bonus = Number(usage.bonusCredits ?? usage.bonusSearches ?? 0);
        if (![limit, used, bonus].every(Number.isFinite) || limit < 0 || used < 0 || bonus < 0 || (!hasLimitValue && bonus === 0)) return;

        const monthlyLeft = Math.max(0, limit - used);
        const totalLeft = monthlyLeft + bonus;
        const visible = `${totalLeft.toLocaleString('en-US')} ${totalLeft === 1 ? 'credit' : 'credits'} left`;
        const breakdown = bonus > 0
          ? `${monthlyLeft} of ${limit} monthly credits plus ${bonus} bonus credits remaining`
          : `${monthlyLeft} of ${limit} credits remaining`;

        usageBadge.textContent = visible;
        usageBadge.title = breakdown;
        usageBadge.setAttribute('aria-label', breakdown);
        usageBadge.classList.toggle('is-empty', totalLeft === 0);
        usageBadge.classList.toggle('is-low', totalLeft > 0 && limit > 0 && totalLeft <= Math.max(1, Math.ceil(limit * .2)));
        usageBadge.hidden = false;

        if (totalLeft === 0) {
          hintText.textContent = 'No credits left. Check your plan above.';
          searchHint.classList.add('is-warning');
        }
      }

      async function loadPlan() {
        const res = await fetchWithTimeout('/api/subscription/me');
        if (res.status === 401 || res.status === 403) {
          redirectToLogin();
          return;
        }
        if (!res.ok) throw new Error('Plan request failed');

        const data = await res.json();
        if (!data || !data.ok) throw new Error('Invalid plan response');

        const tier = typeof data.tier === 'string' ? data.tier.trim().toLowerCase() : 'free';
        const labels = { free: 'Free plan', starter: 'Starter plan', growth: 'Growth plan', agency: 'Agency plan' };
        if (!Object.prototype.hasOwnProperty.call(labels, tier)) throw new Error('Unknown plan tier');

        const isPaid = tier !== 'free';
        planName.textContent = labels[tier];
        planPill.classList.remove('is-free', 'is-paid');
        planPill.classList.add(isPaid ? 'is-paid' : 'is-free');
        planPill.setAttribute('aria-label', `${labels[tier]} — view plan details`);
        renderUsage(data.usage);

        planLoading.hidden = true;
        planError.hidden = true;
        planPill.hidden = false;
      }

      async function checkSessionAndPlan() {
        if (isCheckingSession) return;
        isCheckingSession = true;
        showPlanLoading();
        try {
          const res = await fetchWithTimeout('/api/auth/me');
          if (res.status === 401 || res.status === 403) {
            redirectToLogin();
            return;
          }
          if (!res.ok) throw new Error('Session check failed');
          await loadPlan();
        } catch {
          // Network/server trouble must not block a research brief or force a false logout.
          showPlanError();
        } finally {
          isCheckingSession = false;
        }
      }

      planError.addEventListener('click', checkSessionAndPlan);
      updateCounter();
      checkSessionAndPlan();
    })();
