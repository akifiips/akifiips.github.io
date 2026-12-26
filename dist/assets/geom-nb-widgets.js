(() => {
  'use strict';

  function geomPmf(p, k) {
    if (k < 0) return 0;
    return Math.pow(1 - p, k) * p;
  }

  // O(k) recurrence avoids binomial-coefficient overflow for any r > 0 and k >= 0
  function nbProbs(r, p, maxK) {
    const arr = new Float64Array(maxK + 1);
    const q = 1 - p;
    let pk = Math.pow(p, r);
    arr[0] = pk;
    for (let k = 1; k <= maxK; k++) {
      pk = pk * ((r + k - 1) / k) * q;
      arr[k] = pk;
    }
    return arr;
  }

  function poisProbs(lam, maxK) {
    const arr = new Float64Array(maxK + 1);
    let pk = Math.exp(-lam);
    arr[0] = pk;
    for (let k = 1; k <= maxK; k++) {
      pk = (pk * lam) / k;
      arr[k] = pk;
    }
    return arr;
  }

  function fmtTick(val, maxP) {
    return maxP < 0.1 ? val.toFixed(3) : val.toFixed(2);
  }

  /* Figure 1: Interactive Geometric PMF & Tail Explorer */
  const gSvg = document.getElementById('geom-svg');
  const gReadout = document.getElementById('geom-readout');
  if (gSvg && gReadout) {
    const sP = document.getElementById('geom-p');
    const sK = document.getElementById('geom-k');
    const vP = document.getElementById('geom-p-val');
    const vK = document.getElementById('geom-k-val');

    function renderGeom() {
      const p = Number(sP.value);
      const mean = (1 - p) / p;
      const sd = Math.sqrt(1 - p) / p;
      const maxK = Math.min(35, Math.max(10, Math.ceil(mean + 3.2 * sd)));
      sK.max = String(maxK);
      let kCut = Math.min(maxK, Number(sK.value));
      sK.value = String(kCut);

      vP.textContent = p.toFixed(2);
      vK.textContent = String(kCut);

      const probs = [];
      for (let k = 0; k <= maxK; k++) probs.push(geomPmf(p, k));
      const maxP = Math.min(1.0, p * 1.15);

      const W = 600, H = 220, pad = { l: 48, r: 16, t: 18, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (maxK + 1);
      const barW = Math.max(4, Math.min(28, step * 0.72));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${fmtTick(val, maxP)}</text>`;
      });

      const labelEvery = maxK > 24 ? 5 : maxK > 14 ? 2 : 1;
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (probs[k] / maxP) * ph;
        const inTail = k >= kCut;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${inTail ? '#cc2446' : '#20212628'}"/>`;
        const crowded = step < 18 && k !== kCut && Math.abs(k - kCut) === 1;
        if (!crowded && (k % labelEvery === 0 || k === kCut)) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${k === kCut ? '#cc2446' : '#65666f'}" font-weight="${k === kCut ? '700' : '400'}">${k}</text>`;
        }
      }

      gSvg.innerHTML = out;
      const tailGe = Math.pow(1 - p, kCut);
      gReadout.innerHTML =
        `<strong>Geometric(p = ${p.toFixed(2)})</strong>: Expected failures <strong>E[X] = ${mean.toFixed(2)}</strong> (total trials <strong>${(1 / p).toFixed(2)}</strong>), SD = <strong>${sd.toFixed(2)}</strong> · ` +
        `<strong>P(X = ${kCut}) = ${probs[kCut].toFixed(4)}</strong> · Shaded <strong>P(X ≥ ${kCut}) = ${(tailGe * 100).toFixed(1)}%</strong>`;
    }

    [sP, sK].forEach(el => el.addEventListener('input', renderGeom));
    renderGeom();
  }

  /* Figure 2: Interactive Negative Binomial PMF Explorer (unclipped dynamic window) */
  const nSvg = document.getElementById('nb-svg');
  const nReadout = document.getElementById('nb-readout');
  if (nSvg && nReadout) {
    const sR = document.getElementById('nb-r');
    const sP = document.getElementById('nb-p');
    const vR = document.getElementById('nb-r-val');
    const vP = document.getElementById('nb-p-val');

    function renderNb() {
      const r = Number(sR.value);
      const p = Number(sP.value);
      vR.textContent = String(r);
      vP.textContent = p.toFixed(2);

      const mean = (r * (1 - p)) / p;
      const variance = (r * (1 - p)) / (p * p);
      const sd = Math.sqrt(variance);
      const maxK = Math.max(12, Math.ceil(mean + 3.4 * sd));
      const minK = maxK > 80 ? Math.max(0, Math.floor(mean - 3.2 * sd)) : 0;
      const span = maxK - minK + 1;

      const allProbs = nbProbs(r, p, maxK);
      let maxP = 0;
      for (let k = minK; k <= maxK; k++) {
        if (allProbs[k] > maxP) maxP = allProbs[k];
      }
      maxP = Math.min(1.0, Math.max(1e-6, maxP) * 1.16);

      const W = 600, H = 220, pad = { l: 50, r: 16, t: 18, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / span;
      const barW = Math.max(2, Math.min(24, step * 0.72));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${fmtTick(val, maxP)}</text>`;
      });

      const labelEvery = span > 100 ? 20 : span > 50 ? 10 : span > 24 ? 5 : span > 14 ? 2 : 1;
      for (let k = minK; k <= maxK; k++) {
        const cx = pad.l + (k - minK + 0.5) * step;
        const bh = (allProbs[k] / maxP) * ph;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="#cc2446"/>`;
        if (k % labelEvery === 0) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${k}</text>`;
        }
      }

      // Dashed mean line (always inside [minK, maxK])
      const mx = pad.l + (mean - minK + 0.5) * step;
      out += `<line x1="${mx.toFixed(1)}" y1="${pad.t}" x2="${mx.toFixed(1)}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.5" stroke-dasharray="4 3"/>`;

      nSvg.innerHTML = out;
      nReadout.innerHTML =
        `<strong>NB(r = ${r}, p = ${p.toFixed(2)})</strong>${r === 1 ? ' (= Geometric)' : ''}: &nbsp;` +
        `Mean <strong>E[X] = ${mean.toFixed(2)}</strong> · Var = <strong>${variance.toFixed(2)}</strong> (SD = ${sd.toFixed(2)}) · ` +
        `Var / Mean = <strong>${(1 / p).toFixed(2)}×</strong>`;
    }

    [sR, sP].forEach(el => el.addEventListener('input', renderNb));
    renderNb();
  }

  /* Figure 4: Interactive Poisson vs. Negative Binomial Overdispersion Explorer */
  const odSvg = document.getElementById('od-svg');
  const odReadout = document.getElementById('od-readout');
  if (odSvg && odReadout) {
    const sMu = document.getElementById('od-mu');
    const sR = document.getElementById('od-r');
    const vMu = document.getElementById('od-mu-val');
    const vR = document.getElementById('od-r-val');

    function renderOd() {
      const mu = Number(sMu.value);
      const r = Number(sR.value);
      vMu.textContent = mu.toFixed(1);
      vR.textContent = r.toFixed(1);

      const pNb = r / (r + mu);
      const varNb = mu + (mu * mu) / r;
      const maxK = Math.min(24, Math.max(10, Math.ceil(mu + 3.2 * Math.sqrt(varNb))));

      const nbArr = nbProbs(r, pNb, maxK);
      const poisArr = poisProbs(mu, maxK);
      let maxP = 0, nbLe3 = 0, poisLe3 = 0;
      for (let k = 0; k <= maxK; k++) {
        maxP = Math.max(maxP, nbArr[k], poisArr[k]);
        if (k <= 3) { nbLe3 += nbArr[k]; poisLe3 += poisArr[k]; }
      }
      maxP = Math.min(1.0, Math.max(1e-6, maxP) * 1.18);

      const W = 600, H = 225, pad = { l: 48, r: 16, t: 24, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const step = pw / (maxK + 1);
      const barW = Math.max(5, Math.min(26, step * 0.64));

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="#65666f">${fmtTick(val, maxP)}</text>`;
      });

      // Legend
      out += `<rect x="${pad.l + 8}" y="5" width="10" height="10" fill="#20212630"/><text x="${pad.l + 22}" y="14" font-size="10" fill="#65666f">Negative Binomial (μ=${mu.toFixed(1)}, r=${r.toFixed(1)})</text>`;
      out += `<circle cx="${pad.l + 258}" cy="10" r="4" fill="#cc2446"/><text x="${pad.l + 268}" y="14" font-size="10" fill="#cc2446">Poisson (λ=${mu.toFixed(1)})</text>`;

      // Vertical divider at X >= 4 (frequent exacerbators region)
      const cutX = pad.l + 4 * step;
      out += `<line x1="${cutX.toFixed(1)}" y1="${pad.t}" x2="${cutX.toFixed(1)}" y2="${H - pad.b}" stroke="#65666f" stroke-width="1.1" stroke-dasharray="4 3"/>`;
      out += `<text x="${(cutX + 5).toFixed(1)}" y="${pad.t + 12}" font-size="9.5" fill="#65666f">X ≥ 4 (frequent)</text>`;

      let pts = [];
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const bh = (nbArr[k] / maxP) * ph;
        const py = H - pad.b - (poisArr[k] / maxP) * ph;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${k >= 4 ? '#20212648' : '#20212622'}" stroke="#20212645" stroke-width="0.7"/>`;
        pts.push(`${cx.toFixed(1)},${py.toFixed(1)}`);
        if (maxK <= 15 || k % 2 === 0) {
          out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${k}</text>`;
        }
      }
      out += `<polyline points="${pts.join(' ')}" fill="none" stroke="#cc2446" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      for (let k = 0; k <= maxK; k++) {
        const cx = pad.l + (k + 0.5) * step;
        const py = H - pad.b - (poisArr[k] / maxP) * ph;
        out += `<circle cx="${cx.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="#cc2446"/>`;
      }

      odSvg.innerHTML = out;
      const nbGe4 = Math.max(0, 1 - nbLe3);
      const poisGe4 = Math.max(0, 1 - poisLe3);
      odReadout.innerHTML =
        `Mean <strong>μ = ${mu.toFixed(1)}</strong> · NB Variance = <strong>${varNb.toFixed(2)}</strong> (${(varNb / mu).toFixed(2)}× Poisson) · ` +
        `P(X = 0): NB <strong>${(nbArr[0] * 100).toFixed(1)}%</strong> vs. Poisson ${(poisArr[0] * 100).toFixed(1)}% · ` +
        `P(X ≥ 4): NB <strong>${(nbGe4 * 100).toFixed(1)}%</strong> vs. Poisson ${(poisGe4 * 100).toFixed(1)}%`;
    }

    [sMu, sR].forEach(el => el.addEventListener('input', renderOd));
    renderOd();
  }
})();
