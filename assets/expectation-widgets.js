(() => {
  'use strict';

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * a);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sign * y;
  }
  function normalCdf(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }

  /* Figure 1: Interactive Balance Beam (Center of Mass) */
  const fSvg = document.getElementById('fulcrum-svg');
  const fReadout = document.getElementById('fulcrum-readout');
  const fSliders = document.getElementById('fulcrum-sliders');
  if (fSvg && fReadout && fSliders) {
    const presets = {
      sym: [1, 2, 4, 2, 1],
      right: [5, 3, 2, 1, 1],
      left: [1, 1, 2, 3, 5],
      bimodal: [4, 1, 0, 1, 4]
    };
    let weights = [...presets.sym];

    const inputs = [];
    for (let i = 0; i < 5; i++) {
      const label = document.createElement('label');
      label.innerHTML = `x=${i + 1}: <input type="range" min="0" max="6" step="1" value="${weights[i]}" style="width:62px">`;
      const inp = label.querySelector('input');
      inp.addEventListener('input', () => {
        weights[i] = Number(inp.value);
        if (weights.every(w => w === 0)) { weights[i] = 1; inp.value = '1'; }
        renderFulcrum();
      });
      fSliders.appendChild(label);
      inputs.push(inp);
    }

    function renderFulcrum() {
      const total = weights.reduce((a, b) => a + b, 0);
      const probs = weights.map(w => w / total);
      const mean = probs.reduce((acc, p, i) => acc + (i + 1) * p, 0);

      const W = 600, H = 200;
      const xStart = 70, xEnd = 530;
      const toX = v => xStart + ((v - 1) / 4) * (xEnd - xStart);
      const beamY = 140;

      let out = `<line x1="${xStart - 20}" y1="${beamY}" x2="${xEnd + 20}" y2="${beamY}" stroke="#202126" stroke-width="3" stroke-linecap="round"/>`;

      // Blocks proportional to probability
      probs.forEach((p, i) => {
        const cx = toX(i + 1);
        const bh = p * 98;
        if (bh > 0.5) {
          out += `<rect x="${cx - 22}" y="${beamY - bh - 2}" width="44" height="${bh}" rx="2" fill="#20212620" stroke="#202126" stroke-width="1.2"/>`;
          out += `<text x="${cx}" y="${beamY - bh - 8}" text-anchor="middle" font-size="11" fill="#65666f">${p.toFixed(2)}</text>`;
        }
        out += `<text x="${cx}" y="${beamY + 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#202126">${i + 1}</text>`;
      });

      // Fulcrum triangle at E[X]
      const fx = toX(mean);
      out += `<polygon points="${fx},${beamY + 2} ${fx - 13},${beamY + 28} ${fx + 13},${beamY + 28}" fill="#cc2446"/>`;
      out += `<text x="${fx}" y="${beamY + 46}" text-anchor="middle" font-size="12" font-weight="700" fill="#cc2446">E[X] = ${mean.toFixed(2)}</text>`;

      fSvg.innerHTML = out;
      const terms = probs.map((p, i) => `${i + 1}(${p.toFixed(2)})`).join(' + ');
      fReadout.innerHTML = `E[X] = ${terms} = <strong>${mean.toFixed(2)}</strong>`;
    }

    document.querySelectorAll('#widget-fulcrum [data-fpreset]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#widget-fulcrum [data-fpreset]').forEach(b => b.classList.toggle('active', b === btn));
        weights = [...presets[btn.dataset.fpreset]];
        inputs.forEach((inp, i) => { inp.value = String(weights[i]); });
        renderFulcrum();
      });
    });
    renderFulcrum();
  }

  /* Figure 3: Chebyshev's Bound vs. Normal Tail Probability */
  const cSvg = document.getElementById('cheb-svg');
  const cReadout = document.getElementById('cheb-readout');
  if (cSvg && cReadout) {
    const sK = document.getElementById('cheb-k');
    const vK = document.getElementById('cheb-k-val');

    function renderCheb() {
      const k = Number(sK.value);
      vK.textContent = `${k.toFixed(1)}σ`;
      const chebTail = Math.min(1, 1 / (k * k));
      const normTail = 2 * (1 - normalCdf(k));
      const chebIn = 1 - chebTail;
      const normIn = 1 - normTail;

      const W = 600, H = 185;
      const barL = 175, barW = 345;
      const rows = [
        { label: "Chebyshev max tail", val: chebTail, color: "#cc2446", note: `${(chebTail * 100).toFixed(1)}%` },
        { label: "Normal actual tail", val: normTail, color: "#202126", note: `${(normTail * 100).toFixed(2)}%` },
        { label: "Chebyshev min inside", val: chebIn, color: "#cc244655", note: `≥ ${(chebIn * 100).toFixed(1)}%` },
        { label: "Normal inside ±kσ", val: normIn, color: "#20212640", note: `${(normIn * 100).toFixed(2)}%` }
      ];

      let out = '';
      rows.forEach((r, i) => {
        const y = 22 + i * 38;
        out += `<text x="${barL - 12}" y="${y + 16}" text-anchor="end" font-size="12" fill="#202126">${r.label}</text>`;
        out += `<rect x="${barL}" y="${y}" width="${barW}" height="22" rx="3" fill="#f0f0f3"/>`;
        out += `<rect x="${barL}" y="${y}" width="${Math.max(2, r.val * barW)}" height="22" rx="3" fill="${r.color}"/>`;
        out += `<text x="${barL + barW + 10}" y="${y + 15}" font-size="12" font-weight="700" fill="#202126">${r.note}</text>`;
      });

      cSvg.innerHTML = out;
      cReadout.innerHTML =
        `At <strong>k = ${k.toFixed(1)}σ</strong>: Chebyshev guarantees <strong>P(|X − μ| ≥ ${k.toFixed(1)}σ) ≤ ${(chebTail * 100).toFixed(1)}%</strong> ` +
        `(at least <strong>${(chebIn * 100).toFixed(1)}%</strong> inside), compared to <strong>${(normTail * 100).toFixed(2)}%</strong> for a Normal distribution.`;
    }

    sK.addEventListener('input', renderCheb);
    renderCheb();
  }

  /* Figure 4: Interactive Jensen's Inequality Explorer */
  const jSvg = document.getElementById('jensen-svg');
  const jReadout = document.getElementById('jensen-readout');
  if (jSvg && jReadout) {
    const sP = document.getElementById('j-p');
    const vP = document.getElementById('j-p-val');
    let mode = 'convex';

    function renderJensen() {
      const p = Number(sP.value);
      vP.textContent = p.toFixed(2);

      const x1 = 1, x2 = 4;
      const g = mode === 'convex' ? x => x * x : x => Math.sqrt(x);
      const yMax = mode === 'convex' ? 18 : 2.3;
      const ex = (1 - p) * x1 + p * x2;
      const egx = (1 - p) * g(x1) + p * g(x2);
      const gex = g(ex);

      const W = 600, H = 220, pad = { l: 48, r: 24, t: 18, b: 34 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xMin = 0, xMax = 4.5;
      const toX = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
      const toY = y => H - pad.b - (y / yMax) * ph;

      let pts = [];
      for (let i = 0; i <= 120; i++) {
        const x = 0.05 + (i / 120) * (xMax - 0.05);
        pts.push(`${toX(x).toFixed(1)},${toY(g(x)).toFixed(1)}`);
      }

      let out = `<line x1="${pad.l}" y1="${toY(0)}" x2="${W - pad.r}" y2="${toY(0)}" stroke="#202126" stroke-width="1.2"/>`;
      out += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${toY(0)}" stroke="#202126" stroke-width="1.2"/>`;
      [0, 1, 2, 3, 4].forEach(t => {
        out += `<text x="${toX(t)}" y="${toY(0) + 18}" text-anchor="middle" font-size="11" fill="#65666f">${t}</text>`;
      });

      // Curve
      out += `<polyline points="${pts.join(' ')}" fill="none" stroke="#202126" stroke-width="2"/>`;
      // Chord between (x1, g(x1)) and (x2, g(x2))
      out += `<line x1="${toX(x1)}" y1="${toY(g(x1))}" x2="${toX(x2)}" y2="${toY(g(x2))}" stroke="#cc2446" stroke-width="1.6" stroke-dasharray="5 4"/>`;
      // Vertical guide at E[X]
      out += `<line x1="${toX(ex)}" y1="${toY(0)}" x2="${toX(ex)}" y2="${toY(Math.max(egx, gex))}" stroke="#65666f" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      // Support points
      out += `<circle cx="${toX(x1)}" cy="${toY(g(x1))}" r="4" fill="#202126"/>`;
      out += `<circle cx="${toX(x2)}" cy="${toY(g(x2))}" r="4" fill="#202126"/>`;
      // E[g(X)] on chord (crimson) and g(E[X]) on curve (dark)
      out += `<circle cx="${toX(ex)}" cy="${toY(egx)}" r="5.5" fill="#cc2446"/>`;
      out += `<circle cx="${toX(ex)}" cy="${toY(gex)}" r="5.5" fill="#202126" stroke="#fafafa" stroke-width="1.5"/>`;

      out += `<text x="${toX(ex) + 10}" y="${toY(egx) + (mode === 'convex' ? -6 : 14)}" font-size="11" font-weight="700" fill="#cc2446">E[g(X)] = ${egx.toFixed(2)}</text>`;
      out += `<text x="${toX(ex) + 10}" y="${toY(gex) + (mode === 'convex' ? 14 : -8)}" font-size="11" font-weight="700" fill="#202126">g(E[X]) = ${gex.toFixed(2)}</text>`;

      jSvg.innerHTML = out;
      const cmp = mode === 'convex' ? '≥' : '≤';
      jReadout.innerHTML =
        `With P(X=1) = ${(1 - p).toFixed(2)}, P(X=4) = ${p.toFixed(2)}: &nbsp;E[X] = <strong>${ex.toFixed(2)}</strong> &nbsp;·&nbsp; ` +
        `<strong>E[g(X)] = ${egx.toFixed(2)} ${cmp} g(E[X]) = ${gex.toFixed(2)}</strong>`;
    }

    sP.addEventListener('input', renderJensen);
    document.querySelectorAll('#widget-jensen [data-jmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.jmode;
        document.querySelectorAll('#widget-jensen [data-jmode]').forEach(b => b.classList.toggle('active', b === btn));
        renderJensen();
      });
    });
    renderJensen();
  }
})();
