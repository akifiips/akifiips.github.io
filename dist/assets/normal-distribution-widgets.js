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

  function invNormal(p) {
    let lo = -8;
    let hi = 8;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (lo + hi);
      if (normalCdf(mid) < p) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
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

  function fmtSigned(v) {
    return v < 0 ? `−${Math.abs(v)}` : String(v);
  }

  /* Figure 1: Interactive Normal PDF and CDF Explorer */
  const f1PdfSvg = document.getElementById('norm-pdf-svg');
  const f1CdfSvg = document.getElementById('norm-cdf-svg');
  const f1Readout = document.getElementById('norm-pdf-readout');
  if (f1PdfSvg && f1CdfSvg && f1Readout) {
    const sMu = document.getElementById('norm-mu');
    const sSd = document.getElementById('norm-sd');
    const sA = document.getElementById('norm-a');
    const sB = document.getElementById('norm-b');
    const vMu = document.getElementById('norm-mu-val');
    const vSd = document.getElementById('norm-sd-val');
    const vA = document.getElementById('norm-a-val');
    const vB = document.getElementById('norm-b-val');

    function renderFig1(source) {
      const mu = Number(sMu.value);
      const sd = Number(sSd.value);
      let a = Number(sA.value);
      let b = Number(sB.value);
      if (a > b) {
        if (source === sA) {
          b = a;
          sB.value = String(b);
        } else {
          a = b;
          sA.value = String(a);
        }
      }
      vMu.textContent = mu.toFixed(1);
      vSd.textContent = sd.toFixed(1);
      vA.textContent = a.toFixed(1);
      vB.textContent = b.toFixed(1);

      const xMin = -8;
      const xMax = 8;
      const W = 310;
      const H = 205;
      const pad = { l: 38, r: 14, t: 24, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;

      /* Left panel: PDF */
      const yMaxPdf = Math.max(0.45, normalPdf(mu, mu, sd) * 1.15);
      const toYp = y => H - pad.b - (y / yMaxPdf) * ph;
      const baseP = toYp(0);
      const pdfPaths = buildCurvePaths(x => normalPdf(x, mu, sd), xMin, xMax, toX, toYp, baseP, 180);

      let outP = `<defs><clipPath id="norm-f1-clip"><path d="${pdfPaths.area}"/></clipPath></defs>`;
      outP += `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(x)</text>`;
      outP += `<line x1="${pad.l}" y1="${baseP}" x2="${W - pad.r}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;
      outP += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseP}" stroke="#202126" stroke-width="1.1"/>`;

      [0, yMaxPdf * 0.5, yMaxPdf].forEach(v => {
        const py = toYp(v);
        outP += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outP += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      [-8, -4, 0, 4, 8].forEach(t => {
        const px = toX(t);
        outP += `<line x1="${px.toFixed(1)}" y1="${baseP}" x2="${px.toFixed(1)}" y2="${baseP + 4}" stroke="#202126" stroke-width="1"/>`;
        outP += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      const xa = Math.max(xMin, Math.min(xMax, a));
      const xb = Math.max(xMin, Math.min(xMax, b));
      outP += `<rect x="${toX(xa).toFixed(2)}" y="${pad.t}" width="${Math.max(0, toX(xb) - toX(xa)).toFixed(2)}" height="${(baseP - pad.t).toFixed(2)}" fill="#cc244638" clip-path="url(#norm-f1-clip)"/>`;

      // Inflection points mu +/- sd
      [mu - sd, mu + sd].forEach(ip => {
        if (ip >= xMin && ip <= xMax) {
          outP += `<line x1="${toX(ip).toFixed(1)}" y1="${baseP}" x2="${toX(ip).toFixed(1)}" y2="${toYp(normalPdf(ip, mu, sd)).toFixed(1)}" stroke="#65666f" stroke-width="1" stroke-dasharray="2 2"/>`;
        }
      });

      // Mean line
      if (mu >= xMin && mu <= xMax) {
        outP += `<line x1="${toX(mu).toFixed(1)}" y1="${baseP}" x2="${toX(mu).toFixed(1)}" y2="${toYp(normalPdf(mu, mu, sd)).toFixed(1)}" stroke="#202126" stroke-width="1.1" stroke-dasharray="4 3"/>`;
      }

      outP += `<path d="${pdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;
      outP += `<line x1="${toX(xa).toFixed(1)}" y1="${baseP}" x2="${toX(xa).toFixed(1)}" y2="${toYp(normalPdf(xa, mu, sd)).toFixed(1)}" stroke="#cc2446" stroke-width="1.6"/>`;
      outP += `<line x1="${toX(xb).toFixed(1)}" y1="${baseP}" x2="${toX(xb).toFixed(1)}" y2="${toYp(normalPdf(xb, mu, sd)).toFixed(1)}" stroke="#cc2446" stroke-width="1.6"/>`;
      f1PdfSvg.innerHTML = outP;

      /* Right panel: CDF */
      const toYc = y => H - pad.b - y * ph;
      const baseC = toYc(0);
      const cdfPaths = buildCurvePaths(x => normalCdf(x, mu, sd), xMin, xMax, toX, toYc, baseC, 160);
      const Fa = normalCdf(a, mu, sd);
      const Fb = normalCdf(b, mu, sd);
      const probInterval = Fb - Fa;

      let outC = `<text x="${(W / 2).toFixed(1)}" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">CDF: F(x) = P(X ≤ x)</text>`;
      outC += `<line x1="${pad.l}" y1="${baseC}" x2="${W - pad.r}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;
      outC += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseC}" stroke="#202126" stroke-width="1.1"/>`;

      [0, 0.5, 1].forEach(v => {
        const py = toYc(v);
        outC += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        outC += `<text x="${pad.l - 5}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      [-8, -4, 0, 4, 8].forEach(t => {
        const px = toX(t);
        outC += `<line x1="${px.toFixed(1)}" y1="${baseC}" x2="${px.toFixed(1)}" y2="${baseC + 4}" stroke="#202126" stroke-width="1"/>`;
        outC += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      // Vertical probability difference bar along y-axis
      outC += `<line x1="${pad.l + 3}" y1="${toYc(Fa).toFixed(1)}" x2="${pad.l + 3}" y2="${toYc(Fb).toFixed(1)}" stroke="#cc2446" stroke-width="3.2"/>`;
      outC += `<path d="${cdfPaths.line}" fill="none" stroke="#202126" stroke-width="1.9"/>`;

      [
        { x: xa, y: Fa },
        { x: xb, y: Fb }
      ].forEach(pt => {
        const px = toX(pt.x);
        const py = toYc(pt.y);
        outC += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
        outC += `<line x1="${px.toFixed(1)}" y1="${baseC}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;
        outC += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.6" fill="#cc2446"/>`;
      });
      f1CdfSvg.innerHTML = outC;

      const peak = normalPdf(mu, mu, sd);
      f1Readout.innerHTML =
        `<strong>N(μ = ${mu.toFixed(1)}, σ² = ${(sd * sd).toFixed(2)})</strong> · ` +
        `<strong>P(${a.toFixed(1)} ≤ X ≤ ${b.toFixed(1)}) = ${probInterval.toFixed(4)} (${(probInterval * 100).toFixed(1)}%)</strong> · ` +
        `Left tail P(X ≤ ${a.toFixed(1)}) = <strong>${Fa.toFixed(4)}</strong> · ` +
        `Right tail P(X &gt; ${b.toFixed(1)}) = <strong>${(1 - Fb).toFixed(4)}</strong> · ` +
        `Peak f(μ) = <strong>${peak.toFixed(3)}</strong>`;
    }

    [sMu, sSd, sA, sB].forEach(el => el.addEventListener('input', () => renderFig1(el)));
    renderFig1(null);
  }

  /* Figure 2: Standardization and the 68-95-99.7 Rule Explorer */
  const f2Svg = document.getElementById('norm-emp-svg');
  const f2Readout = document.getElementById('norm-emp-readout');
  if (f2Svg && f2Readout) {
    const sZ = document.getElementById('emp-z');
    const vZ = document.getElementById('emp-z-val');
    const presetBtns = document.querySelectorAll('#widget-emp [data-emp-z]');
    const scaleBtns = document.querySelectorAll('#widget-emp [data-emp-scale]');
    let scaleMode = 'z';

    function renderFig2() {
      const z = Number(sZ.value);
      vZ.textContent = z.toFixed(2);

      presetBtns.forEach(btn => {
        const isMatch = Math.abs(Number(btn.dataset.empZ) - z) < 0.015;
        btn.classList.toggle('active', isMatch);
        btn.setAttribute('aria-pressed', String(isMatch));
      });

      const W = 600;
      const H = 236;
      const pad = { l: 42, r: 18, t: 30, b: 44 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const xMin = -3.8;
      const xMax = 3.8;
      const yMax = 0.45;
      const toX = v => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;
      const baseY = toY(0);

      const paths = buildCurvePaths(t => normalPdf(t, 0, 1), xMin, xMax, toX, toY, baseY, 200);
      const central = normalCdf(z) - normalCdf(-z);
      const oneTail = normalCdf(-z);

      let out = `<defs><clipPath id="norm-f2-clip"><path d="${paths.area}"/></clipPath></defs>`;

      // Compact legend
      out += `<rect x="${pad.l + 6}" y="7" width="10" height="10" fill="#cc244640" stroke="#cc2446" stroke-width="0.8"/>`;
      out += `<text x="${pad.l + 20}" y="16" font-size="10" fill="#202126">Central interval: ${(central * 100).toFixed(2)}%</text>`;
      out += `<rect x="${pad.l + 215}" y="7" width="10" height="10" fill="#20212624"/>`;
      out += `<text x="${pad.l + 229}" y="16" font-size="10" fill="#65666f">Each outer tail: ${(oneTail * 100).toFixed(2)}%</text>`;

      // Axes & horizontal grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, 0.2, 0.4].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="#65666f">${v.toFixed(1)}</text>`;
      });

      // Shaded regions via clipPath
      out += `<rect x="${toX(xMin).toFixed(2)}" y="${pad.t}" width="${(toX(-z) - toX(xMin)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261e" clip-path="url(#norm-f2-clip)"/>`;
      out += `<rect x="${toX(-z).toFixed(2)}" y="${pad.t}" width="${(toX(z) - toX(-z)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244638" clip-path="url(#norm-f2-clip)"/>`;
      out += `<rect x="${toX(z).toFixed(2)}" y="${pad.t}" width="${(toX(xMax) - toX(z)).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261e" clip-path="url(#norm-f2-clip)"/>`;

      // Curve and vertical cutoffs
      out += `<path d="${paths.line}" fill="none" stroke="#202126" stroke-width="2"/>`;
      out += `<line x1="${toX(0).toFixed(1)}" y1="${baseY}" x2="${toX(0).toFixed(1)}" y2="${toY(normalPdf(0)).toFixed(1)}" stroke="#65666f" stroke-width="1" stroke-dasharray="3 3"/>`;
      [-z, z].forEach(c => {
        const cx = toX(c);
        out += `<line x1="${cx.toFixed(1)}" y1="${baseY}" x2="${cx.toFixed(1)}" y2="${toY(normalPdf(c)).toFixed(1)}" stroke="#cc2446" stroke-width="1.7"/>`;
      });

      // Central percentage badge (move above peak when band is narrow to avoid colliding with cutoff lines)
      const bandWidthPx = toX(z) - toX(-z);
      const badgeY = bandWidthPx < 66 ? toY(normalPdf(0)) - 7 : baseY - ph * 0.34;
      out += `<text x="${toX(0).toFixed(1)}" y="${badgeY.toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#cc2446">${(central * 100).toFixed(2)}%</text>`;

      // Ticks: Z scale and optionally SBP (mu=120, sd=15 mmHg)
      [-3, -2, -1, 0, 1, 2, 3].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        if (scaleMode === 'z') {
          const topLbl = t === 0 ? 'μ' : `${t > 0 ? '+' : '−'}${Math.abs(t)}σ`;
          out += `<text x="${px.toFixed(1)}" y="${baseY + 17}" text-anchor="middle" font-size="10.5" fill="#202126">${topLbl}</text>`;
          out += `<text x="${px.toFixed(1)}" y="${baseY + 31}" text-anchor="middle" font-size="9.5" fill="#65666f">z = ${fmtSigned(t)}</text>`;
        } else {
          const sbp = 120 + t * 15;
          out += `<text x="${px.toFixed(1)}" y="${baseY + 17}" text-anchor="middle" font-size="10.5" fill="#202126">${sbp}</text>`;
          out += `<text x="${px.toFixed(1)}" y="${baseY + 31}" text-anchor="middle" font-size="9.5" fill="#65666f">z = ${fmtSigned(t)}</text>`;
        }
      });
      if (scaleMode === 'sbp') {
        out += `<text x="${W - pad.r}" y="${baseY + 17}" text-anchor="end" font-size="9.5" fill="#65666f">mmHg</text>`;
      }

      f2Svg.innerHTML = out;

      if (scaleMode === 'z') {
        f2Readout.innerHTML =
          `<strong>P(−${z.toFixed(2)} ≤ Z ≤ ${z.toFixed(2)}) = ${central.toFixed(4)} (${(central * 100).toFixed(2)}%)</strong> · ` +
          `Lower tail Φ(−${z.toFixed(2)}) = <strong>${oneTail.toFixed(4)}</strong> · ` +
          `Upper tail 1 − Φ(${z.toFixed(2)}) = <strong>${oneTail.toFixed(4)}</strong> · ` +
          `Cumulative Φ(${z.toFixed(2)}) = <strong>${(1 - oneTail).toFixed(4)}</strong>`;
      } else {
        const loSbp = 120 - z * 15;
        const hiSbp = 120 + z * 15;
        f2Readout.innerHTML =
          `SBP ~ N(120, 15²): <strong>[${loSbp.toFixed(1)}, ${hiSbp.toFixed(1)}] mmHg</strong> maps to <strong>[−${z.toFixed(2)}, +${z.toFixed(2)}]</strong> · ` +
          `Central probability = <strong>${(central * 100).toFixed(2)}%</strong> · Each tail = <strong>${(oneTail * 100).toFixed(2)}%</strong>`;
      }
    }

    sZ.addEventListener('input', renderFig2);
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sZ.value = btn.dataset.empZ;
        renderFig2();
      });
    });
    scaleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        scaleMode = btn.dataset.empScale;
        scaleBtns.forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderFig2();
      });
    });
    renderFig2();
  }

  /* Figure 3: Sum and Difference of Two Independent Normals */
  const f3Svg = document.getElementById('norm-comb-svg');
  const f3Readout = document.getElementById('norm-comb-readout');
  if (f3Svg && f3Readout) {
    const sM1 = document.getElementById('comb-m1');
    const sS1 = document.getElementById('comb-s1');
    const sM2 = document.getElementById('comb-m2');
    const sS2 = document.getElementById('comb-s2');
    const vM1 = document.getElementById('comb-m1-val');
    const vS1 = document.getElementById('comb-s1-val');
    const vM2 = document.getElementById('comb-m2-val');
    const vS2 = document.getElementById('comb-s2-val');
    const opBtns = document.querySelectorAll('#widget-comb [data-comb-op]');
    let op = 'sum';

    function renderFig3() {
      const m1 = Number(sM1.value);
      const sd1 = Number(sS1.value);
      const m2 = Number(sM2.value);
      const sd2 = Number(sS2.value);
      vM1.textContent = m1.toFixed(0);
      vS1.textContent = sd1.toFixed(1);
      vM2.textContent = m2.toFixed(0);
      vS2.textContent = sd2.toFixed(1);

      const mC = op === 'sum' ? m1 + m2 : m1 - m2;
      const varC = sd1 * sd1 + sd2 * sd2;
      const sdC = Math.sqrt(varC);
      const labelC = op === 'sum' ? 'X + Y' : 'X − Y';

      const xMin = Math.min(m1 - 3.6 * sd1, m2 - 3.6 * sd2, mC - 3.6 * sdC);
      const xMax = Math.max(m1 + 3.6 * sd1, m2 + 3.6 * sd2, mC + 3.6 * sdC);
      const yMax = Math.max(normalPdf(m1, m1, sd1), normalPdf(m2, m2, sd2), normalPdf(mC, mC, sdC)) * 1.18;

      const W = 600;
      const H = 230;
      const pad = { l: 46, r: 16, t: 28, b: 32 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;
      const baseY = toY(0);

      const p1 = buildCurvePaths(x => normalPdf(x, m1, sd1), xMin, xMax, toX, toY, baseY, 180);
      const p2 = buildCurvePaths(x => normalPdf(x, m2, sd2), xMin, xMax, toX, toY, baseY, 180);
      const pC = buildCurvePaths(x => normalPdf(x, mC, sdC), xMin, xMax, toX, toY, baseY, 180);

      let out = `<defs><clipPath id="norm-f3-clip"><path d="${pC.area}"/></clipPath></defs>`;

      // Legend (well-spaced across 600px monospace width)
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#202126">X ~ N(${fmtSigned(m1)}, ${sd1.toFixed(1)}²)</text>`;
      out += `<line x1="${pad.l + 158}" y1="11" x2="${pad.l + 174}" y2="11" stroke="#65666f" stroke-width="1.6" stroke-dasharray="2 3"/>`;
      out += `<text x="${pad.l + 179}" y="15" font-size="10" fill="#65666f">Y ~ N(${fmtSigned(m2)}, ${sd2.toFixed(1)}²)</text>`;
      out += `<line x1="${pad.l + 312}" y1="11" x2="${pad.l + 330}" y2="11" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<text x="${pad.l + 335}" y="15" font-size="10" font-weight="700" fill="#cc2446">${labelC} ~ N(${fmtSigned(mC)}, ${sdC.toFixed(2)}²)</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      const ticks = niceTicks(xMin, xMax, 7);
      ticks.forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      // Shaded combined curve + strokes
      out += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${baseY - pad.t}" fill="#cc244622" clip-path="url(#norm-f3-clip)"/>`;
      out += `<path d="${p1.line}" fill="none" stroke="#202126" stroke-width="1.5" stroke-dasharray="5 3"/>`;
      out += `<path d="${p2.line}" fill="none" stroke="#65666f" stroke-width="1.5" stroke-dasharray="2 3"/>`;
      out += `<path d="${pC.line}" fill="none" stroke="#cc2446" stroke-width="2.2"/>`;
      out += `<line x1="${toX(mC).toFixed(1)}" y1="${baseY}" x2="${toX(mC).toFixed(1)}" y2="${toY(normalPdf(mC, mC, sdC)).toFixed(1)}" stroke="#cc2446" stroke-width="1.1" stroke-dasharray="3 3"/>`;

      f3Svg.innerHTML = out;
      f3Readout.innerHTML =
        `<strong>${labelC} ~ N(μ = ${mC.toFixed(1)}, σ² = ${varC.toFixed(2)})</strong> · ` +
        `SD(${labelC}) = √(${sd1.toFixed(1)}² + ${sd2.toFixed(1)}²) = <strong>${sdC.toFixed(2)}</strong> ` +
        `(always wider than both σ₁ = ${sd1.toFixed(1)} and σ₂ = ${sd2.toFixed(1)}, and strictly less than σ₁ + σ₂ = ${(sd1 + sd2).toFixed(1)}).`;
    }

    [sM1, sS1, sM2, sS2].forEach(el => el.addEventListener('input', renderFig3));
    opBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        op = btn.dataset.combOp;
        opBtns.forEach(b => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderFig3();
      });
    });
    renderFig3();
  }

  /* Figure 4: Clinical Trial Null vs. Alternative Normal Explorer */
  const f4Svg = document.getElementById('norm-trial-svg');
  const f4Readout = document.getElementById('norm-trial-readout');
  if (f4Svg && f4Readout) {
    const sN = document.getElementById('trial-n');
    const sDelta = document.getElementById('trial-delta');
    const sSd = document.getElementById('trial-sd');
    const vN = document.getElementById('trial-n-val');
    const vDelta = document.getElementById('trial-delta-val');
    const vSd = document.getElementById('trial-sd-val');
    const alphaBtns = document.querySelectorAll('#widget-trial [data-trial-alpha]');
    let alpha = 0.05;

    function renderFig4() {
      const n = Number(sN.value);
      const delta = Number(sDelta.value);
      const sd = Number(sSd.value);
      vN.textContent = String(n);
      vDelta.textContent = delta.toFixed(1);
      vSd.textContent = sd.toFixed(0);

      const se = Math.sqrt((2 * sd * sd) / n);
      const zCrit = invNormal(1 - alpha / 2);
      const critNeg = -zCrit * se;
      const critPos = zCrit * se;

      // Directional efficacy power: probability of observing beneficial reduction beyond lower two-sided cutoff
      const powerEff = normalCdf(critNeg, delta, se);

      const z80 = invNormal(0.80);
      const z90 = invNormal(0.90);
      const n80 = Math.ceil((2 * sd * sd * Math.pow(zCrit + z80, 2)) / (delta * delta));
      const n90 = Math.ceil((2 * sd * sd * Math.pow(zCrit + z90, 2)) / (delta * delta));

      const xMin = Math.min(-4 * se, delta - 3.6 * se);
      const xMax = Math.max(4 * se, delta + 3.6 * se);
      const yMax = normalPdf(0, 0, se) * 1.18;

      const W = 600;
      const H = 236;
      const pad = { l: 46, r: 16, t: 28, b: 34 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;
      const baseY = toY(0);

      const nullPaths = buildCurvePaths(x => normalPdf(x, 0, se), xMin, xMax, toX, toY, baseY, 190);
      const altPaths = buildCurvePaths(x => normalPdf(x, delta, se), xMin, xMax, toX, toY, baseY, 190);

      let out = `<defs>`;
      out += `<clipPath id="norm-f4-null"><path d="${nullPaths.area}"/></clipPath>`;
      out += `<clipPath id="norm-f4-alt"><path d="${altPaths.area}"/></clipPath>`;
      out += `</defs>`;

      // Compact, evenly spaced legend for monospace font
      out += `<line x1="${pad.l + 4}" y1="11" x2="${pad.l + 20}" y2="11" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<text x="${pad.l + 25}" y="15" font-size="10" fill="#202126">H₀ (Δ=0)</text>`;
      out += `<line x1="${pad.l + 114}" y1="11" x2="${pad.l + 130}" y2="11" stroke="#cc2446" stroke-width="2.1"/>`;
      out += `<text x="${pad.l + 135}" y="15" font-size="10" font-weight="700" fill="#cc2446">H₁ (Δ=${delta.toFixed(1)})</text>`;
      out += `<rect x="${pad.l + 266}" y="6" width="10" height="10" fill="#cc244638"/>`;
      out += `<text x="${pad.l + 280}" y="15" font-size="10" fill="#cc2446">Power (${(powerEff * 100).toFixed(1)}%)</text>`;
      out += `<rect x="${pad.l + 412}" y="6" width="10" height="10" fill="#20212630"/>`;
      out += `<text x="${pad.l + 426}" y="15" font-size="10" fill="#65666f">α/2 (${((alpha / 2) * 100).toFixed(1)}%)</text>`;

      // Axes & grid
      out += `<line x1="${pad.l}" y1="${baseY}" x2="${W - pad.r}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${baseY}" stroke="#202126" stroke-width="1.1"/>`;
      [0, yMax * 0.5, yMax].forEach(v => {
        const py = toY(v);
        out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#e2e2e6"/>`;
        out += `<text x="${pad.l - 6}" y="${(py + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#65666f">${v.toFixed(2)}</text>`;
      });

      const ticks = niceTicks(xMin, xMax, 7);
      ticks.forEach(t => {
        const px = toX(t);
        out += `<line x1="${px.toFixed(1)}" y1="${baseY}" x2="${px.toFixed(1)}" y2="${baseY + 4}" stroke="#202126" stroke-width="1"/>`;
        out += `<text x="${px.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#65666f">${fmtSigned(t)}</text>`;
      });

      // Shade directional Power under Alternative (x <= critNeg) and lower-tail Type I error under Null (x <= critNeg)
      const xCritPx = toX(critNeg);
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xCritPx - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#cc244634" clip-path="url(#norm-f4-alt)"/>`;
      out += `<rect x="${pad.l}" y="${pad.t}" width="${Math.max(0, xCritPx - pad.l).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021262c" clip-path="url(#norm-f4-null)"/>`;

      // Faint upper two-sided boundary marker (+critPos) to illustrate two-sided α/2 split
      if (critPos <= xMax) {
        const xPosPx = toX(critPos);
        out += `<rect x="${xPosPx.toFixed(2)}" y="${pad.t}" width="${Math.max(0, W - pad.r - xPosPx).toFixed(2)}" height="${(baseY - pad.t).toFixed(2)}" fill="#2021261a" clip-path="url(#norm-f4-null)"/>`;
        out += `<line x1="${xPosPx.toFixed(1)}" y1="${pad.t}" x2="${xPosPx.toFixed(1)}" y2="${baseY}" stroke="#b5b5bd" stroke-width="1" stroke-dasharray="3 3"/>`;
      }

      // Curves
      out += `<path d="${nullPaths.line}" fill="none" stroke="#202126" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      out += `<path d="${altPaths.line}" fill="none" stroke="#cc2446" stroke-width="2.1"/>`;

      // Primary efficacy rejection line
      out += `<line x1="${xCritPx.toFixed(1)}" y1="${pad.t}" x2="${xCritPx.toFixed(1)}" y2="${baseY}" stroke="#202126" stroke-width="1.5"/>`;
      const labelAnchor = xCritPx < pad.l + 95 ? 'start' : 'end';
      const labelShift = labelAnchor === 'start' ? 5 : -5;
      out += `<text x="${(xCritPx + labelShift).toFixed(1)}" y="${pad.t + 12}" text-anchor="${labelAnchor}" font-size="9.5" font-weight="700" fill="#202126">Cutoff ${critNeg.toFixed(2)}</text>`;

      f4Svg.innerHTML = out;
      f4Readout.innerHTML =
        `<strong>SE = ${se.toFixed(2)} mmHg</strong> · Efficacy cutoff: <strong>Δ̂ &lt; ${critNeg.toFixed(2)} mmHg</strong> (two-sided α = ${alpha.toFixed(2)}) · ` +
        `<strong>Power = ${(powerEff * 100).toFixed(1)}%</strong> · ` +
        `Required n/arm for 80% power: <strong>${n80}</strong> (90% power: <strong>${n90}</strong>)`;
    }

    [sN, sDelta, sSd].forEach(el => el.addEventListener('input', renderFig4));
    alphaBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        alpha = Number(btn.dataset.trialAlpha);
        alphaBtns.forEach(b => {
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
