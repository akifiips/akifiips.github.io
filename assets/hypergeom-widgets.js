(() => {
  'use strict';

  // Precompute log-factorials up to 600 for exact, overflow-free Hypergeometric & Binomial PMFs
  const MAX_FACT = 600;
  const logFact = new Float64Array(MAX_FACT + 1);
  for (let i = 2; i <= MAX_FACT; i++) logFact[i] = logFact[i - 1] + Math.log(i);

  function logChoose(n, k) {
    if (k < 0 || k > n) return -Infinity;
    return logFact[n] - logFact[k] - logFact[n - k];
  }

  function hgPmf(N, K, n, k) {
    const kMin = Math.max(0, n - (N - K));
    const kMax = Math.min(n, K);
    if (k < kMin || k > kMax) return 0;
    return Math.exp(logChoose(K, k) + logChoose(N - K, n - k) - logChoose(N, n));
  }

  function binomPmf(n, k, p) {
    if (k < 0 || k > n) return 0;
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === n ? 1 : 0;
    return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }

  function fmtTick(val, maxP) {
    return maxP < 0.1 ? val.toFixed(3) : val.toFixed(2);
  }

  /* Figure 2: Interactive Hypergeometric PMF & Support Explorer */
  const hgSvg = document.getElementById('hg-svg');
  const hgReadout = document.getElementById('hg-readout');
  if (hgSvg && hgReadout) {
    const sN = document.getElementById('hg-N');
    const sK = document.getElementById('hg-K');
    const sn = document.getElementById('hg-n');
    const vN = document.getElementById('hg-N-val');
    const vK = document.getElementById('hg-K-val');
    const vn = document.getElementById('hg-n-val');

    function renderHg() {
      const N = Number(sN.value);
      sK.max = String(N - 1);
      sn.max = String(N);
      let K = Math.min(N - 1, Number(sK.value));
      let n = Math.min(N, Number(sn.value));
      sK.value = String(K);
      sn.value = String(n);

      vN.textContent = String(N);
      vK.textContent = String(K);
      vn.textContent = String(n);

      const kMin = Math.max(0, n - (N - K));
      const kMax = Math.min(n, K);
      const p = K / N;
      const mean = n * p;
      const fpc = N > 1 ? (N - n) / (N - 1) : 0;
      const varBin = n * p * (1 - p);
      const varHg = varBin * fpc;

      const probs = [];
      let maxP = 0;
      for (let k = 0; k <= n; k++) {
        const pk = hgPmf(N, K, n, k);
        probs.push(pk);
        if (pk > maxP) maxP = pk;
      }
      maxP = Math.min(1.0, Math.max(1e-6, maxP) * 1.15);

      const W = 600, H = 228, pad = { l: 48, r: 16, t: 26, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (n + 1);
      const barW = Math.max(4, Math.min(28, step * 0.72));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;

      // Compact top legend
      out += `<rect x="${pad.l + 6}" y="6" width="10" height="10" fill="#cc2446"/><text x="${pad.l + 20}" y="15" font-size="10" fill="#65666f">Valid support [${kMin}, ${kMax}]</text>`;
      out += `<circle cx="${pad.l + 174}" cy="11" r="2.6" fill="#b5b5bd"/><text x="${pad.l + 182}" y="15" font-size="10" fill="#65666f">Impossible (P = 0)</text>`;
      out += `<line x1="${pad.l + 306}" y1="11" x2="${pad.l + 324}" y2="11" stroke="#202126" stroke-width="1.5" stroke-dasharray="4 3"/><text x="${pad.l + 330}" y="15" font-size="10" fill="#65666f">Mean μ = ${mean.toFixed(2)}</text>`;

      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${fmtTick(val, maxP)}</text>`;
      });

      // Draw bars flush on x-axis and track placed x-labels to prevent any overlap
      const labelEvery = n > 40 ? 10 : n > 22 ? 5 : n > 12 ? 2 : 1;
      const placedX = [];
      const canPlace = x => placedX.every(px => Math.abs(x - px) >= 20);

      for (let k = 0; k <= n; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const valid = k >= kMin && k <= kMax;
        if (valid && probs[k] > 0) {
          const drawH = Math.max(1.2, (probs[k] / maxP) * ph);
          out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - drawH).toFixed(1)}" width="${barW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#cc2446"/>`;
        } else {
          out += `<circle cx="${cx.toFixed(1)}" cy="${H - pad.b - 3}" r="2" fill="#d5d6dc"/>`;
        }
      }

      // Priority labels: kMin, kMax (if non-overlapping), then regular multiples
      const priority = [kMin];
      if (kMax !== kMin) priority.push(kMax);
      priority.forEach(k => {
        const cx = pad.l + (k + 0.5) * step;
        if (canPlace(cx)) {
          placedX.push(cx);
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">${k}</text>`;
        }
      });
      for (let k = 0; k <= n; k += labelEvery) {
        const cx = pad.l + (k + 0.5) * step;
        if (canPlace(cx)) {
          placedX.push(cx);
          const valid = k >= kMin && k <= kMax;
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${valid ? '#202126' : '#b5b5bd'}">${k}</text>`;
        }
      }

      // Dashed mean line
      const mx = pad.l + (mean + 0.5) * step;
      out += `<line x1="${mx.toFixed(1)}" y1="${pad.t}" x2="${mx.toFixed(1)}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.5" stroke-dasharray="4 3"/>`;

      hgSvg.innerHTML = out;
      hgReadout.innerHTML =
        `<strong>HG(N=${N}, K=${K}, n=${n})</strong> · Valid support: <strong>[${kMin}, ${kMax}]</strong> · ` +
        `Mean = <strong>${mean.toFixed(2)}</strong> · FPC = <strong>${fpc.toFixed(3)}</strong> · ` +
        `Var = <strong>${varHg.toFixed(3)}</strong> (vs. Binomial ${varBin.toFixed(3)})`;
    }

    [sN, sK, sn].forEach(el => el.addEventListener('input', renderHg));
    renderHg();
  }

  /* Figure 3: Hypergeometric vs. Binomial Convergence Explorer */
  const hgbSvg = document.getElementById('hgb-svg');
  const hgbReadout = document.getElementById('hgb-readout');
  if (hgbSvg && hgbReadout) {
    const sN = document.getElementById('hgb-N');
    const sn = document.getElementById('hgb-n');
    const sp = document.getElementById('hgb-p');
    const vN = document.getElementById('hgb-N-val');
    const vn = document.getElementById('hgb-n-val');
    const vp = document.getElementById('hgb-p-val');

    function renderHgb() {
      const N = Number(sN.value);
      let n = Math.min(N, Number(sn.value));
      sn.value = String(n);
      const pTarget = Number(sp.value);
      const K = Math.max(1, Math.min(N - 1, Math.round(N * pTarget)));
      const pActual = K / N;

      vN.textContent = String(N);
      vn.textContent = String(n);
      vp.textContent = pActual.toFixed(2);

      const hgArr = [], binArr = [];
      let maxP = 0, maxDiff = 0;
      for (let k = 0; k <= n; k++) {
        const hp = hgPmf(N, K, n, k);
        const bp = binomPmf(n, k, pActual);
        hgArr.push(hp);
        binArr.push(bp);
        maxP = Math.max(maxP, hp, bp);
        maxDiff = Math.max(maxDiff, Math.abs(hp - bp));
      }
      maxP = Math.min(1.0, Math.max(1e-6, maxP) * 1.18);

      const W = 600, H = 220, pad = { l: 48, r: 16, t: 24, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (n + 1);
      const barW = Math.max(5, Math.min(26, step * 0.64));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${fmtTick(val, maxP)}</text>`;
      });

      out += `<rect x="${pad.l + 8}" y="5" width="10" height="10" fill="#20212630"/><text x="${pad.l + 22}" y="14" font-size="10" fill="#65666f">Hypergeometric (N=${N}, K=${K}, n=${n})</text>`;
      out += `<circle cx="${pad.l + 258}" cy="10" r="4" fill="#cc2446"/><text x="${pad.l + 268}" y="14" font-size="10" fill="#cc2446">Binomial (n=${n}, p=${pActual.toFixed(2)})</text>`;

      let pts = [];
      for (let k = 0; k <= n; k++) {
        const cx = pad.l + (k + 0.5) * step;
        if (hgArr[k] > 0) {
          const drawH = Math.max(1.2, (hgArr[k] / maxP) * ph);
          out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - drawH).toFixed(1)}" width="${barW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="#20212628" stroke="#20212645" stroke-width="0.7"/>`;
        }
        const py = H - pad.b - (binArr[k] / maxP) * ph;
        pts.push(`${cx.toFixed(1)},${py.toFixed(1)}`);
        if (n <= 15 || k % 2 === 0) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${k}</text>`;
        }
      }
      out += `<polyline points="${pts.join(' ')}" fill="none" stroke="#cc2446" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      for (let k = 0; k <= n; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const py = H - pad.b - (binArr[k] / maxP) * ph;
        out += `<circle cx="${cx.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="#cc2446"/>`;
      }

      hgbSvg.innerHTML = out;
      const frac = n / N;
      const fpc = (N - n) / (N - 1);
      hgbReadout.innerHTML =
        `Sampling fraction <strong>n/N = ${(frac * 100).toFixed(1)}%</strong> · ` +
        `FPC = <strong>${fpc.toFixed(3)}</strong> · ` +
        `Max |P<sub>HG</sub> − P<sub>Bin</sub>| = <strong>${maxDiff.toFixed(4)}</strong>`;
    }

    [sN, sn, sp].forEach(el => el.addEventListener('input', renderHgb));
    renderHgb();
  }

  /* Figure 4: Interactive Fisher's Exact Test Explorer (N = 16, K = 7, n = 8) */
  const fSvg = document.getElementById('fisher-svg');
  const fReadout = document.getElementById('fisher-readout');
  if (fSvg && fReadout) {
    const sK = document.getElementById('fish-k');
    const vK = document.getElementById('fish-k-val');
    const cDr = document.getElementById('ft-dr');
    const cDn = document.getElementById('ft-dn');
    const cCr = document.getElementById('ft-cr');
    const cCn = document.getElementById('ft-cn');
    const N = 16, K = 7, n = 8;

    function renderFisher() {
      const kObs = Number(sK.value);
      vK.textContent = String(kObs);

      // Update 2x2 table cells
      cDr.textContent = String(kObs);
      cDn.textContent = String(n - kObs);
      cCr.textContent = String(K - kObs);
      cCn.textContent = String((N - n) - (K - kObs));

      const probs = [];
      let maxP = 0;
      for (let k = 0; k <= K; k++) {
        const pk = hgPmf(N, K, n, k);
        probs.push(pk);
        if (pk > maxP) maxP = pk;
      }
      const pObs = probs[kObs];
      let pOneGe = 0, pOneLe = 0, pTwo = 0;
      for (let k = 0; k <= K; k++) {
        if (k >= kObs) pOneGe += probs[k];
        if (k <= kObs) pOneLe += probs[k];
        if (probs[k] <= pObs + 1e-12) pTwo += probs[k];
      }
      pTwo = Math.min(1, pTwo);
      const pOne = Math.min(1, Math.min(pOneGe, pOneLe));
      const oneLabel = pOneGe <= pOneLe ? `P(X ≥ ${kObs})` : `P(X ≤ ${kObs})`;

      maxP = Math.min(1.0, maxP * 1.18);
      const W = 600, H = 220, pad = { l: 48, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (K + 1);
      const barW = Math.min(40, step * 0.62);

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;

      // Compact legend explaining two-sided tail & observed outline
      out += `<rect x="${pad.l + 6}" y="6" width="10" height="10" fill="#cc2446"/><text x="${pad.l + 20}" y="15" font-size="10" fill="#65666f">Two-sided tail: P(X = j) ≤ P(X = ${kObs})</text>`;
      out += `<rect x="${pad.l + 266}" y="6" width="10" height="10" fill="#cc2446" stroke="#202126" stroke-width="1.6"/><text x="${pad.l + 280}" y="15" font-size="10" fill="#65666f">Observed k = ${kObs}</text>`;

      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${val.toFixed(2)}</text>`;
      });

      for (let k = 0; k <= K; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const drawH = Math.max(1.2, (probs[k] / maxP) * ph);
        const isTwoTail = probs[k] <= pObs + 1e-12;
        const isObs = k === kObs;
        const pctLabel = probs[k] < 0.01 ? (probs[k] * 100).toFixed(2) + '%' : (probs[k] * 100).toFixed(1) + '%';
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - drawH).toFixed(1)}" width="${barW.toFixed(1)}" height="${drawH.toFixed(1)}" fill="${isTwoTail ? '#cc2446' : '#20212628'}" stroke="${isObs ? '#202126' : 'none'}" stroke-width="${isObs ? '1.8' : '0'}"/>`;
        out += `<text x="${cx.toFixed(1)}" y="${(H - pad.b - drawH - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="${isTwoTail ? '#cc2446' : '#65666f'}" font-weight="${isObs ? '700' : '400'}">${pctLabel}</text>`;
        out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="${isObs ? '#cc2446' : '#65666f'}" font-weight="${isObs ? '700' : '400'}">${k}</text>`;
      }

      fSvg.innerHTML = out;
      const sig = pTwo < 0.05 ? 'Significant at α = 0.05' : 'Not significant at α = 0.05';
      fReadout.innerHTML =
        `Drug: <strong>${kObs}/8 (${((kObs / 8) * 100).toFixed(1)}%)</strong> vs. Control: <strong>${K - kObs}/8 (${(((K - kObs) / 8) * 100).toFixed(1)}%)</strong> · ` +
        `One-sided ${oneLabel} = <strong>${pOne.toFixed(4)}</strong> · ` +
        `Two-sided Fisher <strong>p = ${pTwo.toFixed(4)}</strong> (<strong>${sig}</strong>)`;
    }

    sK.addEventListener('input', renderFisher);
    renderFisher();
  }
})();
