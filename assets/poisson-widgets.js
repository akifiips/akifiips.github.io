(() => {
  'use strict';

  function poisPmf(lam, k) {
    if (k < 0) return 0;
    let p = Math.exp(-lam);
    for (let i = 1; i <= k; i++) p = (p * lam) / i;
    return p;
  }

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

  /* Figure 1: Interactive Poisson PMF & Tail Explorer */
  const pSvg = document.getElementById('pois-svg');
  const pReadout = document.getElementById('pois-readout');
  if (pSvg && pReadout) {
    const sLam = document.getElementById('pois-lam');
    const sK = document.getElementById('pois-k');
    const vLam = document.getElementById('pois-lam-val');
    const vK = document.getElementById('pois-k-val');
    const normBtn = document.getElementById('pois-norm-toggle');
    let tailMode = 'ge';
    let showNorm = false;

    function renderPois() {
      const lam = Number(sLam.value);
      const maxK = Math.max(12, Math.ceil(lam + 4 * Math.sqrt(lam) + 2));
      sK.max = String(maxK);
      let kCut = Math.min(maxK, Number(sK.value));
      sK.value = String(kCut);
      vLam.textContent = lam.toFixed(1);
      vK.textContent = String(kCut);

      const probs = [];
      let maxP = 0;
      let cdfLe = 0;
      for (let k = 0; k <= maxK; k++) {
        const pk = poisPmf(lam, k);
        probs.push(pk);
        if (pk > maxP) maxP = pk;
        if (k <= kCut) cdfLe += pk;
      }
      const tailProb = tailMode === 'le' ? cdfLe : Math.max(0, 1 - (cdfLe - probs[kCut]));
      const sd = Math.sqrt(lam);
      if (showNorm) maxP = Math.max(maxP, normalPdf(lam, lam, sd));
      maxP = Math.max(0.10, maxP) * 1.15;

      const W = 600, H = 225, pad = { l: 46, r: 16, t: 18, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (maxK + 1);
      const barW = Math.max(4, Math.min(28, step * 0.72));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${val.toFixed(2)}</text>`;
      });

      const labelEvery = maxK > 30 ? 5 : maxK > 16 ? 2 : 1;
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (probs[k] / maxP) * ph;
        const inTail = (tailMode === 'ge' && k >= kCut) || (tailMode === 'le' && k <= kCut);
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${inTail ? '#cc2446' : '#20212628'}"/>`;
        if (k % labelEvery === 0 || k === kCut) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${k === kCut ? '#cc2446' : '#65666f'}" font-weight="${k === kCut ? '700' : '400'}">${k}</text>`;
        }
      }

      if (showNorm) {
        let pts = [];
        for (let i = 0; i <= 140; i++) {
          const x = -0.5 + (i / 140) * (maxK + 1);
          const px = pad.l + ((x + 0.5) / (maxK + 1)) * pw;
          const py = H - pad.b - (normalPdf(x, lam, sd) / maxP) * ph;
          pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
        }
        out += `<polyline points="${pts.join(' ')}" fill="none" stroke="#202126" stroke-width="1.8" stroke-dasharray="5 3"/>`;
      }

      pSvg.innerHTML = out;
      const sym = tailMode === 'ge' ? '≥' : '≤';
      pReadout.innerHTML =
        `<strong>Poisson(λ = ${lam.toFixed(1)})</strong>: Mean = Var = <strong>${lam.toFixed(1)}</strong>, SD = <strong>${sd.toFixed(2)}</strong> · ` +
        `<strong>P(X ${sym} ${kCut}) = ${tailProb.toFixed(4)} (${(tailProb * 100).toFixed(1)}%)</strong>`;
    }

    [sLam, sK].forEach(el => el.addEventListener('input', renderPois));
    document.querySelectorAll('#widget-pois [data-ptail]').forEach(btn => {
      btn.addEventListener('click', () => {
        tailMode = btn.dataset.ptail;
        document.querySelectorAll('#widget-pois [data-ptail]').forEach(b => b.classList.toggle('active', b === btn));
        renderPois();
      });
    });
    normBtn?.addEventListener('click', () => {
      showNorm = !showNorm;
      normBtn.classList.toggle('active', showNorm);
      renderPois();
    });
    renderPois();
  }

  /* Figure 2: Law of Rare Events Comparator (Binomial vs Poisson) */
  const rSvg = document.getElementById('rare-svg');
  const rReadout = document.getElementById('rare-readout');
  if (rSvg && rReadout) {
    const sN = document.getElementById('rare-n');
    const sLam = document.getElementById('rare-lam');
    const vN = document.getElementById('rare-n-val');
    const vLam = document.getElementById('rare-lam-val');

    function renderRare() {
      const n = Number(sN.value);
      let lam = Number(sLam.value);
      if (lam >= n * 0.8) { lam = n * 0.8; sLam.value = lam.toFixed(1); }
      const p = lam / n;
      vN.textContent = String(n);
      vLam.textContent = lam.toFixed(1);

      const maxK = Math.min(n, Math.max(12, Math.ceil(lam + 4 * Math.sqrt(lam) + 1)));
      const bArr = [], pArr = [];
      let maxP = 0, maxDiff = 0;
      for (let k = 0; k <= maxK; k++) {
        const bp = binomPmf(n, k, p);
        const pp = poisPmf(lam, k);
        bArr.push(bp);
        pArr.push(pp);
        maxP = Math.max(maxP, bp, pp);
        maxDiff = Math.max(maxDiff, Math.abs(bp - pp));
      }
      maxP *= 1.18;

      const W = 600, H = 215, pad = { l: 46, r: 16, t: 24, b: 30 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (maxK + 1);
      const barW = Math.max(5, Math.min(26, step * 0.62));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<rect x="${pad.l + 8}" y="5" width="10" height="10" fill="#20212630"/><text x="${pad.l + 22}" y="14" font-size="10" fill="#65666f">Binomial(n=${n}, p=${p.toFixed(3)})</text>`;
      out += `<circle cx="${pad.l + 210}" cy="10" r="4" fill="#cc2446"/><text x="${pad.l + 220}" y="14" font-size="10" fill="#cc2446">Poisson(λ=${lam.toFixed(1)})</text>`;

      let linePts = [];
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (bArr[k] / maxP) * ph;
        const py = H - pad.b - (pArr[k] / maxP) * ph;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="#20212628" stroke="#20212640" stroke-width="0.7"/>`;
        linePts.push(`${cx.toFixed(1)},${py.toFixed(1)}`);
        if (maxK <= 16 || k % 2 === 0) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 11}" text-anchor="middle" font-size="10" fill="#65666f">${k}</text>`;
        }
      }
      out += `<polyline points="${linePts.join(' ')}" fill="none" stroke="#cc2446" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const py = H - pad.b - (pArr[k] / maxP) * ph;
        out += `<circle cx="${cx.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="#cc2446"/>`;
      }

      rSvg.innerHTML = out;
      rReadout.innerHTML =
        `<strong>Binomial(${n}, p = ${p.toFixed(4)})</strong> vs. <strong>Poisson(λ = ${lam.toFixed(1)})</strong> · ` +
        `Max probability difference across all k: <strong>${(maxDiff * 100).toFixed(2)}%</strong>`;
    }

    [sN, sLam].forEach(el => el.addEventListener('input', renderRare));
    renderRare();
  }

  /* Figure 3: DSMB Clinical Safety Signal Explorer */
  const dSvg = document.getElementById('dsmb-svg');
  const dReadout = document.getElementById('dsmb-readout');
  if (dSvg && dReadout) {
    const sR = document.getElementById('dsmb-r');
    const sT = document.getElementById('dsmb-t');
    const sK = document.getElementById('dsmb-k');
    const vR = document.getElementById('dsmb-r-val');
    const vT = document.getElementById('dsmb-t-val');
    const vK = document.getElementById('dsmb-k-val');

    function renderDsmb() {
      const rate100 = Number(sR.value);
      const T = Number(sT.value);
      const lam = (rate100 / 100) * T;
      const maxK = Math.max(15, Math.ceil(lam + 4.5 * Math.sqrt(lam) + 2));
      sK.max = String(maxK);
      let kObs = Math.min(maxK, Number(sK.value));
      sK.value = String(kObs);

      vR.textContent = rate100.toFixed(1);
      vT.textContent = String(T);
      vK.textContent = String(kObs);

      const probs = [];
      let maxP = 0, cdfLt = 0;
      for (let k = 0; k <= maxK; k++) {
        const pk = poisPmf(lam, k);
        probs.push(pk);
        if (pk > maxP) maxP = pk;
        if (k < kObs) cdfLt += pk;
      }
      const pVal = Math.max(0, 1 - cdfLt);
      maxP *= 1.18;

      const W = 600, H = 220, pad = { l: 44, r: 16, t: 24, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (maxK + 1);
      const barW = Math.max(4, Math.min(24, step * 0.72));
      const cutX = pad.l + kObs * step;

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<rect x="${cutX.toFixed(1)}" y="${pad.t}" width="${(W - pad.r - cutX).toFixed(1)}" height="${ph}" fill="#cc24460d"/>`;
      out += `<line x1="${cutX.toFixed(1)}" y1="${pad.t}" x2="${cutX.toFixed(1)}" y2="${H - pad.b}" stroke="#cc2446" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${Math.min(W - 95, cutX + 6).toFixed(1)}" y="${pad.t + 12}" font-size="10" font-weight="700" fill="#cc2446">Observed ≥ ${kObs}</text>`;

      const labelEvery = maxK > 24 ? 4 : maxK > 14 ? 2 : 1;
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (probs[k] / maxP) * ph;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${k >= kObs ? '#cc2446' : '#20212628'}"/>`;
        if (k % labelEvery === 0 || k === kObs) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${k === kObs ? '#cc2446' : '#65666f'}" font-weight="${k === kObs ? '700' : '400'}">${k}</text>`;
        }
      }

      dSvg.innerHTML = out;
      const flag = pVal < 0.05 ? 'Signal flagged (p < 0.05)' : 'Consistent with background (p ≥ 0.05)';
      dReadout.innerHTML =
        `Expected SAEs <strong>λ = ${lam.toFixed(2)}</strong> (${rate100.toFixed(1)}/100 PY × ${T} PY) · ` +
        `<strong>P(X ≥ ${kObs} | λ = ${lam.toFixed(2)}) = ${(pVal * 100).toFixed(2)}%</strong> · <strong>${flag}</strong>`;
    }

    [sR, sT, sK].forEach(el => el.addEventListener('input', renderDsmb));
    renderDsmb();
  }
})();
