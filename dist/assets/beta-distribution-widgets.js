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
    for (let i = 0; i < p.length; i++) x += p[i] / (zz + i + 1);
    const t = zz + p.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function logBeta(a, b) {
    return logGamma(a) + logGamma(b) - logGamma(a + b);
  }

  function betaPdf(x, a, b) {
    if (x < 0 || x > 1) return 0;
    if (x === 0) {
      if (a < 1) return Infinity;
      if (a === 1) return b;
      return 0;
    }
    if (x === 1) {
      if (b < 1) return Infinity;
      if (b === 1) return a;
      return 0;
    }
    return Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - logBeta(a, b));
  }

  // Regularized incomplete beta I_x(a, b) via Lentz continued fraction
  function betaCf(a, b, x) {
    const fpmin = 1e-30;
    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;
    let c = 1;
    let d = 1 - (qab * x) / qap;
    if (Math.abs(d) < fpmin) d = fpmin;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 400; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      h *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-13) break;
    }
    return h;
  }

  function betaCdf(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) {
      return Math.min(1, Math.max(0, (bt * betaCf(a, b, x)) / a));
    }
    return Math.min(1, Math.max(0, 1 - (bt * betaCf(b, a, 1 - x)) / b));
  }

  function betaQuantile(p, a, b) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 70; i++) {
      const mid = 0.5 * (lo + hi);
      if (betaCdf(mid, a, b) < p) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function betaPeakScale(a, b) {
    if (a > 1 && b > 1) return betaPdf((a - 1) / (a + b - 2), a, b);
    if (a === 1 && b === 1) return 1.0;
    if (a === 1 && b > 1) return b;
    if (b === 1 && a > 1) return a;
    // Boundary singularity: sample interior quantiles so concentrated J-shaped curves avoid flat-top clipping
    const q15 = Math.max(1e-3, Math.min(1 - 1e-3, betaQuantile(0.15, a, b)));
    const q85 = Math.max(1e-3, Math.min(1 - 1e-3, betaQuantile(0.85, a, b)));
    const s1 = betaPdf(q15, a, b);
    const s2 = betaPdf(q85, a, b);
    const s3 = betaPdf(0.03, a, b);
    const s4 = betaPdf(0.97, a, b);
    const cap = Math.max(12, Math.min(60, (a + b) * 1.1));
    return Math.max(1.5, Math.min(cap, Math.max(s1, s2, s3, s4)));
  }

  function buildBetaPaths(a, b, toX, toY, baselineY, yMaxClamp, steps = 200) {
    let line = '';
    for (let i = 0; i <= steps; i++) {
      const rawX = i / steps;
      const evalX = i === 0 ? 1e-4 : i === steps ? 1 - 1e-4 : rawX;
      let y = betaPdf(evalX, a, b);
      if (!Number.isFinite(y) || y > yMaxClamp) y = yMaxClamp;
      if (y < 0) y = 0;
      const px = toX(rawX).toFixed(2);
      const py = toY(y).toFixed(2);
      line += (i === 0 ? `M${px},${py}` : ` L${px},${py}`);
    }
    const area = `M${toX(0).toFixed(2)},${baselineY.toFixed(2)} ${line.replace(/^M/, 'L')} L${toX(1).toFixed(2)},${baselineY.toFixed(2)} Z`;
    return { line, area };
  }

  /* Figure 1: Interactive Beta PDF and CDF Explorer */
  const f1PdfSvg = document.getElementById('beta-pdf-svg');
  const f1CdfSvg = document.getElementById('beta-cdf-svg');
  const f1Readout = document.getElementById('beta-pdf-readout');
  if (f1PdfSvg && f1CdfSvg && f1Readout) {
    const sA = document.getElementById('beta-a');
    const sB = document.getElementById('beta-b');
    const sX = document.getElementById('beta-x');
    const vA = document.getElementById('beta-a-val');
    const vB = document.getElementById('beta-b-val');
    const vX = document.getElementById('beta-x-val');
    const presetBtns = document.querySelectorAll('#widget-beta-pdf [data-beta-preset]');

    function renderFig1() {
      const a = Number(sA.value);
      const b = Number(sB.value);
      const xCut = Number(sX.value);
      vA.textContent = a.toFixed(1);
      vB.textContent = b.toFixed(1);
      vX.textContent = xCut.toFixed(2);

      presetBtns.forEach(btn => {
        const [pa, pb] = btn.dataset.betaPreset.split(',').map(Number);
        const match = Math.abs(pa - a) < 0.05 && Math.abs(pb - b) < 0.05;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const mean = a / (a + b);
      const sd = Math.sqrt((a * b) / ((a + b) * (a + b) * (a + b + 1)));
      const mode = a > 1 && b > 1 ? (a - 1) / (a + b - 2) : null;
      const cdfX = betaCdf(xCut, a, b);

      const W = 310;
      const H = 205;
      const pad = { l: 40, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + x * pw;

      /* Left panel: PDF */
      const yMaxPdf = Math.max(1.5, betaPeakScale(a, b) * 1.18);
      const toYp = y => H - pad.b - (y / yMaxPdf) * ph;
      const baseP = toYp(0);
      const pdfPaths = buildBetaPaths(a, b, toX, toYp, baseP, yMaxPdf, 200);

      let outP = `<defs><clipPath id="beta-f1-clip"><path d="${pdfPaths.area}"/></clipPath></defs>`;
      outP += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(x)</text>`;
      outP += `<line x1="${pad.l}" y1="${baseP}" x2="${W - pad.r}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      outP += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMaxPdf * 0.5, yMaxPdf].forEach(v => {
        const py = toYp(v);
        outP += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outP += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 0.25, 0.5, 0.75, 1].forEach(t => {
        const px = toX(t);
        outP += `<line x1="${px.toFixed(1)}" y1="${baseP}" x2="${px.toFixed(1)}" y2="${baseP + 4}" stroke="#202126" stroke-width="1"/>`;
        outP += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t === 0 || t === 1 ? t : t.toFixed(2).replace(/0$/, '')}</text>`;
      });

      outP += `<rect x="${toX(0).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xCut) - toX(0)).toFixed(2)}" height="${(baseP - pad.t).toFixed(2)}" fill="#cc244638" clip-path="url(#beta-f1-clip)"/>`;

      if (mode !== null) {
        const xm = toX(mode);
        outP += `<line x1="${xm.toFixed(1)}" y1="${baseP}" x2="${xm.toFixed(1)}" y2="${toYp(Math.min(yMaxPdf, betaPdf(mode, a, b))).toFixed(1)}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="2 2"/>`;
      }
      const xmu = toX(mean);
      outP += `<line x1="${xmu.toFixed(1)}" y1="${baseP}" x2="${xmu.toFixed(1)}" y2="${toYp(Math.min(yMaxPdf, betaPdf(mean, a, b))).toFixed(1)}" stroke="#202126" stroke-width="1.3" stroke-dasharray="4 3"/>`;

      outP += `<path d="${pdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      const yCut = Math.min(yMaxPdf, betaPdf(xCut, a, b));
      outP += `<line x1="${toX(xCut).toFixed(1)}" y1="${baseP}" x2="${toX(xCut).toFixed(1)}" y2="${toYp(yCut).toFixed(1)}" stroke="#cc2446" stroke-width="1.7"/>`;
      f1PdfSvg.innerHTML = outP;

      /* Right panel: CDF */
      const toYc = y => H - pad.b - y * ph;
      const baseC = toYc(0);
      let cdfLine = '';
      for (let i = 0; i <= 160; i++) {
        const x = i / 160;
        cdfLine += (i === 0 ? 'M' : ' L') + `${toX(x).toFixed(2)},${toYc(betaCdf(x, a, b)).toFixed(2)}`;
      }

      let outC = `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">CDF: F(x) = P(X ≤ x)</text>`;
      outC += `<line x1="${pad.l}" y1="${baseC}" x2="${W - pad.r}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;
      outC += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.5, 1].forEach(v => {
        const py = toYc(v);
        outC += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        outC += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 0.25, 0.5, 0.75, 1].forEach(t => {
        const px = toX(t);
        outC += `<line x1="${px.toFixed(1)}" y1="${baseC}" x2="${px.toFixed(1)}" y2="${baseC + 4}" stroke="#202126" stroke-width="1"/>`;
        outC += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t === 0 || t === 1 ? t : t.toFixed(2).replace(/0$/, '')}</text>`;
      });

      outC += `<path d="${cdfLine}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      const pxC = toX(xCut);
      const pyC = toYc(cdfX);
      outC += `<line x1="${pad.l}" y1="${pyC.toFixed(1)}" x2="${pxC.toFixed(1)}" y2="${pyC.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outC += `<line x1="${pxC.toFixed(1)}" y1="${baseC}" x2="${pxC.toFixed(1)}" y2="${pyC.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outC += `<circle cx="${pxC.toFixed(1)}" cy="${pyC.toFixed(1)}" r="3.8" fill="#cc2446"/>`;
      f1CdfSvg.innerHTML = outC;

      let modeStr;
      if (mode !== null) modeStr = mode.toFixed(3);
      else if (a === 1 && b === 1) modeStr = 'any x ∈ [0, 1]';
      else if (a < 1 && b < 1) modeStr = 'U-shaped (0⁺, 1⁻)';
      else if (a < 1 && b >= 1) modeStr = 'diverges at 0⁺';
      else if (a === 1 && b > 1) modeStr = '0';
      else if (b < 1 && a >= 1) modeStr = 'diverges at 1⁻';
      else modeStr = '1';

      f1Readout.innerHTML =
        `<strong>Beta(α = ${a.toFixed(1)}, β = ${b.toFixed(1)})</strong> · Mean = <strong>${mean.toFixed(3)}</strong> · ` +
        `SD = <strong>${sd.toFixed(3)}</strong> · Mode = <strong>${modeStr}</strong> · ` +
        `<strong>P(X ≤ ${xCut.toFixed(2)}) = ${cdfX.toFixed(4)} (${(cdfX * 100).toFixed(1)}%)</strong> · ` +
        `Upper tail P(X &gt; ${xCut.toFixed(2)}) = <strong>${(1 - cdfX).toFixed(4)}</strong>`;
    }

    [sA, sB, sX].forEach(el => el.addEventListener('input', renderFig1));
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const [pa, pb] = btn.dataset.betaPreset.split(',');
        sA.value = pa;
        sB.value = pb;
        renderFig1();
      });
    });
    renderFig1();
  }

  /* Figure 2: Bayesian Beta-Binomial Updating Explorer */
  const f2Svg = document.getElementById('beta-bayes-svg');
  const f2Readout = document.getElementById('beta-bayes-readout');
  if (f2Svg && f2Readout) {
    const sA0 = document.getElementById('bb-a0');
    const sB0 = document.getElementById('bb-b0');
    const sN = document.getElementById('bb-n');
    const sK = document.getElementById('bb-k');
    const vA0 = document.getElementById('bb-a0-val');
    const vB0 = document.getElementById('bb-b0-val');
    const vN = document.getElementById('bb-n-val');
    const vK = document.getElementById('bb-k-val');
    const priorBtns = document.querySelectorAll('#widget-beta-bayes [data-bb-prior]');

    function renderFig2() {
      const a0 = Number(sA0.value);
      const b0 = Number(sB0.value);
      const n = Number(sN.value);
      sK.max = String(n);
      let k = Math.min(n, Number(sK.value));
      sK.value = String(k);

      vA0.textContent = a0.toFixed(1);
      vB0.textContent = b0.toFixed(1);
      vN.textContent = String(n);
      vK.textContent = String(k);

      priorBtns.forEach(btn => {
        const [pa, pb] = btn.dataset.bbPrior.split(',').map(Number);
        const match = Math.abs(pa - a0) < 0.05 && Math.abs(pb - b0) < 0.05;
        btn.classList.toggle('active', match);
        btn.setAttribute('aria-pressed', String(match));
      });

      const a1 = a0 + k;
      const b1 = b0 + (n - k);
      const priorMean = a0 / (a0 + b0);
      const obsProp = k / n;
      const postMean = a1 / (a1 + b1);
      const postSd = Math.sqrt((a1 * b1) / ((a1 + b1) * (a1 + b1) * (a1 + b1 + 1)));
      const criLo = betaQuantile(0.025, a1, b1);
      const criHi = betaQuantile(0.975, a1, b1);

      const W = 600;
      const H = 232;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + x * pw;

      const yMax = Math.max(2.0, betaPeakScale(a0, b0), betaPeakScale(a1, b1)) * 1.16;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const p0Paths = buildBetaPaths(a0, b0, toX, toY, baseY, yMax, 200);
      const p1Paths = buildBetaPaths(a1, b1, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="beta-f2-clip"><path d="${p1Paths.area}"/></clipPath></defs>`;

      // Monospace-spaced legend
      out += `<line x1="${pad.l + 2}" y1="11" x2="${pad.l + 18}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 23}" y="15" font-size="10" fill="#202126">Prior Beta(${a0.toFixed(1)}, ${b0.toFixed(1)})</text>`;
      out += `<line x1="${pad.l + 184}" y1="11" x2="${pad.l + 200}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 205}" y="15" font-size="10" font-weight="700" fill="#cc2446">Posterior Beta(${a1.toFixed(1)}, ${b1.toFixed(1)})</text>`;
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

      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${t.toFixed(1)}</text>`;
      });

      // Shaded equal-tailed 95% CrI under Posterior
      out += `<rect x="${toX(criLo).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(criHi) - toX(criLo)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244634" clip-path="url(#beta-f2-clip)"/>`;

      // Curves
      out += `<path d="${p0Paths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${p1Paths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;

      // Observed proportion marker
      const xo = toX(obsProp);
      if (obsProp > 0 && obsProp < 1) {
        out += `<line x1="${xo.toFixed(1)}" y1="${pad.t + 8}" x2="${xo.toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1.1" stroke-dasharray="2 2"/>`;
      }
      out += `<circle cx="${xo.toFixed(1)}" cy="${baseY}" r="3.6" fill="#65666f"/>`;

      f2Svg.innerHTML = out;
      f2Readout.innerHTML =
        `Prior mean = <strong>${(priorMean * 100).toFixed(1)}%</strong> · Sample k/n = <strong>${(obsProp * 100).toFixed(1)}%</strong> · ` +
        `<strong>Posterior mean = ${(postMean * 100).toFixed(1)}%</strong> (SD = ${(postSd * 100).toFixed(1)}%) · ` +
        `<strong>Equal-tailed 95% CrI: [${(criLo * 100).toFixed(1)}%, ${(criHi * 100).toFixed(1)}%]</strong>`;
    }

    [sA0, sB0, sN, sK].forEach(el => el.addEventListener('input', renderFig2));
    priorBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const [pa, pb] = btn.dataset.bbPrior.split(',');
        sA0.value = pa;
        sB0.value = pb;
        renderFig2();
      });
    });
    renderFig2();
  }

  /* Figure 3: Order Statistics of Uniform(0, 1) Draws */
  const f3Svg = document.getElementById('beta-order-svg');
  const f3Readout = document.getElementById('beta-order-readout');
  if (f3Svg && f3Readout) {
    const sN = document.getElementById('ord-n');
    const sK = document.getElementById('ord-k');
    const vN = document.getElementById('ord-n-val');
    const vK = document.getElementById('ord-k-val');

    function renderFig3() {
      const n = Number(sN.value);
      sK.max = String(n);
      let k = Math.min(n, Number(sK.value));
      sK.value = String(k);
      vN.textContent = String(n);
      vK.textContent = String(k);

      const a = k;
      const b = n - k + 1;
      const mean = k / (n + 1);
      const sd = Math.sqrt((a * b) / ((a + b) * (a + b) * (a + b + 1)));
      const qLo = betaQuantile(0.025, a, b);
      const qHi = betaQuantile(0.975, a, b);

      const W = 600;
      const H = 228;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + x * pw;

      // Scale yMax cleanly across all n order statistics (endpoints have peak n)
      const yMax = Math.max(3.5, n * 1.12);
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const selPaths = buildBetaPaths(a, b, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="beta-f3-clip"><path d="${selPaths.area}"/></clipPath></defs>`;

      // Clean native SVG <tspan> subscript legend
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#b5b5bd" stroke-width="1.4"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#65666f">Other ranks U<tspan dy="2.5" font-size="7.5">(j)</tspan></text>`;
      out += `<line x1="${pad.l + 162}" y1="11" x2="${pad.l + 180}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 185}" y="15" font-size="10" font-weight="700" fill="#cc2446">Selected U<tspan dy="2.5" font-size="7.5">(${k})</tspan><tspan dy="-2.5"> ~ Beta(${a}, ${b})</tspan></text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t.toFixed(1)}</text>`;
      });

      // Draw all non-selected order statistics in soft gray
      for (let j = 1; j <= n; j++) {
        if (j === k) continue;
        const pOther = buildBetaPaths(j, n - j + 1, toX, toY, baseY, yMax, 140);
        out += `<path d="${pOther.line}" fill="none" stroke="#20212630" stroke-width="1.1"/>`;
      }

      // Highlight selected rank U_(k)
      out += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${baseY - pad.t}" fill="#cc244630" clip-path="url(#beta-f3-clip)"/>`;
      out += `<path d="${selPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<line x1="${toX(mean).toFixed(1)}" y1="${baseY}" x2="${toX(mean).toFixed(1)}" y2="${toY(Math.min(yMax, betaPdf(mean, a, b))).toFixed(1)}" stroke="#202126" stroke-width="1.2" stroke-dasharray="4 3"/>`;

      f3Svg.innerHTML = out;
      const rankLabel = k === 1 ? 'Minimum' : k === n ? 'Maximum' : (n % 2 === 1 && k === (n + 1) / 2) ? 'Sample Median' : `Rank ${k} of ${n}`;
      f3Readout.innerHTML =
        `<strong>${rankLabel}: U<sub>(${k})</sub> ~ Beta(${a}, ${b})</strong> · ` +
        `Mean = k/(n + 1) = <strong>${mean.toFixed(3)}</strong> · SD = <strong>${sd.toFixed(3)}</strong> · ` +
        `95% interval: <strong>[${qLo.toFixed(3)}, ${qHi.toFixed(3)}]</strong>`;
    }

    [sN, sK].forEach(el => el.addEventListener('input', renderFig3));
    renderFig3();
  }

  /* Figure 4: Bayesian Phase II Oncology Go/No-Go Explorer */
  const f4Svg = document.getElementById('beta-trial-svg');
  const f4Readout = document.getElementById('beta-trial-readout');
  if (f4Svg && f4Readout) {
    const sN = document.getElementById('btrial-n');
    const sK = document.getElementById('btrial-k');
    const sP0 = document.getElementById('btrial-p0');
    const vN = document.getElementById('btrial-n-val');
    const vK = document.getElementById('btrial-k-val');
    const vP0 = document.getElementById('btrial-p0-val');
    const priorBtns = document.querySelectorAll('#widget-beta-trial [data-btrial-prior]');
    let priorA = 1;
    let priorB = 4;

    function renderFig4() {
      const n = Number(sN.value);
      sK.max = String(n);
      let k = Math.min(n, Number(sK.value));
      sK.value = String(k);
      const p0 = Number(sP0.value);

      vN.textContent = String(n);
      vK.textContent = String(k);
      vP0.textContent = `${(p0 * 100).toFixed(0)}%`;

      const a1 = priorA + k;
      const b1 = priorB + (n - k);
      const postMean = a1 / (a1 + b1);
      const pGo = 1 - betaCdf(p0, a1, b1);
      const criLo = betaQuantile(0.025, a1, b1);
      const criHi = betaQuantile(0.975, a1, b1);
      const isGo = pGo >= 0.90;

      const W = 600;
      const H = 236;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + x * pw;

      const yMax = Math.max(3.0, betaPeakScale(priorA, priorB), betaPeakScale(a1, b1)) * 1.18;
      const toY = v => H - pad.b - (v / yMax) * ph;
      const baseY = toY(0);

      const p0Paths = buildBetaPaths(priorA, priorB, toX, toY, baseY, yMax, 200);
      const p1Paths = buildBetaPaths(a1, b1, toX, toY, baseY, yMax, 200);

      let out = `<defs><clipPath id="beta-f4-clip"><path d="${p1Paths.area}"/></clipPath></defs>`;

      // Monospace-spaced legend
      out += `<line x1="${pad.l + 2}" y1="11" x2="${pad.l + 18}" y2="11" stroke="#202126" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 23}" y="15" font-size="10" fill="#202126">Prior Beta(${priorA}, ${priorB})</text>`;
      out += `<line x1="${pad.l + 162}" y1="11" x2="${pad.l + 178}" y2="11" stroke="#cc2446" stroke-width="2.1"/>`;
      out += `<text x="${pad.l + 183}" y="15" font-size="10" font-weight="700" fill="#cc2446">Post Beta(${a1}, ${b1})</text>`;
      out += `<rect x="${pad.l + 332}" y="6" width="10" height="10" fill="#cc24463c"/>`;
      out += `<text x="${pad.l + 346}" y="15" font-size="10" fill="#cc2446">P(p &gt; ${(p0 * 100).toFixed(0)}%) = ${(pGo * 100).toFixed(1)}%</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${(t * 100).toFixed(0)}%</text>`;
      });

      // Shade below-benchmark (gray) and above-benchmark (crimson) under Posterior
      const xp0 = toX(p0);
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xp0 - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261e" clip-path="url(#beta-f4-clip)"/>`;
      out += `<rect x="${xp0.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - xp0).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc24463c" clip-path="url(#beta-f4-clip)"/>`;

      // Curves & benchmark line
      out += `<path d="${p0Paths.line}" fill="none" stroke="#202126" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      out += `<path d="${p1Paths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<line x1="${xp0.toFixed(1)}" y1="${pad.t}" x2="${xp0.toFixed(1)}" y2="${baseY}" stroke="#202126" stroke-width="1.6"/>`;

      const anchor = xp0 < pad.l + 100 ? 'start' : 'end';
      const shift = anchor === 'start' ? 5 : -5;
      out += `<text x="${(xp0 + shift).toFixed(1)}" y="${pad.t + 12}" text-anchor="${anchor}" font-size="9.5" font-weight="700" fill="#202126">p₀ = ${(p0 * 100).toFixed(0)}%</text>`;

      f4Svg.innerHTML = out;
      f4Readout.innerHTML =
        `Observed ORR: <strong>${k}/${n} (${((k / n) * 100).toFixed(1)}%)</strong> · ` +
        `Posterior mean: <strong>${(postMean * 100).toFixed(1)}%</strong> (95% CrI: [${(criLo * 100).toFixed(1)}%, ${(criHi * 100).toFixed(1)}%]) · ` +
        `<strong>P(p &gt; ${(p0 * 100).toFixed(0)}% | data) = ${(pGo * 100).toFixed(1)}%</strong> → ` +
        `<strong>${isGo ? 'GO (≥ 90% threshold met)' : 'NO-GO (< 90% threshold)'}</strong>`;
    }

    [sN, sK, sP0].forEach(el => el.addEventListener('input', renderFig4));
    priorBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const [pa, pb] = btn.dataset.btrialPrior.split(',').map(Number);
        priorA = pa;
        priorB = pb;
        priorBtns.forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderFig4();
      });
    });
    renderFig4();
  }
})();
