(() => {
  'use strict';

  /* Math helpers */
  function normalPdf(x, mu = 0, sd = 1) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  // Abramowitz & Stegun 7.1.26 erf approximation (max error ~1.5e-7)
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * a);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sign * y;
  }

  function normalCdf(x, mu = 0, sd = 1) {
    return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
  }

  function binomPmf(n, k, p) {
    let c = 1;
    for (let i = 1; i <= k; i++) c = (c * (n - i + 1)) / i;
    return c * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }

  /* Figure 3: Interactive Discrete PMF Explorer */
  const pmfSvg = document.getElementById('pmf-svg');
  const pmfReadout = document.getElementById('pmf-readout');
  if (pmfSvg && pmfReadout) {
    const sN = document.getElementById('pmf-n');
    const sP = document.getElementById('pmf-p');
    const vN = document.getElementById('pmf-n-val');
    const vP = document.getElementById('pmf-p-val');
    const nWrap = document.getElementById('pmf-n-wrap');
    const pWrap = document.getElementById('pmf-p-wrap');
    let mode = 'binom';
    let selectedK = 4;

    function getDist() {
      if (mode === 'die') {
        return [1, 2, 3, 4, 5, 6].map(x => ({ x, p: 1 / 6 }));
      }
      const n = Number(sN.value);
      const p = Number(sP.value);
      const arr = [];
      for (let k = 0; k <= n; k++) arr.push({ x: k, p: binomPmf(n, k, p) });
      return arr;
    }

    function renderPmf() {
      const dist = getDist();
      vN.textContent = sN.value;
      vP.textContent = Number(sP.value).toFixed(2);
      nWrap.hidden = mode === 'die';
      pWrap.hidden = mode === 'die';

      if (!dist.some(d => d.x === selectedK)) {
        selectedK = dist[Math.floor(dist.length / 2)].x;
      }

      const W = 600, H = 220;
      const pad = { l: 46, r: 18, t: 18, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const maxP = Math.max(0.35, ...dist.map(d => d.p)) * 1.12;
      const step = pw / dist.length;
      const barW = Math.min(34, step * 0.68);

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.2"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.2"/>`;

      [0, maxP * 0.5, maxP].forEach(val => {
        const y = H - pad.b - (val / maxP) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="#e2e2e6" stroke-width="1"/>`;
        out += `<text x="${pad.l - 7}" y="${y + 4}" text-anchor="end" font-size="10" fill="#65666f">${val.toFixed(2)}</text>`;
      });

      dist.forEach((d, idx) => {
        const cx = pad.l + (idx + 0.5) * step;
        const bh = (d.p / maxP) * ph;
        const y = H - pad.b - bh;
        const isSel = d.x === selectedK;
        const isLe = d.x <= selectedK;
        const fill = isSel ? '#cc2446' : isLe ? '#cc244644' : '#20212622';
        out += `<rect class="pmf-bar" data-k="${d.x}" x="${cx - barW / 2}" y="${y}" width="${barW}" height="${Math.max(1, bh)}" fill="${fill}" stroke="${isSel ? '#cc2446' : '#20212640'}" stroke-width="1" style="cursor:pointer"/>`;
        out += `<text x="${cx}" y="${H - pad.b + 16}" text-anchor="middle" font-size="11" fill="${isSel ? '#cc2446' : '#65666f'}" font-weight="${isSel ? '700' : '400'}">${d.x}</text>`;
      });

      pmfSvg.innerHTML = out;
      pmfSvg.querySelectorAll('.pmf-bar').forEach(el => {
        el.addEventListener('click', () => {
          selectedK = Number(el.dataset.k);
          renderPmf();
        });
      });

      const cur = dist.find(d => d.x === selectedK);
      const cdf = dist.filter(d => d.x <= selectedK).reduce((acc, d) => acc + d.p, 0);
      const mean = dist.reduce((acc, d) => acc + d.x * d.p, 0);
      pmfReadout.innerHTML =
        `Selected x = <strong>${selectedK}</strong>: &nbsp;<strong>P(X = ${selectedK}) = ${cur.p.toFixed(4)}</strong> &nbsp;·&nbsp; ` +
        `<strong>P(X ≤ ${selectedK}) = ${cdf.toFixed(4)}</strong> &nbsp;·&nbsp; Mean E[X] = <strong>${mean.toFixed(2)}</strong>`;
    }

    [sN, sP].forEach(el => el.addEventListener('input', renderPmf));
    document.querySelectorAll('#widget-pmf [data-pmf-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.pmfMode;
        document.querySelectorAll('#widget-pmf [data-pmf-mode]').forEach(b => b.classList.toggle('active', b === btn));
        renderPmf();
      });
    });
    renderPmf();
  }

  /* Figure 4: Interactive Continuous PDF & Interval Area */
  const pdfSvg = document.getElementById('pdf-svg');
  const pdfReadout = document.getElementById('pdf-readout');
  if (pdfSvg && pdfReadout) {
    const sA = document.getElementById('pdf-a');
    const sB = document.getElementById('pdf-b');
    const vA = document.getElementById('pdf-a-val');
    const vB = document.getElementById('pdf-b-val');

    function renderPdf() {
      let a = Number(sA.value);
      let b = Number(sB.value);
      if (a > b) { const tmp = a; a = b; b = tmp; }
      vA.textContent = Number(sA.value).toFixed(1);
      vB.textContent = Number(sB.value).toFixed(1);

      const W = 600, H = 220;
      const pad = { l: 44, r: 18, t: 18, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const xMin = -3.8, xMax = 3.8, yMax = 0.46;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;

      let curvePts = [];
      for (let i = 0; i <= 160; i++) {
        const x = xMin + (i / 160) * (xMax - xMin);
        curvePts.push(`${toX(x).toFixed(1)},${toY(normalPdf(x)).toFixed(1)}`);
      }

      let shadePts = [`${toX(a).toFixed(1)},${toY(0).toFixed(1)}`];
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const x = a + (i / steps) * (b - a);
        shadePts.push(`${toX(x).toFixed(1)},${toY(normalPdf(x)).toFixed(1)}`);
      }
      shadePts.push(`${toX(b).toFixed(1)},${toY(0).toFixed(1)}`);

      let out = `<line x1="${pad.l}" y1="${toY(0)}" x2="${W - pad.r}" y2="${toY(0)}" stroke="#202126" stroke-width="1.2"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${toY(0)}" stroke="#202126" stroke-width="1.2"/>`;
      [-3, -2, -1, 0, 1, 2, 3].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px}" y1="${toY(0)}" x2="${px}" y2="${toY(0) + 5}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px}" y="${toY(0) + 18}" text-anchor="middle" font-size="11" fill="#65666f">${t}</text>`;
      });
      [0, 0.2, 0.4].forEach(v => {
        const py = toY(v);
        out += `<text x="${pad.l - 7}" y="${py + 4}" text-anchor="end" font-size="10" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      out += `<polygon points="${shadePts.join(' ')}" fill="#cc244634"/>`;
      out += `<polyline points="${curvePts.join(' ')}" fill="none" stroke="#202126" stroke-width="2"/>`;
      out += `<line x1="${toX(a)}" y1="${toY(0)}" x2="${toX(a)}" y2="${toY(normalPdf(a))}" stroke="#cc2446" stroke-width="1.8" stroke-dasharray="4 3"/>`;
      out += `<line x1="${toX(b)}" y1="${toY(0)}" x2="${toX(b)}" y2="${toY(normalPdf(b))}" stroke="#cc2446" stroke-width="1.8" stroke-dasharray="4 3"/>`;

      pdfSvg.innerHTML = out;
      const area = normalCdf(b) - normalCdf(a);
      pdfReadout.innerHTML =
        `Shaded interval: <strong>[${a.toFixed(1)}, ${b.toFixed(1)}]</strong> &nbsp;→&nbsp; ` +
        `<strong>P(${a.toFixed(1)} ≤ X ≤ ${b.toFixed(1)}) = ${area.toFixed(4)} (${(area * 100).toFixed(1)}%)</strong>`;
    }

    [sA, sB].forEach(el => el.addEventListener('input', renderPdf));
    renderPdf();
  }

  /* Figure 5: Linked PDF/PMF <-> CDF Explorer */
  const cdfLeft = document.getElementById('cdf-left-svg');
  const cdfRight = document.getElementById('cdf-right-svg');
  const cdfReadout = document.getElementById('cdf-readout');
  if (cdfLeft && cdfRight && cdfReadout) {
    const sX = document.getElementById('cdf-x');
    const vX = document.getElementById('cdf-x-val');
    let mode = 'cont';

    function renderCdf() {
      const xVal = Number(sX.value);
      vX.textContent = mode === 'cont' ? xVal.toFixed(1) : xVal.toFixed(1);
      const W = 290, H = 185, pad = { l: 34, r: 12, t: 22, b: 28 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;

      if (mode === 'cont') {
        const xMin = -3.5, xMax = 3.5, yMax = 0.46;
        const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
        const toYp = y => H - pad.b - (y / yMax) * ph;
        const toYc = y => H - pad.b - y * ph;

        // Left: PDF shaded up to xVal
        let curve = [], shade = [`${toX(xMin).toFixed(1)},${toYp(0).toFixed(1)}`];
        for (let i = 0; i <= 100; i++) {
          const x = xMin + (i / 100) * (xMax - xMin);
          curve.push(`${toX(x).toFixed(1)},${toYp(normalPdf(x)).toFixed(1)}`);
          if (x <= xVal) shade.push(`${toX(x).toFixed(1)},${toYp(normalPdf(x)).toFixed(1)}`);
        }
        shade.push(`${toX(xVal).toFixed(1)},${toYp(normalPdf(xVal)).toFixed(1)}`);
        shade.push(`${toX(xVal).toFixed(1)},${toYp(0).toFixed(1)}`);

        cdfLeft.innerHTML = `
          <text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(x)</text>
          <line x1="${pad.l}" y1="${toYp(0)}" x2="${W - pad.r}" y2="${toYp(0)}" stroke="#202126" stroke-width="1"/>
          <polygon points="${shade.join(' ')}" fill="#cc244634"/>
          <polyline points="${curve.join(' ')}" fill="none" stroke="#202126" stroke-width="1.7"/>
          <line x1="${toX(xVal)}" y1="${toYp(0)}" x2="${toX(xVal)}" y2="${toYp(normalPdf(xVal))}" stroke="#cc2446" stroke-width="1.6"/>
          <text x="${toX(xVal)}" y="${H - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">x=${xVal.toFixed(1)}</text>
        `;

        // Right: Smooth CDF
        let cdfPts = [];
        for (let i = 0; i <= 100; i++) {
          const x = xMin + (i / 100) * (xMax - xMin);
          cdfPts.push(`${toX(x).toFixed(1)},${toYc(normalCdf(x)).toFixed(1)}`);
        }
        const fx = normalCdf(xVal);
        cdfRight.innerHTML = `
          <text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">CDF: F(x) = P(X ≤ x)</text>
          <line x1="${pad.l}" y1="${toYc(0)}" x2="${W - pad.r}" y2="${toYc(0)}" stroke="#202126" stroke-width="1"/>
          <line x1="${pad.l}" y1="${toYc(1)}" x2="${W - pad.r}" y2="${toYc(1)}" stroke="#e2e2e6" stroke-dasharray="3 3"/>
          <text x="${pad.l - 5}" y="${toYc(1) + 4}" text-anchor="end" font-size="9" fill="#65666f">1.0</text>
          <text x="${pad.l - 5}" y="${toYc(0.5) + 4}" text-anchor="end" font-size="9" fill="#65666f">0.5</text>
          <text x="${pad.l - 5}" y="${toYc(0) + 4}" text-anchor="end" font-size="9" fill="#65666f">0.0</text>
          <polyline points="${cdfPts.join(' ')}" fill="none" stroke="#202126" stroke-width="1.7"/>
          <line x1="${pad.l}" y1="${toYc(fx)}" x2="${toX(xVal)}" y2="${toYc(fx)}" stroke="#cc2446" stroke-width="1.2" stroke-dasharray="3 3"/>
          <line x1="${toX(xVal)}" y1="${toYc(0)}" x2="${toX(xVal)}" y2="${toYc(fx)}" stroke="#cc2446" stroke-width="1.2" stroke-dasharray="3 3"/>
          <circle cx="${toX(xVal)}" cy="${toYc(fx)}" r="4" fill="#cc2446"/>
          <text x="${toX(xVal)}" y="${H - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">x=${xVal.toFixed(1)}</text>
        `;
        cdfReadout.innerHTML =
          `At x = <strong>${xVal.toFixed(1)}</strong>: shaded area under PDF = <strong>F(${xVal.toFixed(1)}) = ${fx.toFixed(4)} (${(fx * 100).toFixed(1)}%)</strong>`;
      } else {
        // Discrete fair die (1..6)
        const xMin = 0, xMax = 7;
        const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
        const toYc = y => H - pad.b - y * ph;
        const k = Math.min(6, Math.max(0, Math.floor(xVal)));
        const fx = k / 6;

        let bars = `<text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PMF: p(x) (Fair Die)</text>`;
        bars += `<line x1="${pad.l}" y1="${toYc(0)}" x2="${W - pad.r}" y2="${toYc(0)}" stroke="#202126" stroke-width="1"/>`;
        for (let i = 1; i <= 6; i++) {
          const cx = toX(i);
          const bh = 0.55 * ph;
          const on = i <= k;
          bars += `<rect x="${cx - 10}" y="${toYc(0) - bh}" width="20" height="${bh}" fill="${on ? '#cc2446' : '#20212620'}"/>`;
          bars += `<text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="10" fill="${on ? '#cc2446' : '#65666f'}">${i}</text>`;
        }
        cdfLeft.innerHTML = bars;

        let steps = `<text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Step CDF: F(x) = P(X ≤ x)</text>`;
        steps += `<line x1="${pad.l}" y1="${toYc(0)}" x2="${W - pad.r}" y2="${toYc(0)}" stroke="#202126" stroke-width="1"/>`;
        steps += `<text x="${pad.l - 5}" y="${toYc(1) + 4}" text-anchor="end" font-size="9" fill="#65666f">1.0</text>`;
        steps += `<text x="${pad.l - 5}" y="${toYc(0) + 4}" text-anchor="end" font-size="9" fill="#65666f">0.0</text>`;
        for (let i = 0; i <= 6; i++) {
          const y = toYc(i / 6);
          const x1 = toX(i);
          const x2 = toX(i + 1);
          steps += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#202126" stroke-width="1.8"/>`;
          if (i >= 1) steps += `<circle cx="${x1}" cy="${y}" r="2.8" fill="#202126"/>`;
        }
        steps += `<circle cx="${toX(xVal)}" cy="${toYc(fx)}" r="4.2" fill="#cc2446"/>`;
        cdfRight.innerHTML = steps;

        cdfReadout.innerHTML =
          `At x = <strong>${xVal.toFixed(1)}</strong>: sum of bars ≤ ${xVal.toFixed(1)} is <strong>F(${xVal.toFixed(1)}) = ${k}/6 = ${fx.toFixed(4)} (${(fx * 100).toFixed(1)}%)</strong>`;
      }
    }

    sX.addEventListener('input', renderCdf);
    document.querySelectorAll('#widget-cdf [data-cdf-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.cdfMode;
        document.querySelectorAll('#widget-cdf [data-cdf-mode]').forEach(b => b.classList.toggle('active', b === btn));
        if (mode === 'cont') {
          sX.min = '-3.0'; sX.max = '3.0'; sX.step = '0.1'; sX.value = '0.5';
        } else {
          sX.min = '0.0'; sX.max = '6.5'; sX.step = '0.5'; sX.value = '3.0';
        }
        renderCdf();
      });
    });
    renderCdf();
  }

  /* Figure 6: Mean & Standard Deviation Explorer */
  const msSvg = document.getElementById('ms-svg');
  const msReadout = document.getElementById('ms-readout');
  if (msSvg && msReadout) {
    const sMu = document.getElementById('ms-mu');
    const sSd = document.getElementById('ms-sd');
    const vMu = document.getElementById('ms-mu-val');
    const vSd = document.getElementById('ms-sd-val');

    function renderMs() {
      const mu = Number(sMu.value);
      const sd = Number(sSd.value);
      vMu.textContent = mu.toFixed(2);
      vSd.textContent = sd.toFixed(2);

      const W = 600, H = 220, pad = { l: 44, r: 18, t: 18, b: 34 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xMin = -6, xMax = 6, yMax = 0.85;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;

      let refPts = [], curPts = [], bandPts = [`${toX(mu - sd).toFixed(1)},${toY(0).toFixed(1)}`];
      for (let i = 0; i <= 180; i++) {
        const x = xMin + (i / 180) * (xMax - xMin);
        refPts.push(`${toX(x).toFixed(1)},${toY(normalPdf(x, 0, 1)).toFixed(1)}`);
        curPts.push(`${toX(x).toFixed(1)},${toY(normalPdf(x, mu, sd)).toFixed(1)}`);
      }
      for (let i = 0; i <= 60; i++) {
        const x = (mu - sd) + (i / 60) * (2 * sd);
        bandPts.push(`${toX(x).toFixed(1)},${toY(normalPdf(x, mu, sd)).toFixed(1)}`);
      }
      bandPts.push(`${toX(mu + sd).toFixed(1)},${toY(0).toFixed(1)}`);

      let out = `<line x1="${pad.l}" y1="${toY(0)}" x2="${W - pad.r}" y2="${toY(0)}" stroke="#202126" stroke-width="1.2"/>`;
      [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px}" y1="${toY(0)}" x2="${px}" y2="${toY(0) + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px}" y="${toY(0) + 17}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });
      out += `<polyline points="${refPts.join(' ')}" fill="none" stroke="#b5b5bd" stroke-width="1.3" stroke-dasharray="4 4"/>`;
      out += `<polygon points="${bandPts.join(' ')}" fill="#cc244626"/>`;
      out += `<polyline points="${curPts.join(' ')}" fill="none" stroke="#202126" stroke-width="2"/>`;
      out += `<line x1="${toX(mu)}" y1="${toY(0)}" x2="${toX(mu)}" y2="${toY(normalPdf(mu, mu, sd))}" stroke="#cc2446" stroke-width="1.8"/>`;

      msSvg.innerHTML = out;
      const peak = normalPdf(mu, mu, sd);
      msReadout.innerHTML =
        `Mean <strong>μ = ${mu.toFixed(2)}</strong> · Variance <strong>σ² = ${(sd * sd).toFixed(2)}</strong> · SD <strong>σ = ${sd.toFixed(2)}</strong> · ` +
        `Peak density <strong>f(μ) = ${peak.toFixed(2)}</strong> (shaded: μ ± 1σ = 68.3%; dashed gray: Standard Normal).`;
    }

    [sMu, sSd].forEach(el => el.addEventListener('input', renderMs));
    renderMs();
  }
})();
