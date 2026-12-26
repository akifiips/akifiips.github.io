(() => {
  'use strict';

  /* ── Shared Exact Logit-Normal Quadrature Engine (Matched Verbatim to Verification Grid) ── */
  const NT = 101;
  const T_MIN = -6.0, T_MAX = 4.0;
  const DT = (T_MAX - T_MIN) / (NT - 1);
  const T_GRID = new Float64Array(NT);
  const P_GRID = new Float64Array(NT);

  function logit(p) { return Math.log(p / (1 - p)); }
  function invLogit(x) {
    if (x >= 0) { const e = Math.exp(-x); return 1 / (1 + e); }
    const e = Math.exp(x); return e / (1 + e);
  }
  function normPdf(x, mu, sd) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }
  function logComb(n, k) {
    let s = 0;
    for (let i = 1; i <= k; i++) s += Math.log(n - i + 1) - Math.log(i);
    return s;
  }
  function binomLike(y, n, p) {
    if (p <= 1e-12) return y === 0 ? 1 : 0;
    if (p >= 1 - 1e-12) return y === n ? 1 : 0;
    return Math.exp(logComb(n, y) + y * Math.log(p) + (n - y) * Math.log(1 - p));
  }

  const M_NEX = logit(0.20), S_NEX = 2.0;
  const NEX_PRIOR = new Float64Array(NT);
  for (let i = 0; i < NT; i++) {
    T_GRID[i] = T_MIN + i * DT;
    P_GRID[i] = invLogit(T_GRID[i]);
    NEX_PRIOR[i] = normPdf(T_GRID[i], M_NEX, S_NEX);
  }

  function summarizeDensity(dens, p0, postEx) {
    let norm = 0;
    for (let i = 0; i < NT; i++) norm += dens[i] * DT;
    let mean = 0, cdf = 0, lo = 0, hi = 1, med = 0.5, probGt = 0;
    let gotLo = false, gotMed = false, gotHi = false;
    for (let i = 0; i < NT; i++) {
      const w = (dens[i] * DT) / norm;
      mean += P_GRID[i] * w;
      if (P_GRID[i] > p0) probGt += w;
      cdf += w;
      if (!gotLo && cdf >= 0.025) { lo = P_GRID[i]; gotLo = true; }
      if (!gotMed && cdf >= 0.50) { med = P_GRID[i]; gotMed = true; }
      if (!gotHi && cdf >= 0.975) { hi = P_GRID[i]; gotHi = true; }
    }
    return { mean, med, lo, hi, probGt, postEx, dens, norm };
  }

  function fitBasketModel(yArr, nArr, opts) {
    const K = yArr.length;
    const p0 = opts.p0 ?? 0.15;
    const mode = opts.mode || 'exnex';
    const pi = mode === 'bhm' ? 1.0 : mode === 'independent' ? 0.0 : (opts.pi ?? 0.5);
    const tauScale = opts.tauScale ?? 0.5;

    if (mode === 'pooled') {
      let sy = 0, sn = 0;
      for (let k = 0; k < K; k++) { sy += yArr[k]; sn += nArr[k]; }
      const dens = new Float64Array(NT);
      for (let i = 0; i < NT; i++) dens[i] = binomLike(sy, sn, P_GRID[i]) * NEX_PRIOR[i];
      const st = summarizeDensity(dens, p0, 1.0);
      return Array.from({ length: K }, () => st);
    }

    const bLike = [];
    const indPost = [];
    const nexMarg = new Float64Array(K);
    for (let k = 0; k < K; k++) {
      const bl = new Float64Array(NT);
      const ip = new Float64Array(NT);
      let z = 0;
      for (let i = 0; i < NT; i++) {
        const l = binomLike(yArr[k], nArr[k], P_GRID[i]);
        bl[i] = l;
        const v = l * NEX_PRIOR[i];
        ip[i] = v;
        z += v * DT;
      }
      bLike.push(bl);
      indPost.push(ip);
      nexMarg[k] = z;
    }

    if (mode === 'independent' || pi <= 1e-9) {
      return indPost.map(ip => summarizeDensity(ip, p0, 0.0));
    }

    const NM = 31, NS = 19;
    const muMin = -4.0, muMax = 2.0, dmu = (muMax - muMin) / (NM - 1);
    const tauMin = 0.08, tauMax = 2.48, dtau = (tauMax - tauMin) / (NS - 1);

    const logW = new Float64Array(NM * NS);
    const Lk = Array.from({ length: K }, () => new Float64Array(NM * NS));
    let maxLW = -Infinity;

    for (let im = 0; im < NM; im++) {
      const mu = muMin + im * dmu;
      const logPMu = Math.log(normPdf(mu, M_NEX, 2.0));
      for (let isd = 0; isd < NS; isd++) {
        const tau = tauMin + isd * dtau;
        const logPTau = Math.log(2 * normPdf(tau, 0, tauScale));
        const idx = im * NS + isd;
        let ll = logPMu + logPTau;
        for (let k = 0; k < K; k++) {
          let lk = 0;
          const bl = bLike[k];
          for (let i = 0; i < NT; i++) lk += bl[i] * normPdf(T_GRID[i], mu, tau) * DT;
          Lk[k][idx] = lk;
          const mix = pi * lk + (1 - pi) * nexMarg[k];
          ll += Math.log(Math.max(mix, 1e-300));
        }
        logW[idx] = ll;
        if (ll > maxLW) maxLW = ll;
      }
    }

    const W = new Float64Array(NM * NS);
    let totalW = 0;
    for (let idx = 0; idx < NM * NS; idx++) {
      const w = Math.exp(logW[idx] - maxLW);
      W[idx] = w;
      totalW += w;
    }

    const results = [];
    for (let k = 0; k < K; k++) {
      const marg = new Float64Array(NT);
      let postEx = 0;
      const bl = bLike[k];
      const ip = indPost[k];
      const nm = Math.max(nexMarg[k], 1e-300);

      for (let im = 0; im < NM; im++) {
        const mu = muMin + im * dmu;
        for (let isd = 0; isd < NS; isd++) {
          const idx = im * NS + isd;
          const w = W[idx] / totalW;
          if (w < 1e-8) continue;
          const tau = tauMin + isd * dtau;
          const lk = Lk[k][idx];
          const mix = pi * lk + (1 - pi) * nexMarg[k];
          const wEx = (pi * lk) / mix;
          const wNex = 1 - wEx;
          postEx += w * wEx;
          const lkSafe = Math.max(lk, 1e-300);
          for (let i = 0; i < NT; i++) {
            const dEx = (bl[i] * normPdf(T_GRID[i], mu, tau)) / lkSafe;
            const dNex = ip[i] / nm;
            marg[i] += w * (wEx * dEx + wNex * dNex);
          }
        }
      }
      results.push(summarizeDensity(marg, p0, postEx));
    }
    return results;
  }

  /* ── Figure 1: Master Protocol Architecture Comparator ── */
  const masterSvg = document.getElementById('bt-master-svg');
  const masterReadout = document.getElementById('bt-master-readout');
  if (masterSvg && masterReadout) {
    let activeType = 'basket';
    const btns = document.querySelectorAll('[data-master-type]');

    function renderMaster() {
      let s = '';
      if (activeType === 'basket') {
        s += `
          <rect x="14" y="92" width="136" height="62" rx="5" fill="#f0f0f3" stroke="#202126" stroke-width="1.2"/>
          <text x="82" y="117" text-anchor="middle" font-size="11.5" font-weight="700" fill="#202126">Shared Biomarker</text>
          <text x="82" y="135" text-anchor="middle" font-size="10.5" fill="#65666f">e.g., BRAF V600E</text>

          <rect x="190" y="92" width="128" height="62" rx="5" fill="#cc244612" stroke="#cc2446" stroke-width="1.4"/>
          <text x="254" y="117" text-anchor="middle" font-size="11.5" font-weight="700" fill="#cc2446">Single Therapy</text>
          <text x="254" y="135" text-anchor="middle" font-size="10.5" fill="#202126">Targeted Drug A</text>

          <line x1="150" y1="123" x2="188" y2="123" stroke="#202126" stroke-width="1.3"/>
          <polygon points="188,123 181,119 181,127" fill="#202126"/>
        `;
        const baskets = [
          { y: 26, label: 'Basket 1: Lung (NSCLC)' },
          { y: 80, label: 'Basket 2: Rare Histiocytosis' },
          { y: 134, label: 'Basket 3: Thyroid Cancer' },
          { y: 188, label: 'Basket 4: Colorectal Cancer' }
        ];
        baskets.forEach(b => {
          const cy = b.y + 19;
          s += `<path d="M 318 123 C 345 123, 345 ${cy}, 372 ${cy}" fill="none" stroke="#65666f" stroke-width="1.2"/>`;
          s += `<polygon points="374,${cy} 367,${cy - 3.5} 367,${cy + 3.5}" fill="#65666f"/>`;
          s += `<rect x="376" y="${b.y}" width="210" height="38" rx="4" fill="#ffffff" stroke="#202126" stroke-width="1.1"/>`;
          s += `<text x="388" y="${b.y + 16}" font-size="11" font-weight="700" fill="#202126">${b.label}</text>`;
          s += `<text x="388" y="${b.y + 30}" font-size="9.5" fill="#65666f">Same therapy · evaluated by histology</text>`;
        });
        masterReadout.innerHTML = '<strong>Basket Trial (one therapy, one biomarker, multiple diseases):</strong> Patients with distinct tumor types share a common predictive biomarker and receive the same targeted therapy. The central question is whether efficacy holds across histologies or varies by tissue of origin.';
      } else if (activeType === 'umbrella') {
        s += `
          <rect x="14" y="92" width="136" height="62" rx="5" fill="#f0f0f3" stroke="#202126" stroke-width="1.2"/>
          <text x="82" y="117" text-anchor="middle" font-size="11.5" font-weight="700" fill="#202126">Single Disease</text>
          <text x="82" y="135" text-anchor="middle" font-size="10.5" fill="#65666f">e.g., Lung Cancer</text>

          <rect x="190" y="92" width="128" height="62" rx="5" fill="#ffffff" stroke="#202126" stroke-width="1.2"/>
          <text x="254" y="117" text-anchor="middle" font-size="11.5" font-weight="700" fill="#202126">Genomic Panel</text>
          <text x="254" y="135" text-anchor="middle" font-size="10.5" fill="#65666f">Biomarker screen</text>

          <line x1="150" y1="123" x2="188" y2="123" stroke="#202126" stroke-width="1.3"/>
          <polygon points="188,123 181,119 181,127" fill="#202126"/>
        `;
        const arms = [
          { y: 26, bio: 'Biomarker 1 (EGFR)', drug: 'Drug A' },
          { y: 80, bio: 'Biomarker 2 (ALK)', drug: 'Drug B' },
          { y: 134, bio: 'Biomarker 3 (KRAS)', drug: 'Drug C' },
          { y: 188, bio: 'No targetable marker', drug: 'Standard Care' }
        ];
        arms.forEach((a, i) => {
          const cy = a.y + 19;
          const stroke = i < 3 ? '#cc2446' : '#65666f';
          const fill = i < 3 ? '#cc24460c' : '#f0f0f3';
          s += `<path d="M 318 123 C 345 123, 345 ${cy}, 372 ${cy}" fill="none" stroke="#65666f" stroke-width="1.2"/>`;
          s += `<polygon points="374,${cy} 367,${cy - 3.5} 367,${cy + 3.5}" fill="#65666f"/>`;
          s += `<rect x="376" y="${a.y}" width="210" height="38" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.1"/>`;
          s += `<text x="388" y="${a.y + 16}" font-size="11" font-weight="700" fill="${i < 3 ? '#cc2446' : '#202126'}">${a.bio}</text>`;
          s += `<text x="388" y="${a.y + 30}" font-size="9.5" fill="#65666f">Assigned to ${a.drug}</text>`;
        });
        masterReadout.innerHTML = '<strong>Umbrella Trial (one disease, multiple biomarkers, multiple therapies):</strong> Patients share the same cancer histology, and molecular screening assigns each patient to a matched targeted sub-study.';
      } else {
        s += `
          <rect x="14" y="88" width="134" height="70" rx="5" fill="#f0f0f3" stroke="#202126" stroke-width="1.2"/>
          <text x="81" y="114" text-anchor="middle" font-size="11.5" font-weight="700" fill="#202126">Perpetual</text>
          <text x="81" y="130" text-anchor="middle" font-size="11.5" font-weight="700" fill="#202126">Infrastructure</text>
          <text x="81" y="146" text-anchor="middle" font-size="10" fill="#65666f">Shared control arm</text>

          <line x1="148" y1="123" x2="180" y2="123" stroke="#202126" stroke-width="1.3"/>
          <polygon points="182,123 175,119 175,127" fill="#202126"/>

          <line x1="186" y1="222" x2="584" y2="222" stroke="#202126" stroke-width="1.1"/>
          <polygon points="586,222 579,218 579,226" fill="#202126"/>
          <text x="385" y="238" text-anchor="middle" font-size="10" fill="#65666f">Calendar Time (arms enter and exit continuously)</text>

          <rect x="186" y="34" width="388" height="30" rx="4" fill="#f0f0f3" stroke="#202126" stroke-width="1.1"/>
          <text x="198" y="53" font-size="10.5" font-weight="700" fill="#202126">Shared Control Arm (Standard of Care)</text>

          <rect x="186" y="78" width="196" height="30" rx="4" fill="#ffffff" stroke="#65666f" stroke-dasharray="4 3" stroke-width="1.2"/>
          <text x="198" y="97" font-size="10.5" fill="#65666f">Drug A · Stopped early for futility</text>

          <rect x="186" y="122" width="290" height="30" rx="4" fill="#cc244614" stroke="#cc2446" stroke-width="1.3"/>
          <text x="198" y="141" font-size="10.5" font-weight="700" fill="#cc2446">Drug B · Graduates as new standard</text>

          <rect x="332" y="166" width="242" height="30" rx="4" fill="#ffffff" stroke="#202126" stroke-width="1.2"/>
          <text x="344" y="185" font-size="10.5" font-weight="700" fill="#202126">Drug C · Added mid-trial</text>
        `;
        masterReadout.innerHTML = '<strong>Platform Trial (continuous multi-arm infrastructure):</strong> Operates under a standing protocol with a shared control arm, allowing futile interventions to exit and new interventions to enter over time (for example, RECOVERY and I-SPY 2).';
      }
      masterSvg.innerHTML = s;
    }

    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeType = btn.getAttribute('data-master-type');
        btns.forEach(b => b.classList.toggle('active', b === btn));
        renderMaster();
      });
    });
    renderMaster();
  }

  /* ── Figure 2: Lumping vs. Splitting vs. Borrowing Explorer (5-Basket Example) ── */
  const bSvg = document.getElementById('bt-borrow-svg');
  const bReadout = document.getElementById('bt-borrow-readout');
  if (bSvg && bReadout) {
    const sRareY = document.getElementById('bt-rare-y');
    const sResY = document.getElementById('bt-res-y');
    const vRareY = document.getElementById('bt-rare-y-val');
    const vResY = document.getElementById('bt-res-y-val');
    const mBtns = document.querySelectorAll('[data-borrow-mode]');
    let mode = 'exnex';

    const baseNames = ['Basket A (n = 20)', 'Basket B (n = 18)', 'Basket C (n = 15)', 'Basket D · Rare (n = 6)', 'Basket E · Resistant (n = 15)'];
    const baseN = [20, 18, 15, 6, 15];

    function renderBorrow() {
      const rareY = Number(sRareY.value);
      const resY = Number(sResY.value);
      vRareY.textContent = `${rareY} / 6`;
      vResY.textContent = `${resY} / 15`;

      const yArr = [8, 7, 6, rareY, resY];
      const res = fitBasketModel(yArr, baseN, { mode, p0: 0.15, pi: 0.5, tauScale: 0.5 });

      const W = 620, H = 264, pad = { l: 184, r: 84, t: 26, b: 36 };
      const pw = W - pad.l - pad.r;
      const xOf = p => pad.l + Math.max(0, Math.min(1, p)) * pw;
      const rowH = (H - pad.t - pad.b) / 5;

      let out = '';
      [0, 0.15, 0.25, 0.50, 0.75, 1.0].forEach(p => {
        const x = xOf(p);
        const isNull = Math.abs(p - 0.15) < 1e-6;
        out += `<line x1="${x.toFixed(1)}" y1="${pad.t - 6}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${isNull ? '#cc2446' : '#e2e2e6'}" stroke-width="${isNull ? '1.3' : '1'}" ${isNull ? 'stroke-dasharray="4 3"' : ''}/>`;
        if (!isNull) {
          out += `<text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#65666f">${Math.round(p * 100)}%</text>`;
        }
      });
      out += `<text x="${xOf(0.15).toFixed(1)}" y="${pad.t - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">Null p₀ = 15%</text>`;
      out += `<text x="${W - 8}" y="${pad.t - 10}" text-anchor="end" font-size="10" font-weight="700" fill="#65666f">P(p &gt; 15%)</text>`;

      res.forEach((st, k) => {
        const cy = pad.t + (k + 0.5) * rowH;
        const rawP = yArr[k] / baseN[k];
        const xRaw = xOf(rawP);
        const xLo = xOf(st.lo), xHi = xOf(st.hi), xMn = xOf(st.mean);
        const isPass = st.probGt >= 0.90;
        const col = isPass ? '#cc2446' : '#202126';

        out += `<text x="${pad.l - 10}" y="${cy - 3}" text-anchor="end" font-size="11" font-weight="${k >= 3 ? '700' : '600'}" fill="#202126">${baseNames[k]}</text>`;
        out += `<text x="${pad.l - 10}" y="${cy + 11}" text-anchor="end" font-size="9.5" fill="#65666f">Observed: ${yArr[k]}/${baseN[k]} (${(rawP * 100).toFixed(1)}%)</text>`;

        out += `<line x1="${xLo.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
        out += `<circle cx="${xRaw.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#ffffff" stroke="#65666f" stroke-width="1.4"/>`;
        if (Math.abs(xMn - xRaw) > 7) {
          out += `<line x1="${xRaw.toFixed(1)}" y1="${(cy - 8).toFixed(1)}" x2="${xMn.toFixed(1)}" y2="${(cy - 8).toFixed(1)}" stroke="#cc244699" stroke-width="1.2"/>`;
        }
        out += `<circle cx="${xMn.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="${col}"/>`;
        out += `<text x="${W - 8}" y="${cy + 4}" text-anchor="end" font-size="11" font-weight="${isPass ? '700' : '400'}" fill="${isPass ? '#cc2446' : '#65666f'}">${(st.probGt * 100).toFixed(1)}%</text>`;
      });

      out += `<circle cx="${pad.l + 6}" cy="${H - 4}" r="3.5" fill="#ffffff" stroke="#65666f" stroke-width="1.3"/>`;
      out += `<text x="${pad.l + 15}" y="${H - 1}" font-size="9.5" fill="#65666f">Observed sample proportion</text>`;
      out += `<circle cx="${pad.l + 178}" cy="${H - 4}" r="4" fill="#cc2446"/>`;
      out += `<text x="${pad.l + 187}" y="${H - 1}" font-size="9.5" fill="#65666f">Posterior mean &amp; 95% CrI</text>`;

      bSvg.innerHTML = out;

      const d = res[3], e = res[4];
      const modeDesc = {
        pooled: `<strong>Complete Pooling:</strong> Assigns every cohort the same pooled posterior mean of <strong>${(e.mean * 100).toFixed(1)}%</strong> (95% CrI [${(e.lo * 100).toFixed(1)}%, ${(e.hi * 100).toFixed(1)}%]), yielding P(p &gt; 15%) = <strong>${(e.probGt * 100).toFixed(1)}%</strong> even for Basket E.`,
        independent: `<strong>Independent Bayesian (No Borrowing):</strong> Protects Basket E (<strong>${(e.mean * 100).toFixed(1)}%</strong>, P = ${(e.probGt * 100).toFixed(1)}%), while Basket D (n = 6) retains a wide 95% CrI of <strong>[${(d.lo * 100).toFixed(1)}%, ${(d.hi * 100).toFixed(1)}%]</strong>.`,
        bhm: `<strong>Standard BHM:</strong> Narrows Basket D to <strong>${(d.mean * 100).toFixed(1)}%</strong> [${(d.lo * 100).toFixed(1)}%, ${(d.hi * 100).toFixed(1)}%], but pulls Basket E upward to <strong>${(e.mean * 100).toFixed(1)}%</strong> (P = ${(e.probGt * 100).toFixed(1)}%) under the single-family exchangeability assumption.`,
        exnex: `<strong>EXNEX (π = 0.50):</strong> Moderately shrinks Basket D (<strong>${(d.mean * 100).toFixed(1)}%</strong>, 95% CrI [${(d.lo * 100).toFixed(1)}%, ${(d.hi * 100).toFixed(1)}%], posterior exchangeable weight ${Math.round(d.postEx * 100)}%) while keeping Basket E near its observed data (<strong>${(e.mean * 100).toFixed(1)}%</strong>, P = ${(e.probGt * 100).toFixed(1)}%, exchangeable weight ${Math.round(e.postEx * 100)}%).`
      };
      bReadout.innerHTML = modeDesc[mode];
    }

    sRareY.addEventListener('input', renderBorrow);
    sResY.addEventListener('input', renderBorrow);
    mBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.getAttribute('data-borrow-mode');
        mBtns.forEach(b => b.classList.toggle('active', b === btn));
        renderBorrow();
      });
    });
    renderBorrow();
  }

  /* ── Figure 3: Standard BHM vs. EXNEX Outsider Sensitivity Explorer ── */
  const exSvg = document.getElementById('bt-exnex-svg');
  const exReadout = document.getElementById('bt-exnex-readout');
  if (exSvg && exReadout) {
    const sPi = document.getElementById('bt-pi-slider');
    const vPi = document.getElementById('bt-pi-val');
    const sY5 = document.getElementById('bt-out-y');
    const vY5 = document.getElementById('bt-out-y-val');

    function renderExnex() {
      const pi = Number(sPi.value);
      const y5 = Number(sY5.value);
      vPi.textContent = `${Math.round(pi * 100)}%`;
      vY5.textContent = `${y5} / 15`;

      const yArr = [8, 7, 6, 6, y5];
      const nArr = [20, 18, 15, 15, 15];
      const bhm = fitBasketModel(yArr, nArr, { mode: 'bhm', p0: 0.15, tauScale: 0.5 })[4];
      const exn = fitBasketModel(yArr, nArr, { mode: 'exnex', p0: 0.15, pi, tauScale: 0.5 })[4];

      const pPts = [];
      let maxD = 0;
      for (let i = 0; i < NT; i++) {
        const p = P_GRID[i];
        if (p < 0.005 || p > 0.72) continue;
        const jac = p * (1 - p);
        const dBhm = (bhm.dens[i] / bhm.norm) / jac;
        const dExn = (exn.dens[i] / exn.norm) / jac;
        if (dBhm > maxD) maxD = dBhm;
        if (dExn > maxD) maxD = dExn;
        pPts.push({ p, dBhm, dExn });
      }
      maxD = Math.max(1, maxD) * 1.15;

      const W = 600, H = 225, pad = { l: 42, r: 20, t: 24, b: 36 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xOf = p => pad.l + (p / 0.70) * pw;
      const yOf = d => H - pad.b - (d / maxD) * ph;

      let pathBhm = '', pathExn = '';
      pPts.forEach((pt, idx) => {
        const x = xOf(pt.p).toFixed(1);
        const yb = yOf(pt.dBhm).toFixed(1);
        const ye = yOf(pt.dExn).toFixed(1);
        pathBhm += (idx === 0 ? `M ${x} ${yb}` : ` L ${x} ${yb}`);
        pathExn += (idx === 0 ? `M ${x} ${ye}` : ` L ${x} ${ye}`);
      });
      const baseY = (H - pad.b).toFixed(1);
      const firstX = xOf(pPts[0].p).toFixed(1);
      const lastX = xOf(pPts[pPts.length - 1].p).toFixed(1);
      const areaExn = `${pathExn} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

      let out = `
        <defs>
          <clipPath id="bt-exnex-gt15">
            <rect x="${xOf(0.15).toFixed(1)}" y="${pad.t}" width="${(W - pad.r - xOf(0.15)).toFixed(1)}" height="${ph}"/>
          </clipPath>
        </defs>
      `;

      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, 0.15, 0.30, 0.45, 0.60].forEach(p => {
        const x = xOf(p);
        const isNull = Math.abs(p - 0.15) < 1e-6;
        out += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${baseY}" stroke="${isNull ? '#cc2446' : '#e2e2e6'}" stroke-width="${isNull ? '1.3' : '1'}" ${isNull ? 'stroke-dasharray="4 3"' : ''}/>`;
        out += `<text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10" fill="${isNull ? '#cc2446' : '#65666f'}" font-weight="${isNull ? '700' : '400'}">${Math.round(p * 100)}%</text>`;
      });
      out += `<text x="${xOf(0.15).toFixed(1)}" y="${pad.t - 7}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">Null p₀ = 15%</text>`;

      out += `<path d="${areaExn}" fill="#cc24461e" clip-path="url(#bt-exnex-gt15)"/>`;
      out += `<path d="${pathBhm}" fill="none" stroke="#65666f" stroke-width="1.9" stroke-dasharray="5 4"/>`;
      out += `<path d="${pathExn}" fill="none" stroke="#cc2446" stroke-width="2.3"/>`;

      out += `<line x1="${W - 220}" y1="${pad.t + 8}" x2="${W - 198}" y2="${pad.t + 8}" stroke="#65666f" stroke-width="2" stroke-dasharray="5 4"/>`;
      out += `<text x="${W - 192}" y="${pad.t + 12}" font-size="10.5" fill="#65666f">Standard BHM (exchangeable)</text>`;
      out += `<line x1="${W - 220}" y1="${pad.t + 26}" x2="${W - 198}" y2="${pad.t + 26}" stroke="#cc2446" stroke-width="2.3"/>`;
      out += `<text x="${W - 192}" y="${pad.t + 30}" font-size="10.5" font-weight="700" fill="#cc2446">EXNEX (mixture prior)</text>`;

      exSvg.innerHTML = out;
      exReadout.innerHTML = `<strong>Cohort 5 (${y5}/15 = ${(y5 / 15 * 100).toFixed(1)}%, alongside four cohorts near 40%):</strong> Standard BHM yields posterior mean <strong>${(bhm.mean * 100).toFixed(1)}%</strong> and P(p &gt; 15%) = <strong>${(bhm.probGt * 100).toFixed(1)}%</strong>. With prior exchangeability weight π = ${Math.round(pi * 100)}%, EXNEX yields posterior mean <strong>${(exn.mean * 100).toFixed(1)}%</strong>, P(p &gt; 15%) = <strong>${(exn.probGt * 100).toFixed(1)}%</strong>, and posterior exchangeability weight <strong>${Math.round(exn.postEx * 100)}%</strong>.`;
    }

    sPi.addEventListener('input', renderExnex);
    sY5.addEventListener('input', renderExnex);
    renderExnex();
  }

  /* ── Figure 4: Calibrated Operating Characteristics Across 4 Scenarios (2,500 Simulated Trials) ── */
  const ocSvg = document.getElementById('bt-oc-svg');
  const ocReadout = document.getElementById('bt-oc-readout');
  if (ocSvg && ocReadout) {
    const OC_DATA = {
      global_null: {
        title: 'Global Null: All 5 baskets inactive (p = 15%)',
        note: 'All three methods are calibrated to achieve roughly the same ~5.5% basket-wise Type I error rate when the therapy is inactive across all tumor types.',
        rows: [
          { name: 'Independent', t1e: 5.5, pow: null },
          { name: 'Standard BHM', t1e: 6.0, pow: null },
          { name: 'EXNEX (π = 0.5)', t1e: 5.7, pow: null }
        ]
      },
      global_alt: {
        title: 'Global Active: All 5 baskets active (p = 35%)',
        note: 'When efficacy is uniform across tissues, borrowing yields substantial power gains over independent evaluation: EXNEX increases power from 70.6% to 84.9%, and Standard BHM reaches 96.0%.',
        rows: [
          { name: 'Independent', t1e: null, pow: 70.6 },
          { name: 'Standard BHM', t1e: null, pow: 96.0 },
          { name: 'EXNEX (π = 0.5)', t1e: null, pow: 84.9 }
        ]
      },
      one_inactive: {
        title: 'One Inactive Basket: 4 active (35%), 1 inactive (15%)',
        note: 'This scenario exposes the core trade-off. Standard BHM raises power to 91.3% in the active cohorts but inflates the Type I error in the inactive cohort to 43.5%. EXNEX retains 81.6% power while reducing inactive-basket Type I error to 14.2%.',
        rows: [
          { name: 'Independent', t1e: 5.1, pow: 69.7 },
          { name: 'Standard BHM', t1e: 43.5, pow: 91.3 },
          { name: 'EXNEX (π = 0.5)', t1e: 14.2, pow: 81.6 }
        ]
      },
      one_active: {
        title: 'One Active Basket: 1 active (35%), 4 inactive (15%)',
        note: 'When only one cohort responds, Standard BHM shrinks the active basket downward toward the four null cohorts (reducing power to 64.0%). EXNEX isolates the active cohort and preserves 69.6% power.',
        rows: [
          { name: 'Independent', t1e: 5.4, pow: 70.1 },
          { name: 'Standard BHM', t1e: 12.4, pow: 64.0 },
          { name: 'EXNEX (π = 0.5)', t1e: 6.4, pow: 69.6 }
        ]
      }
    };

    let activeScen = 'one_inactive';
    const scBtns = document.querySelectorAll('[data-oc-scen]');

    function renderOC() {
      const sc = OC_DATA[activeScen];
      const W = 620, H = 205, pad = { l: 136, r: 90, t: 32, b: 28 };
      const pw = W - pad.l - pad.r;
      const rowH = (H - pad.t - pad.b) / 3;
      const xOf = pct => pad.l + (pct / 100) * pw;

      let out = `<text x="${pad.l}" y="17" font-size="11" font-weight="700" fill="#202126">${sc.title}</text>`;
      [0, 20, 40, 60, 80, 100].forEach(pct => {
        const x = xOf(pct);
        out += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="#e2e2e6"/>`;
        out += `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="9.5" fill="#65666f">${pct}%</text>`;
      });

      sc.rows.forEach((r, idx) => {
        const cy = pad.t + (idx + 0.5) * rowH;
        out += `<text x="${pad.l - 10}" y="${cy + 3}" text-anchor="end" font-size="11" font-weight="${idx === 2 ? '700' : '600'}" fill="#202126">${r.name}</text>`;

        if (r.pow !== null && r.t1e !== null) {
          const wPow = (r.pow / 100) * pw;
          const wT1e = (r.t1e / 100) * pw;
          out += `<rect x="${pad.l}" y="${(cy - 14).toFixed(1)}" width="${Math.max(2, wPow).toFixed(1)}" height="12" rx="2" fill="#202126"/>`;
          out += `<text x="${(pad.l + wPow + 6).toFixed(1)}" y="${(cy - 4.5).toFixed(1)}" font-size="10" fill="#202126">${r.pow.toFixed(1)}% power</text>`;
          out += `<rect x="${pad.l}" y="${(cy + 2).toFixed(1)}" width="${Math.max(2, wT1e).toFixed(1)}" height="12" rx="2" fill="#cc2446"/>`;
          out += `<text x="${(pad.l + wT1e + 6).toFixed(1)}" y="${(cy + 11.5).toFixed(1)}" font-size="10" font-weight="700" fill="#cc2446">${r.t1e.toFixed(1)}% Type I error</text>`;
        } else if (r.pow !== null) {
          const wPow = (r.pow / 100) * pw;
          out += `<rect x="${pad.l}" y="${(cy - 7).toFixed(1)}" width="${Math.max(2, wPow).toFixed(1)}" height="14" rx="2" fill="#202126"/>`;
          out += `<text x="${(pad.l + wPow + 6).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" font-size="10.5" fill="#202126">${r.pow.toFixed(1)}% power</text>`;
        } else if (r.t1e !== null) {
          const wT1e = (r.t1e / 100) * pw;
          out += `<rect x="${pad.l}" y="${(cy - 7).toFixed(1)}" width="${Math.max(2, wT1e).toFixed(1)}" height="14" rx="2" fill="#cc2446"/>`;
          out += `<text x="${(pad.l + wT1e + 6).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" font-size="10.5" font-weight="700" fill="#cc2446">${r.t1e.toFixed(1)}% Type I error</text>`;
        }
      });

      ocSvg.innerHTML = out;
      ocReadout.innerHTML = `<strong>Calibrated simulation (2,500 trials; 5 baskets, n = 19 each; calibrated to ~5.5% Global Null Type I error):</strong> ${sc.note}`;
    }

    scBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeScen = btn.getAttribute('data-oc-scen');
        scBtns.forEach(b => b.classList.toggle('active', b === btn));
        renderOC();
      });
    });
    renderOC();
  }

  /* ── Figure 5: VE-BASKET Case Study Re-Analysis Explorer (Dynamic Readouts Matched Exactly to SVG) ── */
  const veSvg = document.getElementById('bt-vebasket-svg');
  const veReadout = document.getElementById('bt-vebasket-readout');
  if (veSvg && veReadout) {
    const cohorts = [
      { name: 'NSCLC (Lung)', y: 8, n: 19 },
      { name: 'ECD / LCH (Histiocytosis)', y: 6, n: 14 },
      { name: 'Anaplastic Thyroid (ATC)', y: 2, n: 7 },
      { name: 'Cholangiocarcinoma (CCA)', y: 1, n: 8 },
      { name: 'Colorectal (Vem. alone)', y: 0, n: 10 }
    ];
    const yArr = cohorts.map(c => c.y);
    const nArr = cohorts.map(c => c.n);
    const precomputed = {
      independent: fitBasketModel(yArr, nArr, { mode: 'independent', p0: 0.15 }),
      pooled: fitBasketModel(yArr, nArr, { mode: 'pooled', p0: 0.15 }),
      bhm: fitBasketModel(yArr, nArr, { mode: 'bhm', p0: 0.15, tauScale: 0.5 }),
      exnex: fitBasketModel(yArr, nArr, { mode: 'exnex', p0: 0.15, pi: 0.5, tauScale: 0.5 })
    };

    let veMode = 'exnex';
    const veBtns = document.querySelectorAll('[data-ve-mode]');

    function renderVE() {
      const res = precomputed[veMode];
      const W = 620, H = 264, pad = { l: 186, r: 92, t: 26, b: 36 };
      const pw = W - pad.l - pad.r;
      const xOf = p => pad.l + Math.max(0, Math.min(0.75, p)) / 0.75 * pw;
      const rowH = (H - pad.t - pad.b) / cohorts.length;

      let out = '';
      [0, 0.15, 0.30, 0.45, 0.60, 0.75].forEach(p => {
        const x = xOf(p);
        const isNull = Math.abs(p - 0.15) < 1e-6;
        out += `<line x1="${x.toFixed(1)}" y1="${pad.t - 6}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="${isNull ? '#cc2446' : '#e2e2e6'}" stroke-width="${isNull ? '1.3' : '1'}" ${isNull ? 'stroke-dasharray="4 3"' : ''}/>`;
        if (!isNull) {
          out += `<text x="${x.toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#65666f">${Math.round(p * 100)}%</text>`;
        }
      });
      out += `<text x="${xOf(0.15).toFixed(1)}" y="${pad.t - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">Null p₀ = 15%</text>`;
      out += `<text x="${W - 8}" y="${pad.t - 10}" text-anchor="end" font-size="10" font-weight="700" fill="#65666f">P(p &gt; 15%)</text>`;

      res.forEach((st, k) => {
        const c = cohorts[k];
        const cy = pad.t + (k + 0.5) * rowH;
        const rawP = c.y / c.n;
        const xRaw = xOf(rawP), xLo = xOf(st.lo), xHi = xOf(st.hi), xMn = xOf(st.mean);
        const strong = st.probGt >= 0.90;
        const col = strong ? '#cc2446' : '#202126';

        out += `<text x="${pad.l - 10}" y="${cy - 3}" text-anchor="end" font-size="11" font-weight="600" fill="#202126">${c.name}</text>`;
        out += `<text x="${pad.l - 10}" y="${cy + 11}" text-anchor="end" font-size="9.5" fill="#65666f">Observed: ${c.y}/${c.n} (${(rawP * 100).toFixed(1)}%)</text>`;

        out += `<line x1="${xLo.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${xHi.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
        out += `<circle cx="${xRaw.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="#ffffff" stroke="#65666f" stroke-width="1.4"/>`;
        if (Math.abs(xMn - xRaw) > 7) {
          out += `<line x1="${xRaw.toFixed(1)}" y1="${(cy - 8).toFixed(1)}" x2="${xMn.toFixed(1)}" y2="${(cy - 8).toFixed(1)}" stroke="#cc244699" stroke-width="1.2"/>`;
        }
        out += `<circle cx="${xMn.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="${col}"/>`;
        out += `<text x="${W - 8}" y="${cy + 4}" text-anchor="end" font-size="11" font-weight="${strong ? '700' : '400'}" fill="${strong ? '#cc2446' : '#65666f'}">${(st.probGt * 100).toFixed(1)}%</text>`;
      });

      out += `<circle cx="${pad.l + 6}" cy="${H - 4}" r="3.5" fill="#ffffff" stroke="#65666f" stroke-width="1.3"/>`;
      out += `<text x="${pad.l + 15}" y="${H - 1}" font-size="9.5" fill="#65666f">Observed sample ORR</text>`;
      out += `<circle cx="${pad.l + 148}" cy="${H - 4}" r="4" fill="#cc2446"/>`;
      out += `<text x="${pad.l + 157}" y="${H - 1}" font-size="9.5" fill="#65666f">Posterior mean &amp; 95% CrI</text>`;

      veSvg.innerHTML = out;

      // Build readout dynamically from res so numbers always match SVG and table exactly
      const nsclc = res[0], ecd = res[1], atc = res[2], crc = res[4];
      const fmt = v => `${(v * 100).toFixed(1)}%`;
      const msg = {
        independent: `<strong>Independent Bayesian (No Borrowing):</strong> Confirms activity in NSCLC (<strong>${fmt(nsclc.mean)}</strong>, P = ${fmt(nsclc.probGt)}) and ECD/LCH (<strong>${fmt(ecd.mean)}</strong>, P = ${fmt(ecd.probGt)}). For CRC monotherapy (0/10 observed), the posterior mean is <strong>${fmt(crc.mean)}</strong> (P = ${fmt(crc.probGt)}), reflecting residual small-sample uncertainty under the weakly informative prior.`,
        pooled: `<strong>Complete Pooling (17/58 = 29.3%):</strong> Assigns a single pooled posterior mean of <strong>${fmt(crc.mean)}</strong> (P = ${fmt(crc.probGt)}) to all five cohorts, masking the absence of responses in colorectal cancer.`,
        bhm: `<strong>Standard BHM:</strong> Shrinks NSCLC (${fmt(nsclc.mean)}) and ECD/LCH (${fmt(ecd.mean)}) downward while pulling the 0/10 colorectal cohort upward to <strong>${fmt(crc.mean)}</strong> (P = ${fmt(crc.probGt)}).`,
        exnex: `<strong>EXNEX (π = 0.50):</strong> Preserves strong estimates in NSCLC (<strong>${fmt(nsclc.mean)}</strong>, P = ${fmt(nsclc.probGt)}) and ECD/LCH (<strong>${fmt(ecd.mean)}</strong>, P = ${fmt(ecd.probGt)}), borrows modestly into ATC (<strong>${fmt(atc.mean)}</strong>, P = ${fmt(atc.probGt)}), and keeps CRC monotherapy near its observed data (<strong>${fmt(crc.mean)}</strong>, P = ${fmt(crc.probGt)}, posterior exchangeable weight ${Math.round(crc.postEx * 100)}%).`
      };
      veReadout.innerHTML = msg[veMode];
    }

    veBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        veMode = btn.getAttribute('data-ve-mode');
        veBtns.forEach(b => b.classList.toggle('active', b === btn));
        renderVE();
      });
    });
    renderVE();
  }
})();
