(() => {
  'use strict';

  /* Figure 1: Interactive Joint / Marginal / Conditional Table */
  const jTable = document.getElementById('joint-table');
  const jReadout = document.getElementById('joint-readout');
  if (jTable && jReadout) {
    const raw = {
      '1-0': '0.06', '1-1': '0.24', '1-2': '0.30',
      '2-0': '0.14', '2-1': '0.16', '2-2': '0.10'
    };
    const cond1 = {
      '1-0': '0.10', '1-1': '0.40', '1-2': '0.50',
      '2-0': '—', '2-1': '—', '2-2': '—'
    };
    const cond2 = {
      '1-0': '—', '1-1': '—', '1-2': '—',
      '2-0': '0.35', '2-1': '0.40', '2-2': '0.25'
    };
    const notes = {
      joint: 'Joint PMF p(x, y): all six interior probabilities sum to <strong>1.00</strong>. For example, <strong>p(1, 2) = 0.30</strong> (moderate baseline and full improvement).',
      marg: 'Marginal PMFs: row totals give <strong>pₓ(1) = 0.60, pₓ(2) = 0.40</strong>; column totals give <strong>pᵧ(0) = 0.20, pᵧ(1) = 0.40, pᵧ(2) = 0.40</strong>.',
      cond1: 'Conditioned on <strong>X = 1 (Moderate)</strong>: divide row 1 by pₓ(1) = 0.60 → <strong>0.10, 0.40, 0.50</strong> (sums to 1.00). Half achieve full improvement.',
      cond2: 'Conditioned on <strong>X = 2 (Severe)</strong>: divide row 2 by pₓ(2) = 0.40 → <strong>0.35, 0.40, 0.25</strong> (sums to 1.00). Only 25% achieve full improvement.'
    };

    function renderJointTab(mode) {
      jTable.querySelectorAll('tr, td').forEach(el => el.classList.remove('is-dim', 'is-focus', 'is-hi'));
      const vals = mode === 'cond1' ? cond1 : mode === 'cond2' ? cond2 : raw;
      Object.entries(vals).forEach(([k, v]) => {
        const cell = jTable.querySelector(`[data-jcell="${k}"]`);
        if (cell) cell.textContent = v;
      });
      jTable.querySelector('[data-jmarg="r1"]').innerHTML = `<strong>${mode === 'cond1' ? '1.00' : '0.60'}</strong>`;
      jTable.querySelector('[data-jmarg="r2"]').innerHTML = `<strong>${mode === 'cond2' ? '1.00' : '0.40'}</strong>`;

      if (mode === 'marg') {
        jTable.querySelectorAll('[data-jcell]').forEach(td => td.classList.add('is-dim'));
        jTable.querySelectorAll('[data-jmarg]').forEach(td => td.classList.add('is-hi'));
      } else if (mode === 'cond1') {
        jTable.querySelectorAll('tbody tr:not([data-jrow="1"])').forEach(tr => tr.classList.add('is-dim'));
        jTable.querySelector('tr[data-jrow="1"]').classList.add('is-focus');
        jTable.querySelector('[data-jcell="1-2"]').classList.add('is-hi');
      } else if (mode === 'cond2') {
        jTable.querySelectorAll('tbody tr:not([data-jrow="2"])').forEach(tr => tr.classList.add('is-dim'));
        jTable.querySelector('tr[data-jrow="2"]').classList.add('is-focus');
        jTable.querySelector('[data-jcell="2-2"]').classList.add('is-hi');
      }
      jReadout.innerHTML = notes[mode];
    }

    document.querySelectorAll('#widget-joint [data-jtab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#widget-joint [data-jtab]').forEach(b => b.classList.toggle('active', b === btn));
        renderJointTab(btn.dataset.jtab);
      });
    });
    renderJointTab('joint');
  }

  /* Figure 2: Interactive Correlation Scatter Explorer */
  const cSvg = document.getElementById('corr-svg');
  const cReadout = document.getElementById('corr-readout');
  if (cSvg && cReadout) {
    const sRho = document.getElementById('corr-rho');
    const vRho = document.getElementById('corr-rho-val');

    // Deterministic seeded standard normal pairs (Box-Muller) so points move smoothly as slider moves
    let seed = 42;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return (seed + 0.5) / 4294967296;
    }
    const basePairs = [];
    for (let i = 0; i < 65; i++) {
      const u1 = rand(), u2 = rand(), u3 = rand(), u4 = rand();
      const z1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const z2 = Math.sqrt(-2 * Math.log(u3)) * Math.cos(2 * Math.PI * u4);
      basePairs.push([Math.max(-2.6, Math.min(2.6, z1)), Math.max(-2.6, Math.min(2.6, z2))]);
    }

    function renderCorr() {
      const rho = Number(sRho.value);
      vRho.textContent = (rho >= 0 ? '+' : '') + rho.toFixed(2);

      const W = 600, H = 240;
      const pad = { l: 52, r: 28, t: 18, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const lim = 3.1;
      const toX = x => pad.l + ((x + lim) / (2 * lim)) * pw;
      const toY = y => H - pad.b - ((y + lim) / (2 * lim)) * ph;
      const cx = toX(0), cy = toY(0);

      // Quadrant shading: Q1 & Q3 positive product (+), Q2 & Q4 negative product (-)
      let out = `
        <rect x="${cx}" y="${pad.t}" width="${W - pad.r - cx}" height="${cy - pad.t}" fill="#cc24460e"/>
        <rect x="${pad.l}" y="${cy}" width="${cx - pad.l}" height="${H - pad.b - cy}" fill="#cc24460e"/>
        <rect x="${pad.l}" y="${pad.t}" width="${cx - pad.l}" height="${cy - pad.t}" fill="#20212608"/>
        <rect x="${cx}" y="${cy}" width="${W - pad.r - cx}" height="${H - pad.b - cy}" fill="#20212608"/>
        <line x1="${pad.l}" y1="${cy}" x2="${W - pad.r}" y2="${cy}" stroke="#b5b5bd" stroke-width="1" stroke-dasharray="4 3"/>
        <line x1="${cx}" y1="${pad.t}" x2="${cx}" y2="${H - pad.b}" stroke="#b5b5bd" stroke-width="1" stroke-dasharray="4 3"/>
        <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="#202126" stroke-width="1.1"/>
        <text x="${W - pad.r - 8}" y="${pad.t + 14}" text-anchor="end" font-size="10" fill="#cc2446">(+)(+) &gt; 0</text>
        <text x="${pad.l + 8}" y="${H - pad.b - 8}" font-size="10" fill="#cc2446">(−)(−) &gt; 0</text>
        <text x="${pad.l + 8}" y="${pad.t + 14}" font-size="10" fill="#65666f">(−)(+) &lt; 0</text>
        <text x="${W - pad.r - 8}" y="${H - pad.b - 8}" text-anchor="end" font-size="10" fill="#65666f">(+)(−) &lt; 0</text>
      `;

      // Best-fit line y = rho * x
      const xA = -2.8, xB = 2.8;
      out += `<line x1="${toX(xA)}" y1="${toY(rho * xA)}" x2="${toX(xB)}" y2="${toY(rho * xB)}" stroke="#cc2446" stroke-width="1.6" stroke-dasharray="5 4"/>`;

      const s = Math.sqrt(Math.max(0, 1 - rho * rho));
      basePairs.forEach(([z1, z2]) => {
        const x = z1;
        const y = Math.max(-2.9, Math.min(2.9, rho * z1 + s * z2));
        const pos = x * y >= 0;
        out += `<circle cx="${toX(x).toFixed(1)}" cy="${toY(y).toFixed(1)}" r="3.4" fill="${pos ? '#cc2446' : '#202126'}" opacity="0.82"/>`;
      });

      out += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#65666f">X − μₓ</text>`;
      out += `<text x="18" y="${cy}" text-anchor="middle" font-size="11" fill="#65666f" transform="rotate(-90 18 ${cy})">Y − μᵧ</text>`;

      cSvg.innerHTML = out;
      const strength =
        Math.abs(rho) === 1 ? 'Perfect' :
        Math.abs(rho) >= 0.7 ? 'Strong' :
        Math.abs(rho) >= 0.35 ? 'Moderate' :
        Math.abs(rho) > 0.05 ? 'Weak' : 'Zero';
      const dir = rho > 0.05 ? 'positive' : rho < -0.05 ? 'negative' : '';
      cReadout.innerHTML =
        `Target correlation: <strong>ρ = ${(rho >= 0 ? '+' : '') + rho.toFixed(2)}</strong> &nbsp;·&nbsp; ` +
        `<strong>${strength}${dir ? ' ' + dir : ''}</strong> linear association.`;
    }

    sRho.addEventListener('input', renderCorr);
    renderCorr();
  }
})();
