(() => {
  'use strict';

  /* Figure 1: Interactive Discrete Uniform Explorer */
  const duSvg = document.getElementById('du-svg');
  const duReadout = document.getElementById('du-readout');
  if (duSvg && duReadout) {
    const sA = document.getElementById('du-a');
    const sB = document.getElementById('du-b');
    const sK = document.getElementById('du-k');
    const vA = document.getElementById('du-a-val');
    const vB = document.getElementById('du-b-val');
    const vK = document.getElementById('du-k-val');

    function renderDu() {
      let a = Number(sA.value);
      let b = Number(sB.value);
      if (b <= a) { b = a + 1; sB.value = String(b); }
      sK.min = String(a);
      sK.max = String(b);
      let k = Math.max(a, Math.min(b, Number(sK.value)));
      sK.value = String(k);
      vA.textContent = String(a);
      vB.textContent = String(b);
      vK.textContent = String(k);

      const n = b - a + 1;
      const p = 1 / n;
      const mean = (a + b) / 2;
      const variance = (n * n - 1) / 12;
      const cdf = (k - a + 1) / n;

      const W = 600, H = 210, pad = { l: 46, r: 16, t: 20, b: 32 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const maxY = Math.max(0.35, p * 1.35);
      const step = pw / n;
      const barW = Math.min(34, step * 0.68);

      let out = `<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.1"/>`;
      [0, p, maxY].forEach((val, idx) => {
        const y = H - pad.b - (val / maxY) * ph;
        out += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="${idx === 1 ? '#cc244644' : '#e2e2e6'}" stroke-dasharray="${idx === 1 ? '4 3' : ''}"/>`;
        out += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="10" fill="${idx === 1 ? '#cc2446' : '#65666f'}">${val.toFixed(2)}</text>`;
      });

      for (let x = a; x <= b; x++) {
        const idx = x - a;
        const cx = pad.l + (idx + 0.5) * step;
        const bh = (p / maxY) * ph;
        const inCdf = x <= k;
        out += `<rect x="${(cx - barW / 2).toFixed(1)}" y="${(H - pad.b - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${inCdf ? '#cc2446' : '#20212628'}"/>`;
        out += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10" fill="${x === k ? '#cc2446' : '#65666f'}" font-weight="${x === k ? '700' : '400'}">${x}</text>`;
      }

      duSvg.innerHTML = out;
      duReadout.innerHTML =
        `<strong>Discrete Uniform(${a}, ${b})</strong> (n = ${n}): &nbsp;Each bar = <strong>1/${n} = ${p.toFixed(4)}</strong> · ` +
        `<strong>P(X ≤ ${k}) = ${k - a + 1}/${n} = ${cdf.toFixed(3)}</strong> · ` +
        `Mean = <strong>${mean.toFixed(2)}</strong>, SD = <strong>${Math.sqrt(variance).toFixed(2)}</strong>`;
    }

    [sA, sB, sK].forEach(el => el.addEventListener('input', renderDu));
    renderDu();
  }

  /* Figure 2: Interactive Continuous Uniform PDF & CDF Explorer */
  const cuPdf = document.getElementById('cu-pdf-svg');
  const cuCdf = document.getElementById('cu-cdf-svg');
  const cuReadout = document.getElementById('cu-readout');
  if (cuPdf && cuCdf && cuReadout) {
    const sA = document.getElementById('cu-a');
    const sB = document.getElementById('cu-b');
    const sC = document.getElementById('cu-c');
    const sD = document.getElementById('cu-d');
    const vA = document.getElementById('cu-a-val');
    const vB = document.getElementById('cu-b-val');
    const vC = document.getElementById('cu-c-val');
    const vD = document.getElementById('cu-d-val');

    function renderCu() {
      let a = Number(sA.value);
      let b = Number(sB.value);
      if (b <= a + 0.5) { b = a + 0.5; sB.value = b.toFixed(1); }
      sC.min = a.toFixed(1); sC.max = b.toFixed(1);
      sD.min = a.toFixed(1); sD.max = b.toFixed(1);
      let c = Math.max(a, Math.min(b, Number(sC.value)));
      let d = Math.max(a, Math.min(b, Number(sD.value)));
      sC.value = c.toFixed(1); sD.value = d.toFixed(1);
      if (c > d) { const tmp = c; c = d; d = tmp; }

      vA.textContent = a.toFixed(1);
      vB.textContent = b.toFixed(1);
      vC.textContent = Number(sC.value).toFixed(1);
      vD.textContent = Number(sD.value).toFixed(1);

      const width = b - a;
      const dens = 1 / width;
      const prob = (d - c) / width;
      const mean = (a + b) / 2;
      const sd = width / Math.sqrt(12);

      const W = 290, H = 175, pad = { l: 36, r: 14, t: 24, b: 28 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xMin = -0.5, xMax = 10.5;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;

      // Left: PDF
      const yMaxPdf = Math.max(1.1, dens * 1.25);
      const toYp = y => H - pad.b - (y / yMaxPdf) * ph;
      const hRect = toYp(0) - toYp(dens);

      cuPdf.innerHTML = `
        <text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">PDF: f(x) = ${dens.toFixed(2)}</text>
        <line x1="${pad.l}" y1="${toYp(0)}" x2="${W - pad.r}" y2="${toYp(0)}" stroke="#202126" stroke-width="1.1"/>
        <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${toYp(0)}" stroke="#202126" stroke-width="1.1"/>
        <text x="${pad.l - 5}" y="${toYp(dens) + 3}" text-anchor="end" font-size="9" fill="#cc2446">${dens.toFixed(2)}</text>
        <text x="${pad.l - 5}" y="${toYp(0) + 3}" text-anchor="end" font-size="9" fill="#65666f">0</text>
        <rect x="${toX(a)}" y="${toYp(dens)}" width="${toX(b) - toX(a)}" height="${hRect}" fill="#20212614" stroke="#202126" stroke-width="1.6"/>
        <rect x="${toX(c)}" y="${toYp(dens)}" width="${Math.max(1, toX(d) - toX(c))}" height="${hRect}" fill="#cc244638" stroke="#cc2446" stroke-width="1.4"/>
        <text x="${toX(a)}" y="${H - 10}" text-anchor="middle" font-size="9" fill="#65666f">${a.toFixed(1)}</text>
        <text x="${toX(b)}" y="${H - 10}" text-anchor="middle" font-size="9" fill="#65666f">${b.toFixed(1)}</text>
      `;

      // Right: CDF ramp
      const toYc = y => H - pad.b - y * ph;
      const fc = (c - a) / width;
      const fd = (d - a) / width;
      cuCdf.innerHTML = `
        <text x="${W / 2}" y="14" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">CDF: F(x)</text>
        <line x1="${pad.l}" y1="${toYc(0)}" x2="${W - pad.r}" y2="${toYc(0)}" stroke="#202126" stroke-width="1.1"/>
        <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${toYc(0)}" stroke="#202126" stroke-width="1.1"/>
        <line x1="${pad.l}" y1="${toYc(1)}" x2="${W - pad.r}" y2="${toYc(1)}" stroke="#e2e2e6" stroke-dasharray="3 3"/>
        <text x="${pad.l - 5}" y="${toYc(1) + 3}" text-anchor="end" font-size="9" fill="#65666f">1.0</text>
        <text x="${pad.l - 5}" y="${toYc(0) + 3}" text-anchor="end" font-size="9" fill="#65666f">0.0</text>
        <polyline points="${toX(xMin)},${toYc(0)} ${toX(a)},${toYc(0)} ${toX(b)},${toYc(1)} ${toX(xMax)},${toYc(1)}" fill="none" stroke="#202126" stroke-width="1.8"/>
        <line x1="${toX(c)}" y1="${toYc(fc)}" x2="${toX(d)}" y2="${toYc(fd)}" stroke="#cc2446" stroke-width="3"/>
        <circle cx="${toX(c)}" cy="${toYc(fc)}" r="3.5" fill="#cc2446"/>
        <circle cx="${toX(d)}" cy="${toYc(fd)}" r="3.5" fill="#cc2446"/>
        <text x="${toX(a)}" y="${H - 10}" text-anchor="middle" font-size="9" fill="#65666f">${a.toFixed(1)}</text>
        <text x="${toX(b)}" y="${H - 10}" text-anchor="middle" font-size="9" fill="#65666f">${b.toFixed(1)}</text>
      `;

      cuReadout.innerHTML =
        `<strong>Uniform(${a.toFixed(1)}, ${b.toFixed(1)})</strong>: Density <strong>f(x) = ${dens.toFixed(3)}</strong> · ` +
        `<strong>P(${c.toFixed(1)} ≤ X ≤ ${d.toFixed(1)}) = (${d.toFixed(1)} − ${c.toFixed(1)}) / ${width.toFixed(1)} = ${(prob * 100).toFixed(1)}%</strong> · ` +
        `Mean = <strong>${mean.toFixed(2)}</strong>, SD = <strong>${sd.toFixed(2)}</strong>`;
    }

    [sA, sB, sC, sD].forEach(el => el.addEventListener('input', renderCu));
    renderCu();
  }

  /* Figure 3: Clinical Trial Accrual & Follow-Up Explorer */
  const accSvg = document.getElementById('acc-svg');
  const accReadout = document.getElementById('acc-readout');
  if (accSvg && accReadout) {
    const sA = document.getElementById('acc-a');
    const sD = document.getElementById('acc-d');
    const sM = document.getElementById('acc-m');
    const vA = document.getElementById('acc-a-val');
    const vD = document.getElementById('acc-d-val');
    const vM = document.getElementById('acc-m-val');

    function renderAcc() {
      let A = Number(sA.value);
      let D = Number(sD.value);
      if (D < A + 2) { D = A + 2; sD.value = String(D); }
      const minF = D - A;
      const maxF = D;
      sM.min = String(Math.max(1, minF - 2));
      sM.max = String(maxF);
      let m = Math.max(Number(sM.min), Math.min(maxF, Number(sM.value)));
      sM.value = String(m);

      vA.textContent = String(A);
      vD.textContent = String(D);
      vM.textContent = String(m);

      const prop = m <= minF ? 1 : m >= maxF ? 0 : (maxF - m) / A;
      const meanF = (minF + maxF) / 2;
      const sdF = A / Math.sqrt(12);

      const W = 600, H = 205, pad = { l: 48, r: 22, t: 28, b: 36 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xMax = 50;
      const toX = x => pad.l + (x / xMax) * pw;
      const boxTop = pad.t + 26;
      const boxH = ph - 26;

      const xMinF = toX(minF);
      const xMaxF = toX(maxF);
      const xM = toX(Math.max(minF, Math.min(maxF, m)));

      let out = `
        <text x="${W / 2}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">Potential Follow-Up Distribution: F = ${D} − T ~ Uniform(${minF}, ${maxF}) months</text>
        <line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.2"/>
        <line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="#202126" stroke-width="1.2"/>
        <rect x="${xMinF.toFixed(1)}" y="${boxTop}" width="${(xMaxF - xMinF).toFixed(1)}" height="${boxH}" fill="#20212614" stroke="#202126" stroke-width="1.6"/>
        ${prop > 0 ? `<rect x="${xM.toFixed(1)}" y="${boxTop}" width="${(xMaxF - xM).toFixed(1)}" height="${boxH}" fill="#cc244634" stroke="#cc2446" stroke-width="1.4"/>` : ''}
        <line x1="${toX(m).toFixed(1)}" y1="${pad.t + 10}" x2="${toX(m).toFixed(1)}" y2="${H - pad.b}" stroke="#cc2446" stroke-width="1.8" stroke-dasharray="5 3"/>
        <text x="${toX(m).toFixed(1)}" y="${pad.t + 6}" text-anchor="middle" font-size="10" font-weight="700" fill="#cc2446">m = ${m} mo</text>
      `;

      [0, 10, 20, 30, 40, 50].forEach(t => {
        const px = toX(t);
        out += `<line x1="${px}" y1="${H - pad.b}" x2="${px}" y2="${H - pad.b + 4}" stroke="#202126"/>`;
        out += `<text x="${px}" y="${H - 16}" text-anchor="middle" font-size="10" fill="#65666f">${t}</text>`;
      });
      out += `<text x="${pad.l + pw / 2}" y="${H - 2}" text-anchor="middle" font-size="10" fill="#65666f">Potential follow-up time (months)</text>`;

      accSvg.innerHTML = out;
      accReadout.innerHTML =
        `Follow-up window: <strong>[${minF}, ${maxF}] months</strong> · Mean = <strong>${meanF.toFixed(1)} mo</strong> (SD = ${sdF.toFixed(2)} mo) · ` +
        `Patients achieving <strong>≥ ${m} months follow-up: ${(prop * 100).toFixed(1)}%</strong>`;
    }

    [sA, sD, sM].forEach(el => el.addEventListener('input', renderAcc));
    renderAcc();
  }
})();
