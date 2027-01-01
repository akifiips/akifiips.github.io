(() => {
  'use strict';

  /* Shared math helpers */
  function logGamma(z) {
    const p = [
      676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012,
      9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    let zz = z - 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < p.length; i++) x += p[i] / (zz + i + 1);
    const t = zz + p.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function gammaFn(z) {
    return Math.exp(logGamma(z));
  }

  // Direct complementary error function erfc(a) for a >= 0 (no 1 - erf cancellation underflow)
  function erfcPositive(a) {
    if (a <= 0) return 1;
    if (a > 6.5) {
      // Asymptotic expansion accurate to < 1e-6 for a > 6.5
      const inv2 = 1 / (2 * a * a);
      return (Math.exp(-a * a) / (a * Math.sqrt(Math.PI))) * (1 - inv2 + 3 * inv2 * inv2);
    }
    const t = 1 / (1 + 0.3275911 * a);
    const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    return poly * Math.exp(-a * a);
  }

  function normalPdf(x, mu = 0, sd = 1) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  // Exact two-sided Normal tail P(|X - mu| > c) = erfc(c / (sd * sqrt(2)))
  function normalTwoSidedTail(c, sd = 1) {
    return erfcPositive(Math.abs(c) / (sd * Math.SQRT2));
  }

  function logNormalPdf(x, mu, sd) {
    if (x <= 0) return 0;
    const z = (Math.log(x) - mu) / sd;
    return Math.exp(-0.5 * z * z) / (x * sd * Math.sqrt(2 * Math.PI));
  }

  function weibullPdf(t, k, lam) {
    if (t < 0) return 0;
    if (t === 0) return k < 1 ? Infinity : k === 1 ? 1 / lam : 0;
    const u = t / lam;
    return (k / lam) * Math.pow(u, k - 1) * Math.exp(-Math.pow(u, k));
  }

  function weibullHazard(t, k, lam) {
    if (t < 0) return 0;
    if (t === 0) return k < 1 ? Infinity : k === 1 ? 1 / lam : 0;
    return (k / lam) * Math.pow(t / lam, k - 1);
  }

  function cauchyPdf(x, x0 = 0, gamma = 1) {
    const u = (x - x0) / gamma;
    return 1 / (Math.PI * gamma * (1 + u * u));
  }

  function laplacePdf(x, mu = 0, b = 1) {
    return Math.exp(-Math.abs(x - mu) / b) / (2 * b);
  }

  function niceTicks(minVal, maxVal, count = 5) {
    const span = maxVal - minVal;
    const rawStep = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step;
    if (norm <= 1) step = mag;
    else if (norm <= 2) step = 2 * mag;
    else if (norm <= 5) step = 5 * mag;
    else step = 10 * mag;
    const first = Math.ceil(minVal / step) * step;
    const ticks = [];
    for (let v = first; v <= maxVal + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(6)));
    }
    return ticks;
  }

  function fmtSigned(v) {
    return v < 0 ? `−${Math.abs(v)}` : String(v);
  }

  function fmtPct(p) {
    if (p <= 0) return '0.00%';
    if (p < 1e-4) return `${(p * 100).toExponential(1)}%`;
    return `${(p * 100).toFixed(2)}%`;
  }

  function fmtRatio(num, den) {
    if (den <= 0) return '> 10⁶×';
    const r = num / den;
    if (!Number.isFinite(r) || r >= 1e6) return '> 10⁶×';
    if (r >= 1000) return `${Math.round(r).toLocaleString()}×`;
    if (r >= 10) return `${r.toFixed(1)}×`;
    return `${r.toFixed(2)}×`;
  }

  function buildPaths(fn, xMin, xMax, toX, toY, baselineY, yMaxRef, steps = 200) {
    let line = '';
    const ceiling = yMaxRef * 2.5;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const evalX = (i === 0 && x === 0) ? xMax * 1e-4 : x;
      let y = fn(evalX);
      if (!Number.isFinite(y) || y > ceiling) y = ceiling;
      if (y < 0) y = 0;
      const px = toX(x).toFixed(2);
      const py = toY(y).toFixed(2);
      line += (i === 0 ? `M${px},${py}` : ` L${px},${py}`);
    }
    const area = `M${toX(xMin).toFixed(2)},${baselineY.toFixed(2)} ${line.replace(/^M/, 'L')} L${toX(xMax).toFixed(2)},${baselineY.toFixed(2)} Z`;
    return { line, area };
  }

  /* Figure 1: Log-Normal (X) vs. Normal Log-Scale (ln X) */
  const f1X = document.getElementById('oc-ln-x-svg');
  const f1Y = document.getElementById('oc-ln-y-svg');
  const f1Out = document.getElementById('oc-ln-readout');
  if (f1X && f1Y && f1Out) {
    const sMu = document.getElementById('ln-mu');
    const sSd = document.getElementById('ln-sd');
    const vMu = document.getElementById('ln-mu-val');
    const vSd = document.getElementById('ln-sd-val');

    function renderFig1() {
      const mu = Number(sMu.value);
      const sd = Number(sSd.value);
      vMu.textContent = mu.toFixed(1);
      vSd.textContent = sd.toFixed(1);

      const mode = Math.exp(mu - sd * sd);
      const median = Math.exp(mu);
      const mean = Math.exp(mu + 0.5 * sd * sd);
      const sdX = Math.sqrt((Math.exp(sd * sd) - 1) * Math.exp(2 * mu + sd * sd));

      const W = 310;
      const H = 205;
      const pad = { l: 42, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;

      /* Left panel: Skewed Log-Normal X */
      const xMax = Math.max(8, Math.min(80, Math.exp(mu + 2.2 * sd)));
      const toX1 = x => pad.l + (x / xMax) * pw;
      const yMax1 = logNormalPdf(mode, mu, sd) * 1.18;
      const toY1 = y => H - pad.b - (y / yMax1) * ph;
      const base1 = toY1(0);
      const lnPaths = buildPaths(x => logNormalPdf(x, mu, sd), 0, xMax, toX1, toY1, base1, yMax1, 200);

      let out1 = `<defs><clipPath id="oc-f1-clip"><path d="${lnPaths.area}"/></clipPath></defs>`;
      out1 += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Original Scale: X ~ LogNormal</text>`;
      out1 += `<line x1="${pad.l}" y1="${base1}" x2="${W - pad.r}" y2="${base1}" stroke="#202126" stroke-width="1.1"/>`;
      out1 += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${base1}" stroke="#202126" stroke-width="1.1"/>`;
      const yDig1 = yMax1 < 0.15 ? 3 : 2;
      [0, yMax1 * 0.5, yMax1].forEach(v => {
        const py = toY1(v);
        out1 += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out1 += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(yDig1)}</text>`;
      });
      niceTicks(0, xMax, 4).forEach(t => {
        const px = toX1(t);
        out1 += `<line x1="${px.toFixed(1)}" y1="${base1}" x2="${px.toFixed(1)}" y2="${base1 + 4}" stroke="#202126" stroke-width="1"/>`;
        out1 += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      out1 += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${base1 - pad.t}" fill="#cc244626" clip-path="url(#oc-f1-clip)"/>`;
      if (mode <= xMax) {
        out1 += `<line x1="${toX1(mode).toFixed(1)}" y1="${base1}" x2="${toX1(mode).toFixed(1)}" y2="${toY1(logNormalPdf(mode, mu, sd)).toFixed(1)}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="2 2"/>`;
      }
      if (median <= xMax) {
        out1 += `<line x1="${toX1(median).toFixed(1)}" y1="${base1}" x2="${toX1(median).toFixed(1)}" y2="${toY1(logNormalPdf(median, mu, sd)).toFixed(1)}" stroke="#cc2446" stroke-width="1.7"/>`;
      }
      if (mean <= xMax) {
        out1 += `<line x1="${toX1(mean).toFixed(1)}" y1="${base1}" x2="${toX1(mean).toFixed(1)}" y2="${toY1(logNormalPdf(mean, mu, sd)).toFixed(1)}" stroke="#202126" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      }
      out1 += `<path d="${lnPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.1"/>`;
      f1X.innerHTML = out1;

      /* Right panel: Symmetric Normal Y = ln(X) */
      const yMinX = mu - 3.6 * sd;
      const yMaxX = mu + 3.6 * sd;
      const toX2 = y => pad.l + ((y - yMinX) / (yMaxX - yMinX)) * pw;
      const yMax2 = normalPdf(mu, mu, sd) * 1.18;
      const toY2 = v => H - pad.b - (v / yMax2) * ph;
      const base2 = toY2(0);
      const nPaths = buildPaths(y => normalPdf(y, mu, sd), yMinX, yMaxX, toX2, toY2, base2, yMax2, 180);

      let out2 = `<defs><clipPath id="oc-f1-norm"><path d="${nPaths.area}"/></clipPath></defs>`;
      out2 += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Log Scale: ln(X) ~ N(μ, σ²)</text>`;
      out2 += `<line x1="${pad.l}" y1="${base2}" x2="${W - pad.r}" y2="${base2}" stroke="#202126" stroke-width="1.1"/>`;
      out2 += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${base2}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax2 * 0.5, yMax2].forEach(v => {
        const py = toY2(v);
        out2 += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out2 += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });
      niceTicks(yMinX, yMaxX, 4).forEach(t => {
        const px = toX2(t);
        out2 += `<line x1="${px.toFixed(1)}" y1="${base2}" x2="${px.toFixed(1)}" y2="${base2 + 4}" stroke="#202126" stroke-width="1"/>`;
        out2 += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });
      out2 += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${base2 - pad.t}" fill="#2021261a" clip-path="url(#oc-f1-norm)"/>`;
      out2 += `<line x1="${toX2(mu).toFixed(1)}" y1="${base2}" x2="${toX2(mu).toFixed(1)}" y2="${toY2(normalPdf(mu, mu, sd)).toFixed(1)}" stroke="#202126" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      out2 += `<path d="${nPaths.line}" fill="none" stroke="#202126" stroke-width="2"/>`;
      f1Y.innerHTML = out2;

      f1Out.innerHTML =
        `<strong>ln(X) ~ N(${mu.toFixed(1)}, ${sd.toFixed(1)}²)</strong> · ` +
        `Mode (dotted) = <strong>${mode.toFixed(2)}</strong> &lt; ` +
        `Median e<sup>μ</sup> (crimson) = <strong>${median.toFixed(2)}</strong> &lt; ` +
        `Mean (dashed) = <strong>${mean.toFixed(2)}</strong> · SD(X) = <strong>${sdX.toFixed(2)}</strong>`;
    }

    [sMu, sSd].forEach(el => el.addEventListener('input', renderFig1));
    renderFig1();
  }

  /* Figure 2: Weibull PDF and Hazard Function Explorer */
  const f2Pdf = document.getElementById('oc-wb-pdf-svg');
  const f2Haz = document.getElementById('oc-wb-haz-svg');
  const f2Out = document.getElementById('oc-wb-readout');
  if (f2Pdf && f2Haz && f2Out) {
    const sK = document.getElementById('wb-k');
    const sL = document.getElementById('wb-l');
    const vK = document.getElementById('wb-k-val');
    const vL = document.getElementById('wb-l-val');
    const btns = document.querySelectorAll('#widget-oc-wb [data-wb-k]');

    function renderFig2() {
      const k = Number(sK.value);
      const lam = Number(sL.value);
      vK.textContent = k.toFixed(1);
      vL.textContent = lam.toFixed(0);

      btns.forEach(btn => {
        const match = Math.abs(Number(btn.dataset.wbK) - k) < 0.05;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const med = lam * Math.pow(Math.LN2, 1 / k);
      const mean = lam * gammaFn(1 + 1 / k);
      const s5 = Math.exp(-Math.pow(5 / lam, k));

      // Scale x-axis proportionally with lambda so both PDF and rising hazard stay unclipped and well-proportioned
      const xMax = Math.max(8, Math.round(lam * 2));
      const W = 310;
      const H = 205;
      const pad = { l: 42, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = t => pad.l + (t / xMax) * pw;
      const xTicks = niceTicks(0, xMax, 4);

      /* Left: Weibull PDF */
      let peakPdf;
      if (k > 1) {
        const mode = lam * Math.pow((k - 1) / k, 1 / k);
        peakPdf = weibullPdf(mode, k, lam);
      } else if (k === 1) {
        peakPdf = 1 / lam;
      } else {
        peakPdf = weibullPdf(Math.max(0.25, 0.08 * lam), k, lam) * 1.25;
      }
      const yMaxP = Math.max(0.1, peakPdf * 1.18);
      const toYp = y => H - pad.b - (y / yMaxP) * ph;
      const baseP = toYp(0);
      const pPaths = buildPaths(t => weibullPdf(t, k, lam), 0, xMax, toX, toYp, baseP, yMaxP, 200);

      let outP = `<defs>`;
      outP += `<clipPath id="oc-f2-frame-p"><rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/></clipPath>`;
      outP += `<clipPath id="oc-f2-pdf"><path d="${pPaths.area}"/></clipPath>`;
      outP += `</defs>`;
      outP += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(t)</text>`;
      outP += `<line x1="${pad.l}" y1="${baseP}" x2="${W - pad.r}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      outP += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMaxP * 0.5, yMaxP].forEach(v => {
        const py = toYp(v);
        outP += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outP += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });
      xTicks.forEach(t => {
        const px = toX(t);
        outP += `<line x1="${px.toFixed(1)}" y1="${baseP}" x2="${px.toFixed(1)}" y2="${baseP + 4}" stroke="#202126" stroke-width="1"/>`;
        outP += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });
      outP += `<g clip-path="url(#oc-f2-frame-p)">`;
      outP += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#2021261a" clip-path="url(#oc-f2-pdf)"/>`;
      outP += `<path d="${pPaths.line}" fill="none" stroke="#202126" stroke-width="2"/>`;
      outP += `</g>`;
      f2Pdf.innerHTML = outP;

      /* Right: Hazard Function h(t) — auto-scaled and clipped cleanly with zero false flat plateaus */
      let yMaxH;
      if (k > 1) yMaxH = weibullHazard(xMax, k, lam) * 1.12;
      else if (k === 1) yMaxH = (1 / lam) * 2.2;
      else yMaxH = weibullHazard(Math.max(0.25, 0.06 * xMax), k, lam) * 1.18;
      yMaxH = Math.max(0.15, yMaxH);
      const toYh = y => H - pad.b - (y / yMaxH) * ph;
      const baseH = toYh(0);
      const hPaths = buildPaths(t => weibullHazard(t, k, lam), 0, xMax, toX, toYh, baseH, yMaxH, 180);

      let outH = `<defs><clipPath id="oc-f2-frame-h"><rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;
      outH += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#cc2446">Hazard Rate: h(t)</text>`;
      outH += `<line x1="${pad.l}" y1="${baseH}" x2="${W - pad.r}" y2="${baseH}" stroke="#202126" stroke-width="1.1"/>`;
      outH += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseH}" stroke="#202126" stroke-width="1.1"/>`;
      const hDigits = yMaxH >= 10 ? 1 : 2;
      [0, yMaxH * 0.5, yMaxH].forEach(v => {
        const py = toYh(v);
        outH += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outH += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(hDigits)}</text>`;
      });
      xTicks.forEach(t => {
        const px = toX(t);
        outH += `<line x1="${px.toFixed(1)}" y1="${baseH}" x2="${px.toFixed(1)}" y2="${baseH + 4}" stroke="#202126" stroke-width="1"/>`;
        outH += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });
      outH += `<path d="${hPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2" clip-path="url(#oc-f2-frame-h)"/>`;
      f2Haz.innerHTML = outH;

      const regime = k < 1 ? 'Decreasing hazard (early risk)' : k === 1 ? 'Constant hazard (Exponential)' : 'Increasing hazard (wear-out)';
      f2Out.innerHTML =
        `<strong>Weibull(k = ${k.toFixed(1)}, λ = ${lam.toFixed(0)})</strong> · <strong>${regime}</strong> · ` +
        `Median = <strong>${med.toFixed(2)}</strong> · Mean = <strong>${mean.toFixed(2)}</strong> · ` +
        `Survival S(5) = <strong>${(s5 * 100).toFixed(1)}%</strong>`;
    }

    [sK, sL].forEach(el => el.addEventListener('input', renderFig2));
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        sK.value = btn.dataset.wbK;
        renderFig2();
      });
    });
    renderFig2();
  }

  /* Figure 3: Standard Cauchy vs. Standard Normal Tail Explorer */
  const f3Svg = document.getElementById('oc-cau-svg');
  const f3Out = document.getElementById('oc-cau-readout');
  if (f3Svg && f3Out) {
    const sC = document.getElementById('cau-c');
    const vC = document.getElementById('cau-c-val');
    const btns = document.querySelectorAll('#widget-oc-cau [data-cau-c]');

    function renderFig3() {
      const c = Number(sC.value);
      vC.textContent = c.toFixed(1);
      btns.forEach(btn => {
        const match = Math.abs(Number(btn.dataset.cauC) - c) < 0.05;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const pCauchy = 1 - (2 / Math.PI) * Math.atan(c);
      const pNorm = normalTwoSidedTail(c, 1);

      // Extended to [-12, 12] so the c = 10 preset clearly displays both shaded Cauchy tails
      const xMin = -12;
      const xMax = 12;
      const yMax = 0.45;
      const W = 600;
      const H = 228;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const cPaths = buildPaths(x => cauchyPdf(x, 0, 1), xMin, xMax, toX, toY, baseY, yMax, 240);
      const nPaths = buildPaths(x => normalPdf(x, 0, 1), xMin, xMax, toX, toY, baseY, yMax, 240);

      let out = `<defs><clipPath id="oc-f3-clip"><path d="${cPaths.area}"/></clipPath></defs>`;
      out += `<line x1="${pad.l + 2}" y1="11" x2="${pad.l + 18}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 23}" y="15" font-size="10" font-weight="700" fill="#cc2446">Standard Cauchy (0, 1)</text>`;
      out += `<line x1="${pad.l + 184}" y1="11" x2="${pad.l + 200}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 205}" y="15" font-size="10" fill="#202126">Standard Normal N(0, 1)</text>`;
      out += `<rect x="${pad.l + 368}" y="6" width="10" height="10" fill="#cc244640"/>`;
      out += `<text x="${pad.l + 382}" y="15" font-size="10" fill="#cc2446">Cauchy tail |X| &gt; ${c.toFixed(1)}</text>`;

      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, 0.2, 0.4].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });
      [-12, -8, -4, 0, 4, 8, 12].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      // Shaded Cauchy tails |X| > c
      const xNeg = toX(Math.max(xMin, -c));
      const xPos = toX(Math.min(xMax, c));
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xNeg - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244642" clip-path="url(#oc-f3-clip)"/>`;
      out += `<rect x="${xPos.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - xPos).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244642" clip-path="url(#oc-f3-clip)"/>`;

      out += `<path d="${nPaths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${cPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      [-c, c].forEach(val => {
        out += `<line x1="${toX(val).toFixed(1)}" y1="${pad.t + 6}" x2="${toX(val).toFixed(1)}" y2="${baseY}" stroke="#cc2446" stroke-width="1.3" stroke-dasharray="3 3"/>`;
      });

      f3Svg.innerHTML = out;
      f3Out.innerHTML =
        `Tail beyond ±${c.toFixed(1)}: <strong>Cauchy P(|X| &gt; ${c.toFixed(1)}) = ${fmtPct(pCauchy)}</strong> · ` +
        `Normal P(|Z| &gt; ${c.toFixed(1)}) = <strong>${fmtPct(pNorm)}</strong> · ` +
        `Cauchy / Normal tail ratio: <strong>${fmtRatio(pCauchy, pNorm)}</strong>`;
    }

    sC.addEventListener('input', renderFig3);
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        sC.value = btn.dataset.cauC;
        renderFig3();
      });
    });
    renderFig3();
  }

  /* Figure 4: Laplace vs. Variance-Matched Normal Explorer */
  const f4Svg = document.getElementById('oc-lap-svg');
  const f4Out = document.getElementById('oc-lap-readout');
  if (f4Svg && f4Out) {
    const sB = document.getElementById('lap-b');
    const sC = document.getElementById('lap-c');
    const vB = document.getElementById('lap-b-val');
    const vC = document.getElementById('lap-c-val');

    function renderFig4() {
      const b = Number(sB.value);
      const c = Number(sC.value);
      vB.textContent = b.toFixed(1);
      vC.textContent = c.toFixed(1);

      const sd = b * Math.SQRT2;
      const pLap = Math.exp(-c / b);
      const pNorm = normalTwoSidedTail(c, sd);

      const xMin = -12;
      const xMax = 12;
      const yMax = Math.max(0.25, laplacePdf(0, 0, b) * 1.16);
      const W = 600;
      const H = 228;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const lPaths = buildPaths(x => laplacePdf(x, 0, b), xMin, xMax, toX, toY, baseY, yMax, 240);
      const nPaths = buildPaths(x => normalPdf(x, 0, sd), xMin, xMax, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="oc-f4-clip"><path d="${lPaths.area}"/></clipPath></defs>`;
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 22}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 27}" y="15" font-size="10" font-weight="700" fill="#cc2446">Laplace(0, b=${b.toFixed(1)})</text>`;
      out += `<line x1="${pad.l + 186}" y1="11" x2="${pad.l + 204}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 209}" y="15" font-size="10" fill="#202126">Matched Normal (σ=${sd.toFixed(2)})</text>`;
      out += `<rect x="${pad.l + 388}" y="6" width="10" height="10" fill="#cc244640"/>`;
      out += `<text x="${pad.l + 402}" y="15" font-size="10" fill="#cc2446">Laplace |X| &gt; ${c.toFixed(1)}</text>`;

      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });
      [-12, -8, -4, 0, 4, 8, 12].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      const xNeg = toX(Math.max(xMin, -c));
      const xPos = toX(Math.min(xMax, c));
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xNeg - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244642" clip-path="url(#oc-f4-clip)"/>`;
      out += `<rect x="${xPos.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - xPos).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244642" clip-path="url(#oc-f4-clip)"/>`;

      out += `<path d="${nPaths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${lPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      [-c, c].forEach(val => {
        if (val >= xMin && val <= xMax) {
          out += `<line x1="${toX(val).toFixed(1)}" y1="${pad.t + 6}" x2="${toX(val).toFixed(1)}" y2="${baseY}" stroke="#cc2446" stroke-width="1.3" stroke-dasharray="3 3"/>`;
        }
      });

      f4Svg.innerHTML = out;
      f4Out.innerHTML =
        `Shared SD = <strong>${sd.toFixed(2)}</strong> · Peak at 0: Laplace <strong>${laplacePdf(0, 0, b).toFixed(3)}</strong> vs. Normal <strong>${normalPdf(0, 0, sd).toFixed(3)}</strong> · ` +
        `P(|X| &gt; ${c.toFixed(1)}): <strong>Laplace ${fmtPct(pLap)}</strong> vs. Normal <strong>${fmtPct(pNorm)}</strong> (ratio <strong>${fmtRatio(pLap, pNorm)}</strong>)`;
    }

    [sB, sC].forEach(el => el.addEventListener('input', renderFig4));
    renderFig4();
  }

  /* Figure 5: Pareto Power-Law vs. Mean-Matched Shifted Exponential Survival Tail */
  const f5Svg = document.getElementById('oc-par-svg');
  const f5Out = document.getElementById('oc-par-readout');
  if (f5Svg && f5Out) {
    const sA = document.getElementById('par-a');
    const sXm = document.getElementById('par-xm');
    const sX = document.getElementById('par-x');
    const vA = document.getElementById('par-a-val');
    const vXm = document.getElementById('par-xm-val');
    const vX = document.getElementById('par-x-val');

    function renderFig5() {
      const a = Number(sA.value);
      const xm = Number(sXm.value);
      const mean = (a * xm) / (a - 1);
      const median = xm * Math.pow(2, 1 / a);
      const lamExp = 1 / (mean - xm);

      // Ensure xMax always extends well past the Pareto/Exponential tail crossover
      const xMax = Math.max(65, Math.ceil((mean * 3.2) / 10) * 10);
      sX.max = String(xMax - 5);
      let xCut = Math.min(xMax - 5, Math.max(xm + 1, Number(sX.value)));
      sX.value = String(xCut);

      vA.textContent = a.toFixed(1);
      vXm.textContent = String(xm);
      vX.textContent = String(xCut);

      const sParCut = Math.pow(xm / xCut, a);
      const sExpCut = Math.exp(-lamExp * (xCut - xm));

      const xMin = xm;
      const W = 600;
      const H = 232;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = v => H - pad.b - v * ph;
      const baseY = toY(0);

      const parPaths = buildPaths(t => Math.pow(xm / t, a), xMin, xMax, toX, toY, baseY, 1, 200);
      const expPaths = buildPaths(t => Math.exp(-lamExp * (t - xm)), xMin, xMax, toX, toY, baseY, 1, 200);

      let out = `<defs><clipPath id="oc-f5-clip"><path d="${parPaths.area}"/></clipPath></defs>`;
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 22}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 27}" y="15" font-size="10" font-weight="700" fill="#cc2446">Pareto(x<tspan dy="2.5" font-size="7.5">m</tspan><tspan dy="-2.5">=${xm}, α=${a.toFixed(1)})</tspan></text>`;
      out += `<line x1="${pad.l + 216}" y1="11" x2="${pad.l + 234}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 239}" y="15" font-size="10" fill="#202126">Matched Shifted Exponential (same mean)</text>`;

      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, 0.25, 0.5, 0.75, 1].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      // Always label x_m at left axis plus spaced interior ticks
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${pad.l}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
      out += `<text x="${pad.l}" y="${H - 12}" text-anchor="middle" font-size="10" font-weight="700" fill="#202126">${xm}</text>`;
      niceTicks(xMin, xMax, 6).forEach(t => {
        const px = toX(t);
        if (px - pad.l < 26) return;
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      // Shade Pareto tail beyond xCut
      const pxCut = toX(Math.min(xMax, xCut));
      out += `<rect x="${pxCut.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - pxCut).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244630" clip-path="url(#oc-f5-clip)"/>`;
      out += `<path d="${expPaths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${parPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;

      out += `<line x1="${pxCut.toFixed(1)}" y1="${pad.t}" x2="${pxCut.toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      out += `<circle cx="${pxCut.toFixed(1)}" cy="${toY(sExpCut).toFixed(1)}" r="3.2" fill="#202126"/>`;
      out += `<circle cx="${pxCut.toFixed(1)}" cy="${toY(sParCut).toFixed(1)}" r="3.8" fill="#cc2446"/>`;

      f5Svg.innerHTML = out;
      f5Out.innerHTML =
        `<strong>Pareto(x<sub>m</sub>=${xm}, α=${a.toFixed(1)})</strong> · Mean = <strong>${mean.toFixed(2)}</strong> · Median = <strong>${median.toFixed(2)}</strong> · ` +
        `P(X &gt; ${xCut}): <strong>Pareto ${fmtPct(sParCut)}</strong> vs. Matched Exp <strong>${fmtPct(sExpCut)}</strong> (ratio <strong>${fmtRatio(sParCut, sExpCut)}</strong>)`;
    }

    [sA, sXm, sX].forEach(el => el.addEventListener('input', renderFig5));
    renderFig5();
  }
})();
