(() => {
  'use strict';

  function binomPmf(n, k, p) {
    if (k < 0 || k > n) return 0;
    let c = 1;
    for (let i = 1; i <= k; i++) c = (c * (n - i + 1)) / i;
    return c * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }

  function normalPdf(x, mu, sd) {
    if (sd <= 0) return 0;
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  /* Figure 1: Interactive Bernoulli PMF & Variance Curve */
  const bPmfSvg = document.getElementById('bern-pmf-svg');
  const bVarSvg = document.getElementById('bern-var-svg');
  const bReadout = document.getElementById('bern-readout');
  if (bPmfSvg && bVarSvg && bReadout) {
    const sP = document.getElementById('bern-p');
    const vP = document.getElementById('bern-p-val');

    function renderBern() {
      const p = Number(sP.value);
      const q = 1 - p;
      const v = p * q;
      vP.textContent = p.toFixed(2);

      // Left: PMF bars
      const W = 280, H = 170, pad = { l: 34, r: 16, t: 24, b: 30 };
      const ph = H - pad.t - pad.b;
      const h0 = q * ph;
      const h1 = p * ph;
      bPmfSvg.innerHTML = `
        <text x="${W / 2}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PMF: P(X = x)</text>
        <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>
        <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>
        <text x="${pad.l - 5}" y="${pad.t + 4}" text-anchor="end" font-size="9" fill="#65666f">1.0</text>
        <text x="${pad.l - 5}" y="${H - pad.b + 3}" text-anchor="end" font-size="9" fill="#65666f">0.0</text>
        <rect x="82" y="${H - pad.b - h0}" width="44" height="${Math.max(1, h0)}" fill="#20212628" stroke="#202126" stroke-width="1.2"/>
        <text x="104" y="${H - pad.b - h0 - 6}" text-anchor="middle" font-size="10" fill="#65666f">${q.toFixed(2)}</text>
        <text x="104" y="${H - 12}" text-anchor="middle" font-size="11" fill="#202126">0 (Fail)</text>
        <rect x="176" y="${H - pad.b - h1}" width="44" height="${Math.max(1, h1)}" fill="#cc2446" stroke="#cc2446" stroke-width="1.2"/>
        <text x="198" y="${H - pad.b - h1 - 6}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">${p.toFixed(2)}</text>
        <text x="198" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="#cc2446">1 (Succ)</text>
      `;

      // Right: Variance parabola p(1-p)
      const pw = W - pad.l - pad.r;
      const toX = x => pad.l + x * pw;
      const toY = y => H - pad.b - (y / 0.28) * ph;
      let pts = [];
      for (let i = 0; i <= 60; i++) {
        const x = i / 60;
        pts.push(`${toX(x).toFixed(1)},${toY(x * (1 - x)).toFixed(1)}`);
      }
      bVarSvg.innerHTML = `
        <text x="${W / 2}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Variance: p(1 − p)</text>
        <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>
        <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>
        <text x="${pad.l - 5}" y="${toY(0.25) + 3}" text-anchor="end" font-size="9" fill="#65666f">0.25</text>
        <text x="${pad.l - 5}" y="${H - pad.b + 3}" text-anchor="end" font-size="9" fill="#65666f">0.00</text>
        <text x="${toX(0)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">0</text>
        <text x="${toX(0.5)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">0.5</text>
        <text x="${toX(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">1</text>
        <polyline points="${pts.join(' ')}" fill="none" stroke="#202126" stroke-width="1.7"/>
        <line x1="${toX(p)}" y1="${toY(0)}" x2="${toX(p)}" y2="${toY(v)}" stroke="#cc2446" stroke-width="1.2" stroke-dasharray="3 3"/>
        <circle cx="${toX(p)}" cy="${toY(v)}" r="4.5" fill="#cc2446"/>
      `;

      bReadout.innerHTML =
        `<strong>p = ${p.toFixed(2)}</strong> &nbsp;·&nbsp; Mean <strong>E[X] = ${p.toFixed(2)}</strong> &nbsp;·&nbsp; ` +
        `Variance <strong>Var(X) = ${v.toFixed(4)}</strong> &nbsp;·&nbsp; SD = <strong>${Math.sqrt(v).toFixed(3)}</strong>`;
    }

    sP.addEventListener('input', renderBern);
    renderBern();
  }

  /* Figure 2: Interactive Binomial PMF & Tail Probability Explorer */
  const binSvg = document.getElementById('bin-svg');
  const binReadout = document.getElementById('bin-readout');
  if (binSvg && binReadout) {
    const sN = document.getElementById('bin-n');
    const sP = document.getElementById('bin-p');
    const sK = document.getElementById('bin-k');
    const vN = document.getElementById('bin-n-val');
    const vP = document.getElementById('bin-p-val');
    const vK = document.getElementById('bin-k-val');
    const normBtn = document.getElementById('bin-norm-toggle');
    let tailMode = 'ge';
    let showNorm = false;

    function renderBinom() {
      const n = Number(sN.value);
      const p = Number(sP.value);
      sK.max = String(n);
      let kCut = Math.min(n, Number(sK.value));
      sK.value = String(kCut);
      vN.textContent = String(n);
      vP.textContent = p.toFixed(2);
      vK.textContent = String(kCut);

      const probs = [];
      let maxP = 0;
      let tailProb = 0;
      for (let k = 0; k <= n; k++) {
        const pk = binomPmf(n, k, p);
        probs.push(pk);
        if (pk > maxP) maxP = pk;
        if ((tailMode === 'ge' && k >= kCut) || (tailMode === 'le' && k <= kCut)) tailProb += pk;
      }
      const mu = n * p;
      const sd = Math.sqrt(n * p * (1 - p));
      if (showNorm && sd > 0) maxP = Math.max(maxP, normalPdf(mu, mu, sd));
      maxP = Math.max(0.15, maxP) * 1.14;

      const W = 600, H = 225, pad = { l: 46, r: 16, t: 18, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (n + 1);
      const barW = Math.max(4, Math.min(28, step * 0.72));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${val.toFixed(2)}</text>`;
      });

      const labelEvery = n > 24 ? 5 : n > 14 ? 2 : 1;
      for (let k = 0; k <= n; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (probs[k] / maxP) * ph;
        const inTail = (tailMode === 'ge' && k >= kCut) || (tailMode === 'le' && k <= kCut);
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${inTail ? '#cc2446' : '#20212628'}"/>`;
        if (k % labelEvery === 0 || k === n || k === kCut) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${k === kCut ? '#cc2446' : '#65666f'}" font-weight="${k === kCut ? '700' : '400'}">${k}</text>`;
        }
      }

      if (showNorm && sd > 0) {
        let pts = [];
        for (let i = 0; i <= 140; i++) {
          const x = -0.5 + (i / 140) * (n + 1);
          const px = pad.l + ((x + 0.5) / (n + 1)) * pw;
          const py = H - pad.b - (normalPdf(x, mu, sd) / maxP) * ph;
          pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
        }
        out += `<polyline points="${pts.join(' ')}" fill="none" stroke="#202126" stroke-width="1.8" stroke-dasharray="5 3"/>`;
      }

      binSvg.innerHTML = out;
      const sym = tailMode === 'ge' ? '≥' : '≤';
      const cltOk = n * p >= 10 && n * (1 - p) >= 10;
      binReadout.innerHTML =
        `<strong>Binomial(${n}, ${p.toFixed(2)})</strong>: Mean <strong>np = ${mu.toFixed(2)}</strong>, SD = <strong>${sd.toFixed(2)}</strong> · ` +
        `Shaded <strong>P(X ${sym} ${kCut}) = ${tailProb.toFixed(4)} (${(tailProb * 100).toFixed(1)}%)</strong>` +
        (showNorm ? ` · Normal rule (np ≥ 10 &amp; nq ≥ 10): <strong>${cltOk ? 'Satisfied' : 'Not yet'}</strong>` : '');
    }

    [sN, sP, sK].forEach(el => el.addEventListener('input', renderBinom));
    document.querySelectorAll('#widget-binom [data-btail]').forEach(btn => {
      btn.addEventListener('click', () => {
        tailMode = btn.dataset.btail;
        document.querySelectorAll('#widget-binom [data-btail]').forEach(b => b.classList.toggle('active', b === btn));
        renderBinom();
      });
    });
    normBtn?.addEventListener('click', () => {
      showNorm = !showNorm;
      normBtn.classList.toggle('active', showNorm);
      renderBinom();
    });
    renderBinom();
  }

  /* Figure 3: Phase II Oncology Trial Decision Explorer (n = 20, p0 = 0.20, p1 = 0.45) */
  const trialSvg = document.getElementById('trial-svg');
  const trialReadout = document.getElementById('trial-readout');
  if (trialSvg && trialReadout) {
    const sR = document.getElementById('trial-r');
    const vR = document.getElementById('trial-r-val');
    const n = 20, p0 = 0.20, p1 = 0.45;

    function renderTrial() {
      const r = Number(sR.value);
      vR.textContent = `r = ${r}`;

      const nullP = [], altP = [];
      let alpha = 0, power = 0, maxP = 0;
      for (let k = 0; k <= n; k++) {
        const a = binomPmf(n, k, p0);
        const b = binomPmf(n, k, p1);
        nullP.push(a);
        altP.push(b);
        if (a > maxP) maxP = a;
        if (b > maxP) maxP = b;
        if (k >= r) { alpha += a; power += b; }
      }
      maxP *= 1.16;

      const W = 600, H = 230, pad = { l: 44, r: 16, t: 24, b: 34 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (n + 1);
      const halfW = step * 0.38;

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;

      // Rejection / Advance region shading
      const cutX = pad.l + r * step;
      out += `<rect x="${cutX.toFixed(1)}" y="${pad.t}" width="${(W - pad.r - cutX).toFixed(1)}" height="${ph}" fill="#cc24460d"/>`;
      out += `<line x1="${cutX.toFixed(1)}" y1="${pad.t}" x2="${cutX.toFixed(1)}" y2="${H - pad.b}" stroke="#cc2446" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${(cutX + 6).toFixed(1)}" y="${pad.t + 13}" font-size="10" font-weight="700" fill="#cc2446">Advance (X ≥ ${r})</text>`;

      for (let k = 0; k <= n; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const h0 = (nullP[k] / maxP) * ph;
        const h1 = (altP[k] / maxP) * ph;
        const inRej = k >= r;
        out += `<rect x="${(cx - halfW).toFixed(1)}" y="${(H - pad.b - h0).toFixed(1)}" width="${halfW.toFixed(1)}" height="${Math.max(0.6, h0).toFixed(1)}" fill="${inRej ? '#cc2446' : '#20212630'}"/>`;
        out += `<rect x="${cx.toFixed(1)}" y="${(H - pad.b - h1).toFixed(1)}" width="${halfW.toFixed(1)}" height="${Math.max(0.6, h1).toFixed(1)}" fill="${inRej ? '#202126' : '#20212618'}" stroke="#20212655" stroke-width="0.6"/>`;
        if (k % 2 === 0 || k === r) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 13}" text-anchor="middle" font-size="10" fill="${k === r ? '#cc2446' : '#65666f'}" font-weight="${k === r ? '700' : '400'}">${k}</text>`;
        }
      }

      // Legend
      out += `<rect x="${pad.l + 8}" y="5" width="10" height="10" fill="#cc2446"/><text x="${pad.l + 22}" y="14" font-size="10" fill="#65666f">Null H₀: p₀ = 0.20 (Type I α in crimson)</text>`;
      out += `<rect x="${pad.l + 265}" y="5" width="10" height="10" fill="#202126"/><text x="${pad.l + 279}" y="14" font-size="10" fill="#65666f">Alt H₁: p₁ = 0.45 (Power in charcoal)</text>`;

      trialSvg.innerHTML = out;
      trialReadout.innerHTML =
        `Cutoff <strong>X ≥ ${r}</strong> (out of 20): &nbsp;` +
        `Type I error <strong>α = P(X ≥ ${r} | p₀ = 0.20) = ${(alpha * 100).toFixed(1)}%</strong> &nbsp;·&nbsp; ` +
        `Power <strong>1 − β = P(X ≥ ${r} | p₁ = 0.45) = ${(power * 100).toFixed(1)}%</strong>`;
    }

    sR.addEventListener('input', renderTrial);
    renderTrial();
  }
})();
