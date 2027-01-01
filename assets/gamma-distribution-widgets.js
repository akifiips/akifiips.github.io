(() => {
  'use strict';

  /* Math helpers */
  function logGamma(z) {
    const p = [
      676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012,
      9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    }
    let zz = z - 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < p.length; i++) {
      x += p[i] / (zz + i + 1);
    }
    const t = zz + p.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function gammaPdf(x, a, b) {
    if (x < 0) return 0;
    if (x === 0) {
      if (a < 1) return Infinity;
      if (a === 1) return b;
      return 0;
    }
    return Math.exp(a * Math.log(b) - logGamma(a) + (a - 1) * Math.log(x) - b * x);
  }

  // Regularized lower incomplete gamma P(a, x) via series / Lentz continued fraction
  function gammaP(a, x) {
    if (x <= 0) return 0;
    const gln = logGamma(a);
    if (x < a + 1) {
      let ap = a;
      let sum = 1 / a;
      let del = sum;
      for (let n = 1; n <= 400; n++) {
        ap += 1;
        del *= x / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-13) break;
      }
      return Math.min(1, Math.max(0, sum * Math.exp(-x + a * Math.log(x) - gln)));
    }
    let b = x + 1 - a;
    let c = 1e30;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i <= 400; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-13) break;
    }
    const q = Math.exp(-x + a * Math.log(x) - gln) * h;
    return Math.min(1, Math.max(0, 1 - q));
  }

  function gammaCdf(x, a, b) {
    return x <= 0 ? 0 : gammaP(a, b * x);
  }

  function gammaQuantile(p, a, b) {
    let lo = 0;
    let hi = a / b + 14 * (Math.sqrt(a) / b) + 10;
    while (gammaCdf(hi, a, b) < p) hi *= 2;
    for (let i = 0; i < 70; i++) {
      const mid = 0.5 * (lo + hi);
      if (gammaCdf(mid, a, b) < p) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function normalPdf(x, mu, sd) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * a);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sign * y;
  }

  function normalCdf(x, mu, sd) {
    return 0.5 * (1 + erf((x - mu) / (sd * Math.SQRT2)));
  }

  function niceTicks(minVal, maxVal, count = 6) {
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

  function buildCurvePaths(fn, xMin, xMax, toX, toY, baselineY, yMaxClamp, steps = 190) {
    let line = '';
    for (let i = 0; i <= steps; i++) {
      let x = xMin + (i / steps) * (xMax - xMin);
      if (i === 0 && x === 0) x = xMax * 1e-4;
      let y = fn(x);
      if (!Number.isFinite(y) || y > yMaxClamp) y = yMaxClamp;
      if (y < 0) y = 0;
      const px = toX(i === 0 ? xMin : x).toFixed(2);
      const py = toY(y).toFixed(2);
      line += (i === 0 ? `M${px},${py}` : ` L${px},${py}`);
    }
    const area = `M${toX(xMin).toFixed(2)},${baselineY.toFixed(2)} ${line.replace(/^M/, 'L')} L${toX(xMax).toFixed(2)},${baselineY.toFixed(2)} Z`;
    return { line, area };
  }

  /* Figure 1: Interactive Gamma PDF and CDF Explorer */
  const f1PdfSvg = document.getElementById('gam-pdf-svg');
  const f1CdfSvg = document.getElementById('gam-cdf-svg');
  const f1Readout = document.getElementById('gam-pdf-readout');
  if (f1PdfSvg && f1CdfSvg && f1Readout) {
    const sA = document.getElementById('gam-a');
    const sB = document.getElementById('gam-b');
    const sX = document.getElementById('gam-x');
    const vA = document.getElementById('gam-a-val');
    const vB = document.getElementById('gam-b-val');
    const vX = document.getElementById('gam-x-val');
    const presetBtns = document.querySelectorAll('#widget-gam-pdf [data-gam-a]');

    function renderFig1() {
      const a = Number(sA.value);
      const b = Number(sB.value);
      const xCut = Number(sX.value);
      vA.textContent = a.toFixed(1);
      vB.textContent = b.toFixed(1);
      vX.textContent = xCut.toFixed(1);

      presetBtns.forEach(btn => {
        const match = Math.abs(Number(btn.dataset.gamA) - a) < 0.05;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const mean = a / b;
      const sd = Math.sqrt(a) / b;
      const mode = a >= 1 ? (a - 1) / b : null;
      const cdfX = gammaCdf(xCut, a, b);

      const xMin = 0;
      const xMax = 24;
      const W = 310;
      const H = 205;
      const pad = { l: 42, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;

      /* Left panel: PDF */
      let peakVal;
      if (a > 1) peakVal = gammaPdf(mode, a, b);
      else if (a === 1) peakVal = b;
      else peakVal = gammaPdf(gammaQuantile(0.15, a, b), a, b) * 1.15;
      const yMaxPdf = Math.max(0.08, peakVal * 1.18);
      const toYp = y => H - pad.b - (y / yMaxPdf) * ph;
      const baseP = toYp(0);
      const pdfPaths = buildCurvePaths(x => gammaPdf(x, a, b), xMin, xMax, toX, toYp, baseP, yMaxPdf, 200);

      let outP = `<defs><clipPath id="gam-f1-clip"><path d="${pdfPaths.area}"/></clipPath></defs>`;
      outP += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(x)</text>`;
      outP += `<line x1="${pad.l}" y1="${baseP}" x2="${W - pad.r}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      outP += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMaxPdf * 0.5, yMaxPdf].forEach(v => {
        const py = toYp(v);
        outP += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outP += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 6, 12, 18, 24].forEach(t => {
        const px = toX(t);
        outP += `<line x1="${px.toFixed(1)}" y1="${baseP}" x2="${px.toFixed(1)}" y2="${baseP + 4}" stroke="#202126" stroke-width="1"/>`;
        outP += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      const xc = Math.min(xMax, xCut);
      outP += `<rect x="${toX(0).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xc) - toX(0)).toFixed(2)}" height="${(baseP - pad.t).toFixed(2)}" fill="#cc244638" clip-path="url(#gam-f1-clip)"/>`;

      // Mode (dotted, for alpha > 1) and Mean (dashed) lines
      if (mode !== null && mode > 0 && mode <= xMax) {
        const xm = toX(mode);
        outP += `<line x1="${xm.toFixed(1)}" y1="${baseP}" x2="${xm.toFixed(1)}" y2="${toYp(Math.min(yMaxPdf, gammaPdf(mode, a, b))).toFixed(1)}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="2 2"/>`;
      }
      if (mean <= xMax) {
        const xmu = toX(mean);
        outP += `<line x1="${xmu.toFixed(1)}" y1="${baseP}" x2="${xmu.toFixed(1)}" y2="${toYp(Math.min(yMaxPdf, gammaPdf(mean, a, b))).toFixed(1)}" stroke="#202126" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      }

      outP += `<path d="${pdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      const yCut = Math.min(yMaxPdf, gammaPdf(xc, a, b));
      outP += `<line x1="${toX(xc).toFixed(1)}" y1="${baseP}" x2="${toX(xc).toFixed(1)}" y2="${toYp(yCut).toFixed(1)}" stroke="#cc2446" stroke-width="1.7"/>`;
      f1PdfSvg.innerHTML = outP;

      /* Right panel: CDF */
      const toYc = y => H - pad.b - y * ph;
      const baseC = toYc(0);
      const cdfPaths = buildCurvePaths(x => gammaCdf(x, a, b), xMin, xMax, toX, toYc, baseC, 1, 160);

      let outC = `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">CDF: F(x) = P(X ≤ x)</text>`;
      outC += `<line x1="${pad.l}" y1="${baseC}" x2="${W - pad.r}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;
      outC += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.5, 1].forEach(v => {
        const py = toYc(v);
        outC += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        outC += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 6, 12, 18, 24].forEach(t => {
        const px = toX(t);
        outC += `<line x1="${px.toFixed(1)}" y1="${baseC}" x2="${px.toFixed(1)}" y2="${baseC + 4}" stroke="#202126" stroke-width="1"/>`;
        outC += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      outC += `<path d="${cdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      const pxC = toX(xc);
      const pyC = toYc(cdfX);
      outC += `<line x1="${pad.l}" y1="${pyC.toFixed(1)}" x2="${pxC.toFixed(1)}" y2="${pyC.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outC += `<line x1="${pxC.toFixed(1)}" y1="${baseC}" x2="${pxC.toFixed(1)}" y2="${pyC.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outC += `<circle cx="${pxC.toFixed(1)}" cy="${pyC.toFixed(1)}" r="3.8" fill="#cc2446"/>`;
      f1CdfSvg.innerHTML = outC;

      const modeStr = mode === null ? 'diverges at 0⁺' : mode.toFixed(2);
      f1Readout.innerHTML =
        `<strong>Gamma(α = ${a.toFixed(1)}, β = ${b.toFixed(1)})</strong> · Mean = <strong>${mean.toFixed(2)}</strong> · ` +
        `SD = <strong>${sd.toFixed(2)}</strong> · Mode = <strong>${modeStr}</strong> · ` +
        `<strong>P(X ≤ ${xCut.toFixed(1)}) = ${cdfX.toFixed(4)} (${(cdfX * 100).toFixed(1)}%)</strong> · ` +
        `Upper tail P(X &gt; ${xCut.toFixed(1)}) = <strong>${(1 - cdfX).toFixed(4)}</strong>`;
    }

    [sA, sB, sX].forEach(el => el.addEventListener('input', renderFig1));
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sA.value = btn.dataset.gamA;
        renderFig1();
      });
    });
    renderFig1();
  }

  /* Figure 2: Shape Evolution (Gamma vs. Matched Normal at Fixed Mean = 10) */
  const f2Svg = document.getElementById('gam-shape-svg');
  const f2Readout = document.getElementById('gam-shape-readout');
  if (f2Svg && f2Readout) {
    const sA = document.getElementById('shape-a');
    const vA = document.getElementById('shape-a-val');
    const presetBtns = document.querySelectorAll('#widget-gam-shape [data-shape-a]');

    function renderFig2() {
      const a = Number(sA.value);
      vA.textContent = String(a);
      presetBtns.forEach(btn => {
        const match = Number(btn.dataset.shapeA) === a;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const mu = 10;
      const b = a / mu;
      const sd = mu / Math.sqrt(a);
      const skew = 2 / Math.sqrt(a);

      // Compute approximate KS distance over [0, 30]
      let maxKs = 0;
      for (let i = 0; i <= 150; i++) {
        const x = (i / 150) * 30;
        const diff = Math.abs(gammaCdf(x, a, b) - normalCdf(x, mu, sd));
        if (diff > maxKs) maxKs = diff;
      }

      const xMin = 0;
      const xMax = 24;
      const W = 600;
      const H = 230;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;

      const mode = (a - 1) / b;
      const peakG = a === 1 ? b : gammaPdf(mode, a, b);
      const peakN = normalPdf(mu, mu, sd);
      const yMax = Math.max(peakG, peakN) * 1.18;
      const toY = y => H - pad.b - (y / yMax) * ph;
      const baseY = toY(0);

      const gPaths = buildCurvePaths(x => gammaPdf(x, a, b), xMin, xMax, toX, toY, baseY, yMax, 200);
      const nPaths = buildCurvePaths(x => normalPdf(x, mu, sd), xMin, xMax, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="gam-f2-clip"><path d="${gPaths.area}"/></clipPath></defs>`;

      // Monospace-spaced legend
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 22}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 27}" y="15" font-size="10" font-weight="700" fill="#cc2446">Gamma(α=${a}, β=${b.toFixed(2)})</text>`;
      out += `<line x1="${pad.l + 222}" y1="11" x2="${pad.l + 240}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 245}" y="15" font-size="10" fill="#202126">Matched Normal N(10, ${sd.toFixed(2)}²)</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 4, 8, 12, 16, 20, 24].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      // Shaded Gamma + curves (Normal drawn dashed on top so both stay visible as they merge)
      out += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${baseY - pad.t}" fill="#cc244626" clip-path="url(#gam-f2-clip)"/>`;
      out += `<path d="${gPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<path d="${nPaths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<line x1="${toX(mu).toFixed(1)}" y1="${pad.t}" x2="${toX(mu).toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1" stroke-dasharray="2 3"/>`;

      f2Svg.innerHTML = out;
      f2Readout.innerHTML =
        `Fixed Mean μ = <strong>10.0</strong> · Shape α = <strong>${a}</strong> (β = ${b.toFixed(2)}) · ` +
        `SD = <strong>${sd.toFixed(2)}</strong> · Skewness (2/√α) = <strong>${skew.toFixed(2)}</strong> · ` +
        `Max CDF gap |F<sub>Gamma</sub> − F<sub>Normal</sub>| = <strong>${maxKs.toFixed(3)}</strong>`;
    }

    sA.addEventListener('input', renderFig2);
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sA.value = btn.dataset.shapeA;
        renderFig2();
      });
    });
    renderFig2();
  }

  /* Figure 3: Bayesian Gamma-Poisson Updating Explorer */
  const f3Svg = document.getElementById('gam-bayes-svg');
  const f3Readout = document.getElementById('gam-bayes-readout');
  if (f3Svg && f3Readout) {
    const sA0 = document.getElementById('bayes-a0');
    const sB0 = document.getElementById('bayes-b0');
    const sY = document.getElementById('bayes-y');
    const sE = document.getElementById('bayes-e');
    const vA0 = document.getElementById('bayes-a0-val');
    const vB0 = document.getElementById('bayes-b0-val');
    const vY = document.getElementById('bayes-y-val');
    const vE = document.getElementById('bayes-e-val');

    function renderFig3() {
      const a0 = Number(sA0.value);
      const b0 = Number(sB0.value);
      const y = Number(sY.value);
      const E = Number(sE.value);
      vA0.textContent = a0.toFixed(1);
      vB0.textContent = String(b0);
      vY.textContent = String(y);
      vE.textContent = String(E);

      const a1 = a0 + y;
      const b1 = b0 + E;
      const priorMean = a0 / b0;
      const obsRate = y / E;
      const postMean = a1 / b1;
      const postSd = Math.sqrt(a1) / b1;
      const criLo = gammaQuantile(0.025, a1, b1);
      const criHi = gammaQuantile(0.975, a1, b1);

      const xMax = Math.max(0.15, gammaQuantile(0.992, a0, b0), gammaQuantile(0.995, a1, b1), obsRate * 1.15);
      const xMin = 0;

      const peak0 = a0 > 1 ? gammaPdf((a0 - 1) / b0, a0, b0) : a0 === 1 ? b0 : gammaPdf(gammaQuantile(0.15, a0, b0), a0, b0);
      const peak1 = a1 > 1 ? gammaPdf((a1 - 1) / b1, a1, b1) : a1 === 1 ? b1 : gammaPdf(gammaQuantile(0.15, a1, b1), a1, b1);
      const yMax = Math.max(peak0, peak1) * 1.18;

      const W = 600;
      const H = 232;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const p0Paths = buildCurvePaths(x => gammaPdf(x, a0, b0), xMin, xMax, toX, toY, baseY, yMax, 190);
      const p1Paths = buildCurvePaths(x => gammaPdf(x, a1, b1), xMin, xMax, toX, toY, baseY, yMax, 190);

      let out = `<defs><clipPath id="gam-f3-clip"><path d="${p1Paths.area}"/></clipPath></defs>`;

      // Monospace-spaced legend
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#202126">Prior Gamma(${a0.toFixed(1)}, ${b0})</text>`;
      out += `<line x1="${pad.l + 188}" y1="11" x2="${pad.l + 204}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 209}" y="15" font-size="10" font-weight="700" fill="#cc2446">Posterior Gamma(${a1.toFixed(1)}, ${b1})</text>`;
      out += `<rect x="${pad.l + 412}" y="6" width="10" height="10" fill="#cc244638"/>`;
      out += `<text x="${pad.l + 426}" y="15" font-size="10" fill="#cc2446">95% CrI</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      const ticks = niceTicks(xMin, xMax, 6);
      ticks.forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      // Shaded 95% Equal-Tailed Credible Interval under Posterior
      out += `<rect x="${toX(criLo).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(criHi) - toX(criLo)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244634" clip-path="url(#gam-f3-clip)"/>`;

      // Curves
      out += `<path d="${p0Paths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${p1Paths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;

      // Observed rate marker on x-axis
      if (obsRate <= xMax) {
        const xo = toX(obsRate);
        out += `<line x1="${xo.toFixed(1)}" y1="${pad.t + 8}" x2="${xo.toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1.1" stroke-dasharray="2 2"/>`;
        out += `<circle cx="${xo.toFixed(1)}" cy="${baseY}" r="3.4" fill="#65666f"/>`;
      }

      f3Svg.innerHTML = out;
      f3Readout.innerHTML =
        `Prior mean = <strong>${priorMean.toFixed(3)}</strong> · Observed rate (y/E) = <strong>${obsRate.toFixed(3)}</strong> · ` +
        `<strong>Posterior mean = ${postMean.toFixed(3)}</strong> (SD = ${postSd.toFixed(3)}) · ` +
        `<strong>Equal-tailed 95% CrI: [${criLo.toFixed(3)}, ${criHi.toFixed(3)}]</strong>`;
    }

    [sA0, sB0, sY, sE].forEach(el => el.addEventListener('input', renderFig3));
    renderFig3();
  }

  /* Figure 4: Event-Driven Clinical Trial Completion Time Explorer */
  const f4Svg = document.getElementById('gam-trial-svg');
  const f4Readout = document.getElementById('gam-trial-readout');
  if (f4Svg && f4Readout) {
    const sD = document.getElementById('gtrial-d');
    const sRate = document.getElementById('gtrial-rate');
    const sDead = document.getElementById('gtrial-t');
    const vD = document.getElementById('gtrial-d-val');
    const vRate = document.getElementById('gtrial-rate-val');
    const vDead = document.getElementById('gtrial-t-val');

    function renderFig4() {
      const D = Number(sD.value);
      const rate = Number(sRate.value);
      const dead = Number(sDead.value);
      vD.textContent = String(D);
      vRate.textContent = rate.toFixed(1);
      vDead.textContent = dead.toFixed(1);

      const meanT = D / rate;
      const sdT = Math.sqrt(D) / rate;
      const medT = gammaQuantile(0.5, D, rate);
      const t90 = gammaQuantile(0.90, D, rate);
      const pOnTime = gammaCdf(dead, D, rate);
      const pOverrun = 1 - pOnTime;

      const xMin = 0;
      const xMax = Math.max(10, dead * 1.15, gammaQuantile(0.995, D, rate) * 1.05);
      const modeT = (D - 1) / rate;
      const yMax = gammaPdf(modeT, D, rate) * 1.22;

      const W = 600;
      const H = 236;
      const pad = { l: 48, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const paths = buildCurvePaths(x => gammaPdf(x, D, rate), xMin, xMax, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="gam-f4-clip"><path d="${paths.area}"/></clipPath></defs>`;

      // Rebalanced monospace-spaced legend with ample right-edge clearance
      out += `<rect x="${pad.l + 2}" y="6" width="10" height="10" fill="#20212624"/>`;
      out += `<text x="${pad.l + 16}" y="15" font-size="10" fill="#202126">On time ≤ ${dead.toFixed(1)}m (${(pOnTime * 100).toFixed(1)}%)</text>`;
      out += `<rect x="${pad.l + 186}" y="6" width="10" height="10" fill="#cc244640"/>`;
      out += `<text x="${pad.l + 200}" y="15" font-size="10" font-weight="700" fill="#cc2446">Overrun &gt; ${dead.toFixed(1)}m (${(pOverrun * 100).toFixed(1)}%)</text>`;
      out += `<line x1="${pad.l + 378}" y1="11" x2="${pad.l + 394}" y2="11" stroke="#65666f" stroke-width="1.3" stroke-dasharray="3 3"/>`;
      out += `<text x="${pad.l + 399}" y="15" font-size="10" fill="#65666f">90th pct (${t90.toFixed(1)}m)</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      const yDigits = yMax < 0.15 ? 3 : 2;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(yDigits)}</text>`;
      });

      const ticks = niceTicks(xMin, xMax, 7);
      ticks.forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${t}m</text>`;
      });

      // Shaded regions via clipPath
      const xDeadPx = toX(Math.min(xMax, dead));
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xDeadPx - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261e" clip-path="url(#gam-f4-clip)"/>`;
      out += `<rect x="${xDeadPx.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - xDeadPx).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244640" clip-path="url(#gam-f4-clip)"/>`;

      // Curve + 90th pct dashed marker + Deadline solid crimson marker
      out += `<path d="${paths.line}" fill="none" stroke="#202126" stroke-width="2"/>`;
      if (t90 <= xMax) {
        out += `<line x1="${toX(t90).toFixed(1)}" y1="${pad.t}" x2="${toX(t90).toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1.3" stroke-dasharray="3 3"/>`;
      }
      out += `<line x1="${xDeadPx.toFixed(1)}" y1="${pad.t}" x2="${xDeadPx.toFixed(1)}" y2="${baseY}" stroke="#cc2446" stroke-width="1.8"/>`;

      f4Svg.innerHTML = out;
      f4Readout.innerHTML =
        `<strong>Gamma(D = ${D}, β = ${rate.toFixed(1)}/mo)</strong> · Mean = <strong>${meanT.toFixed(2)} mo</strong> (Median ${medT.toFixed(2)}, SD ${sdT.toFixed(2)}) · ` +
        `On time (≤ ${dead.toFixed(1)} mo): <strong>${(pOnTime * 100).toFixed(1)}%</strong> · ` +
        `Overrun risk: <strong>${(pOverrun * 100).toFixed(1)}%</strong> · ` +
        `90th-percentile timeline: <strong>${t90.toFixed(2)} mo</strong>`;
    }

    [sD, sRate, sDead].forEach(el => el.addEventListener('input', renderFig4));
    renderFig4();
  }
})();
