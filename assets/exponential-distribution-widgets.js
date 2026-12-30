(() => {
  'use strict';

  const LN2 = Math.LN2;

  function expPdf(t, lam) {
    return t < 0 ? 0 : lam * Math.exp(-lam * t);
  }

  function expSurv(t, lam) {
    return t <= 0 ? 1 : Math.exp(-lam * t);
  }

  function buildCurvePaths(fn, xMin, xMax, toX, toY, baselineY, steps = 180) {
    let line = '';
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const px = toX(x).toFixed(2);
      const py = toY(fn(x)).toFixed(2);
      line += (i === 0 ? `M${px},${py}` : ` L${px},${py}`);
    }
    const area = `M${toX(xMin).toFixed(2)},${baselineY.toFixed(2)} ${line.replace(/^M/, 'L')} L${toX(xMax).toFixed(2)},${baselineY.toFixed(2)} Z`;
    return { line, area };
  }

  /* Figure 1: Interactive Exponential PDF and Survival Function Explorer */
  const f1PdfSvg = document.getElementById('exp-pdf-svg');
  const f1SurvSvg = document.getElementById('exp-surv-svg');
  const f1Readout = document.getElementById('exp-pdf-readout');
  if (f1PdfSvg && f1SurvSvg && f1Readout) {
    const sLam = document.getElementById('exp-lam');
    const sT = document.getElementById('exp-t');
    const vLam = document.getElementById('exp-lam-val');
    const vT = document.getElementById('exp-t-val');

    function renderFig1() {
      const lam = Number(sLam.value);
      const tCut = Number(sT.value);
      vLam.textContent = lam.toFixed(2);
      vT.textContent = tCut.toFixed(1);

      const mean = 1 / lam;
      const median = LN2 / lam;
      const survT = expSurv(tCut, lam);
      const cdfT = 1 - survT;

      const xMin = 0;
      const xMax = 12;
      const W = 310;
      const H = 205;
      const pad = { l: 42, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;

      /* Left panel: PDF (consistent auto-scale so curve fills frame cleanly at all rates) */
      const yMaxPdf = lam * 1.18;
      const toYp = y => H - pad.b - (y / yMaxPdf) * ph;
      const baseP = toYp(0);
      const pdfPaths = buildCurvePaths(x => expPdf(x, lam), xMin, xMax, toX, toYp, baseP, 180);

      let outP = `<defs><clipPath id="exp-f1-clip"><path d="${pdfPaths.area}"/></clipPath></defs>`;
      outP += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(t) = λe<tspan dy="-3.5" font-size="8.2">−λt</tspan></text>`;
      outP += `<line x1="${pad.l}" y1="${baseP}" x2="${W - pad.r}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      outP += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMaxPdf * 0.5, yMaxPdf].forEach(v => {
        const py = toYp(v);
        outP += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outP += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 3, 6, 9, 12].forEach(t => {
        const px = toX(t);
        outP += `<line x1="${px.toFixed(1)}" y1="${baseP}" x2="${px.toFixed(1)}" y2="${baseP + 4}" stroke="#202126" stroke-width="1"/>`;
        outP += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      // Shaded area P(T <= tCut)
      const xt = Math.min(xMax, tCut);
      outP += `<rect x="${toX(0).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xt) - toX(0)).toFixed(2)}" height="${(baseP - pad.t).toFixed(2)}" fill="#cc244638" clip-path="url(#exp-f1-clip)"/>`;

      // Median (dotted) and Mean (dashed) reference lines
      if (median <= xMax) {
        const xm = toX(median);
        outP += `<line x1="${xm.toFixed(1)}" y1="${baseP}" x2="${xm.toFixed(1)}" y2="${toYp(expPdf(median, lam)).toFixed(1)}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="2 2"/>`;
      }
      if (mean <= xMax) {
        const xmu = toX(mean);
        outP += `<line x1="${xmu.toFixed(1)}" y1="${baseP}" x2="${xmu.toFixed(1)}" y2="${toYp(expPdf(mean, lam)).toFixed(1)}" stroke="#202126" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      }

      outP += `<path d="${pdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      outP += `<line x1="${toX(xt).toFixed(1)}" y1="${baseP}" x2="${toX(xt).toFixed(1)}" y2="${toYp(expPdf(xt, lam)).toFixed(1)}" stroke="#cc2446" stroke-width="1.7"/>`;
      f1PdfSvg.innerHTML = outP;

      /* Right panel: Survival Function S(t) */
      const toYs = y => H - pad.b - y * ph;
      const baseS = toYs(0);
      const survPaths = buildCurvePaths(x => expSurv(x, lam), xMin, xMax, toX, toYs, baseS, 160);

      let outS = `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Survival: S(t) = P(T &gt; t)</text>`;
      outS += `<line x1="${pad.l}" y1="${baseS}" x2="${W - pad.r}" y2="${baseS}" stroke="#202126" stroke-width="1.1"/>`;
      outS += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseS}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.5, 1].forEach(v => {
        const py = toYs(v);
        outS += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        outS += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 3, 6, 9, 12].forEach(t => {
        const px = toX(t);
        outS += `<line x1="${px.toFixed(1)}" y1="${baseS}" x2="${px.toFixed(1)}" y2="${baseS + 4}" stroke="#202126" stroke-width="1"/>`;
        outS += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      outS += `<path d="${survPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;

      // Median drop line & dot on S(t) = 0.5
      if (median <= xMax) {
        const xmS = toX(median);
        outS += `<line x1="${xmS.toFixed(1)}" y1="${toYs(0.5).toFixed(1)}" x2="${xmS.toFixed(1)}" y2="${baseS}" stroke="#65666f" stroke-width="1" stroke-dasharray="2 2"/>`;
        outS += `<circle cx="${xmS.toFixed(1)}" cy="${toYs(0.5).toFixed(1)}" r="3" fill="#65666f"/>`;
      }

      // Cutoff point (tCut, S(tCut))
      const pxT = toX(xt);
      const pyT = toYs(survT);
      outS += `<line x1="${pad.l}" y1="${pyT.toFixed(1)}" x2="${pxT.toFixed(1)}" y2="${pyT.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outS += `<line x1="${pxT.toFixed(1)}" y1="${baseS}" x2="${pxT.toFixed(1)}" y2="${pyT.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
      outS += `<circle cx="${pxT.toFixed(1)}" cy="${pyT.toFixed(1)}" r="3.8" fill="#cc2446"/>`;
      f1SurvSvg.innerHTML = outS;

      f1Readout.innerHTML =
        `<strong>Exp(λ = ${lam.toFixed(2)})</strong> · Mean = SD = <strong>${mean.toFixed(2)}</strong> · Median = <strong>${median.toFixed(2)}</strong> · ` +
        `<strong>P(T ≤ ${tCut.toFixed(1)}) = ${cdfT.toFixed(4)} (${(cdfT * 100).toFixed(1)}%)</strong> · ` +
        `Survival <strong>S(${tCut.toFixed(1)}) = ${survT.toFixed(4)} (${(survT * 100).toFixed(1)}%)</strong>`;
    }

    [sLam, sT].forEach(el => el.addEventListener('input', renderFig1));
    renderFig1();
  }

  /* Figure 2: Memorylessness Explorer (Original Tail vs. Rescaled Conditional Remaining Wait) */
  const f2OrigSvg = document.getElementById('exp-mem-orig-svg');
  const f2CondSvg = document.getElementById('exp-mem-cond-svg');
  const f2Readout = document.getElementById('exp-mem-readout');
  if (f2OrigSvg && f2CondSvg && f2Readout) {
    const sLam = document.getElementById('mem-lam');
    const sS = document.getElementById('mem-s');
    const vLam = document.getElementById('mem-lam-val');
    const vS = document.getElementById('mem-s-val');

    function renderFig2() {
      const lam = Number(sLam.value);
      const sVal = Number(sS.value);
      vLam.textContent = lam.toFixed(2);
      vS.textContent = sVal.toFixed(1);

      const xMin = 0;
      const xMax = 12;
      const W = 310;
      const H = 212;
      const pad = { l: 42, r: 14, t: 24, b: 36 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const yMax = lam * 1.18;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;
      const baseY = toY(0);

      const origPaths = buildCurvePaths(x => expPdf(x, lam), xMin, xMax, toX, toY, baseY, 180);

      /* Left panel: Original distribution split at elapsed time s */
      let outL = `<defs><clipPath id="exp-f2-orig"><path d="${origPaths.area}"/></clipPath></defs>`;
      outL += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Original Wait T (elapsed s = ${sVal.toFixed(1)})</text>`;
      outL += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      outL += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        outL += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outL += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 3, 6, 9, 12].forEach(t => {
        const px = toX(t);
        outL += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        outL += `<text x="${px.toFixed(1)}" y="${baseY + 15}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });
      outL += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="#65666f">t (total wait)</text>`;

      // Gray past [0, s], crimson surviving tail [s, xMax]
      const xs = Math.min(xMax, sVal);
      outL += `<rect x="${toX(0).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xs) - toX(0)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261a" clip-path="url(#exp-f2-orig)"/>`;
      outL += `<rect x="${toX(xs).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xMax) - toX(xs)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244642" clip-path="url(#exp-f2-orig)"/>`;
      outL += `<path d="${origPaths.line}" fill="none" stroke="#202126" stroke-width="1.8"/>`;
      outL += `<line x1="${toX(xs).toFixed(1)}" y1="${pad.t + 6}" x2="${toX(xs).toFixed(1)}" y2="${baseY}" stroke="#cc2446" stroke-width="1.6" stroke-dasharray="4 3"/>`;
      f2OrigSvg.innerHTML = outL;

      /* Right panel: Conditional remaining wait (T - s | T > s) */
      let outR = `<defs><clipPath id="exp-f2-cond"><path d="${origPaths.area}"/></clipPath></defs>`;
      outR += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#cc2446">Remaining Wait (T − s | T &gt; s)</text>`;
      outR += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      outR += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        outR += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outR += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 3, 6, 9, 12].forEach(u => {
        const px = toX(u);
        outR += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        outR += `<text x="${px.toFixed(1)}" y="${baseY + 15}" text-anchor="middle" font-size="10" fill="#65666f">${u}</text>`;
      });
      outR += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="#65666f">u (additional wait)</text>`;

      outR += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${baseY - pad.t}" fill="#cc24462c" clip-path="url(#exp-f2-cond)"/>`;
      outR += `<path d="${origPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      outR += `<path d="${origPaths.line}" fill="none" stroke="#202126" stroke-width="1.2" stroke-dasharray="4 4"/>`;
      f2CondSvg.innerHTML = outR;

      const survS = expSurv(sVal, lam);
      const survPct = survS * 100;
      const survPctStr = survPct < 0.1 ? `${survPct.toFixed(2)}%` : `${survPct.toFixed(1)}%`;
      const nextTwo = expSurv(2, lam);
      f2Readout.innerHTML =
        `Surviving past s = <strong>${sVal.toFixed(1)}</strong> has probability S(s) = <strong>${survS.toFixed(4)} (${survPctStr})</strong>. ` +
        `Dividing the crimson tail by S(s) restores the <strong>exact</strong> Exp(${lam.toFixed(2)}) curve: ` +
        `P(T &gt; ${(sVal + 2).toFixed(1)} | T &gt; ${sVal.toFixed(1)}) = P(T &gt; 2) = <strong>${nextTwo.toFixed(4)}</strong>, ` +
        `and expected additional wait stays <strong>${(1 / lam).toFixed(2)}</strong>.`;
    }

    [sLam, sS].forEach(el => el.addEventListener('input', renderFig2));
    renderFig2();
  }

  /* Figure 3: Competing Risks (Minimum of Two Independent Exponentials) */
  const f3Svg = document.getElementById('exp-comp-svg');
  const f3Readout = document.getElementById('exp-comp-readout');
  if (f3Svg && f3Readout) {
    const sL1 = document.getElementById('comp-l1');
    const sL2 = document.getElementById('comp-l2');
    const vL1 = document.getElementById('comp-l1-val');
    const vL2 = document.getElementById('comp-l2-val');

    function renderFig3() {
      const l1 = Number(sL1.value);
      const l2 = Number(sL2.value);
      const lTot = l1 + l2;
      vL1.textContent = l1.toFixed(2);
      vL2.textContent = l2.toFixed(2);

      const p1First = l1 / lTot;
      const p2First = l2 / lTot;
      const meanSys = 1 / lTot;
      const medSys = LN2 / lTot;

      const xMin = 0;
      const xMax = 15;
      const W = 600;
      const H = 228;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - y * ph;
      const baseY = toY(0);

      const s1Paths = buildCurvePaths(t => expSurv(t, l1), xMin, xMax, toX, toY, baseY, 180);
      const s2Paths = buildCurvePaths(t => expSurv(t, l2), xMin, xMax, toX, toY, baseY, 180);
      const sMinPaths = buildCurvePaths(t => expSurv(t, lTot), xMin, xMax, toX, toY, baseY, 180);

      let out = `<defs><clipPath id="exp-f3-clip"><path d="${sMinPaths.area}"/></clipPath></defs>`;

      // Legend spaced cleanly across 600px monospace width
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#202126">Cause 1 (λ₁=${l1.toFixed(2)})</text>`;
      out += `<line x1="${pad.l + 170}" y1="11" x2="${pad.l + 186}" y2="11" stroke="#65666f" stroke-width="1.6" stroke-dasharray="2 3"/>`;
      out += `<text x="${pad.l + 191}" y="15" font-size="10" fill="#65666f">Cause 2 (λ₂=${l2.toFixed(2)})</text>`;
      out += `<line x1="${pad.l + 338}" y1="11" x2="${pad.l + 356}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 361}" y="15" font-size="10" font-weight="700" fill="#cc2446">min(T₁, T₂) (λ=${lTot.toFixed(2)})</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.5, 1].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [0, 3, 6, 9, 12, 15].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });

      // Shaded min survival + curves
      out += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${baseY - pad.t}" fill="#cc244622" clip-path="url(#exp-f3-clip)"/>`;
      out += `<path d="${s1Paths.line}" fill="none" stroke="#202126" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      out += `<path d="${s2Paths.line}" fill="none" stroke="#65666f" stroke-width="1.5" stroke-dasharray="2 3"/>`;
      out += `<path d="${sMinPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;

      if (medSys <= xMax) {
        const xm = toX(medSys);
        out += `<line x1="${xm.toFixed(1)}" y1="${toY(0.5).toFixed(1)}" x2="${xm.toFixed(1)}" y2="${baseY}" stroke="#cc2446" stroke-width="1" stroke-dasharray="2 2"/>`;
        out += `<circle cx="${xm.toFixed(1)}" cy="${toY(0.5).toFixed(1)}" r="3.6" fill="#cc2446"/>`;
      }

      f3Svg.innerHTML = out;
      f3Readout.innerHTML =
        `<strong>min(T₁, T₂) ~ Exp(λ₁ + λ₂ = ${lTot.toFixed(2)})</strong> · ` +
        `System mean = <strong>${meanSys.toFixed(2)}</strong> · Median = <strong>${medSys.toFixed(2)}</strong> · ` +
        `Cause 1 first: <strong>${(p1First * 100).toFixed(1)}%</strong> · Cause 2 first: <strong>${(p2First * 100).toFixed(1)}%</strong>`;
    }

    [sL1, sL2].forEach(el => el.addEventListener('input', renderFig3));
    renderFig3();
  }

  /* Figure 4: Clinical Trial Exponential Survival & Hazard Ratio Explorer */
  const f4Svg = document.getElementById('exp-trial-svg');
  const f4Readout = document.getElementById('exp-trial-readout');
  if (f4Svg && f4Readout) {
    const sM0 = document.getElementById('etrial-m0');
    const sHr = document.getElementById('etrial-hr');
    const sT = document.getElementById('etrial-t');
    const vM0 = document.getElementById('etrial-m0-val');
    const vHr = document.getElementById('etrial-hr-val');
    const vT = document.getElementById('etrial-t-val');

    function renderFig4() {
      const m0 = Number(sM0.value);
      const hr = Number(sHr.value);
      const tStar = Number(sT.value);
      vM0.textContent = m0.toFixed(1);
      vHr.textContent = hr.toFixed(2);
      vT.textContent = String(tStar);

      const lam0 = LN2 / m0;
      const lam1 = hr * lam0;
      const m1 = LN2 / lam1;
      const s0T = expSurv(tStar, lam0);
      const s1T = expSurv(tStar, lam1);
      const rmst0 = (1 - s0T) / lam0;
      const rmst1 = (1 - s1T) / lam1;

      const xMin = 0;
      const xMax = 24;
      const W = 600;
      const H = 236;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - y * ph;
      const baseY = toY(0);

      const c0Paths = buildCurvePaths(t => expSurv(t, lam0), xMin, xMax, toX, toY, baseY, 180);
      const c1Paths = buildCurvePaths(t => expSurv(t, lam1), xMin, xMax, toX, toY, baseY, 180);

      // Exact shaded band between S1(t) and S0(t) over [0, tStar] (RMST gain)
      const bandSteps = 100;
      let bandD = '';
      for (let i = 0; i <= bandSteps; i++) {
        const t = (i / bandSteps) * tStar;
        bandD += (i === 0 ? 'M' : ' L') + `${toX(t).toFixed(2)},${toY(expSurv(t, lam1)).toFixed(2)}`;
      }
      for (let i = bandSteps; i >= 0; i--) {
        const t = (i / bandSteps) * tStar;
        bandD += ` L${toX(t).toFixed(2)},${toY(expSurv(t, lam0)).toFixed(2)}`;
      }
      bandD += ' Z';

      let out = '';

      // Evenly spaced monospace legend
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#202126">Control (m₀=${m0.toFixed(1)}m)</text>`;
      out += `<line x1="${pad.l + 178}" y1="11" x2="${pad.l + 194}" y2="11" stroke="#cc2446" stroke-width="2.1"/>`;
      out += `<text x="${pad.l + 199}" y="15" font-size="10" font-weight="700" fill="#cc2446">Drug (HR=${hr.toFixed(2)})</text>`;
      out += `<rect x="${pad.l + 328}" y="6" width="10" height="10" fill="#cc244634"/>`;
      out += `<text x="${pad.l + 342}" y="15" font-size="10" fill="#cc2446">RMST gain to ${tStar}m</text>`;

      // Axes & horizontal grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.25, 0.5, 0.75, 1].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="${v === 0.5 ? '#c7c8d1' : '#e2e2e6'}" ${v === 0.5 ? 'stroke-dasharray="3 3"' : ''}/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [0, 4, 8, 12, 16, 20, 24].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${t}m</text>`;
      });

      // Shaded survival benefit area + survival curves (draw dashed Control on top so HR = 1.00 shows both)
      out += `<path d="${bandD}" fill="#cc24462c"/>`;
      out += `<path d="${c1Paths.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<path d="${c0Paths.line}" fill="none" stroke="#202126" stroke-width="1.5" stroke-dasharray="5 3"/>`;

      // Median markers at S = 0.5
      if (m0 <= xMax) {
        out += `<circle cx="${toX(m0).toFixed(1)}" cy="${toY(0.5).toFixed(1)}" r="3.2" fill="#202126"/>`;
      }
      if (m1 <= xMax) {
        out += `<circle cx="${toX(m1).toFixed(1)}" cy="${toY(0.5).toFixed(1)}" r="3.5" fill="#cc2446"/>`;
      } else {
        out += `<text x="${W - pad.r - 4}" y="${(toY(0.5) - 6).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#cc2446">m₁ = ${m1.toFixed(1)}m →</text>`;
      }

      // Landmark time vertical line & points
      const pxL = toX(tStar);
      out += `<line x1="${pxL.toFixed(1)}" y1="${pad.t}" x2="${pxL.toFixed(1)}" y2="${baseY}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      out += `<circle cx="${pxL.toFixed(1)}" cy="${toY(s1T).toFixed(1)}" r="3.8" fill="#cc2446"/>`;
      out += `<circle cx="${pxL.toFixed(1)}" cy="${toY(s0T).toFixed(1)}" r="3.2" fill="#202126"/>`;

      f4Svg.innerHTML = out;
      f4Readout.innerHTML =
        `Rates: λ₀ = <strong>${lam0.toFixed(4)}/mo</strong>, λ₁ = <strong>${lam1.toFixed(4)}/mo</strong> · ` +
        `Median PFS: Control <strong>${m0.toFixed(2)} mo</strong> vs. Drug <strong>${m1.toFixed(2)} mo</strong> (+${(m1 - m0).toFixed(2)} mo) · ` +
        `${tStar}-mo PFS: <strong>${(s0T * 100).toFixed(1)}%</strong> vs. <strong>${(s1T * 100).toFixed(1)}%</strong> (+${((s1T - s0T) * 100).toFixed(1)} pp) · ` +
        `RMST(${tStar}m) gain: <strong>+${(rmst1 - rmst0).toFixed(2)} mo</strong>`;
    }

    [sM0, sHr, sT].forEach(el => el.addEventListener('input', renderFig4));
    renderFig4();
  }
})();
