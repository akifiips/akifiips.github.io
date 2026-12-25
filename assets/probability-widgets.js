(() => {
  'use strict';

  /* 1. Interactive Sample Space Grid (6x6 two dice) */
  const diceGrid = document.getElementById('dice-grid');
  const diceReadout = document.getElementById('dice-readout');
  if (diceGrid && diceReadout) {
    const selected = new Set();
    const cells = [];

    for (let r = 1; r <= 6; r++) {
      for (let c = 1; c <= 6; c++) {
        const key = `${r},${c}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dice-cell';
        btn.dataset.r = r;
        btn.dataset.c = c;
        btn.dataset.key = key;
        btn.textContent = `${r},${c}`;
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => {
          if (selected.has(key)) selected.delete(key);
          else selected.add(key);
          renderDice();
        });
        diceGrid.appendChild(btn);
        cells.push(btn);
      }
    }

    function renderDice() {
      cells.forEach(btn => {
        const on = selected.has(btn.dataset.key);
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
      const k = selected.size;
      const prob = (k / 36).toFixed(4);
      const pct = ((k / 36) * 100).toFixed(1);
      diceReadout.innerHTML =
        `Selected outcomes: <strong>|E| = ${k}</strong> out of <strong>|S| = 36</strong> &nbsp;→&nbsp; ` +
        `<strong>P(E) = ${k}/36 = ${prob} (${pct}%)</strong>`;
    }

    document.querySelectorAll('#widget-sample-space [data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.preset;
        selected.clear();
        for (let r = 1; r <= 6; r++) {
          for (let c = 1; c <= 6; c++) {
            const match =
              (mode === 'sum7' && r + c === 7) ||
              (mode === 'has6' && (r === 6 || c === 6)) ||
              (mode === 'bothEven' && r % 2 === 0 && c % 2 === 0) ||
              (mode === 'sum10' && r + c >= 10);
            if (match) selected.add(`${r},${c}`);
          }
        }
        renderDice();
      });
    });

    // Default preset: Sum = 7
    for (let r = 1; r <= 6; r++) selected.add(`${r},${7 - r}`);
    renderDice();
  }

  /* 2. Coin-Toss Convergence Simulator */
  const coinCanvas = document.getElementById('coin-canvas');
  const coinReadout = document.getElementById('coin-readout');
  if (coinCanvas && coinReadout) {
    const ctx = coinCanvas.getContext('2d');
    let history = [];
    let heads = 0;

    function drawCoin() {
      const w = coinCanvas.width;
      const h = coinCanvas.height;
      const pad = { l: 48, r: 18, t: 16, b: 28 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, w, h);

      // Grid lines at 0.0, 0.25, 0.5, 0.75, 1.0
      ctx.font = '11px SFMono-Regular, Consolas, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      [0, 0.25, 0.5, 0.75, 1].forEach(val => {
        const y = pad.t + ph * (1 - val);
        ctx.beginPath();
        ctx.setLineDash(val === 0.5 ? [5, 4] : []);
        ctx.strokeStyle = val === 0.5 ? '#cc2446' : '#e2e2e6';
        ctx.lineWidth = val === 0.5 ? 1.5 : 1;
        ctx.moveTo(pad.l, y);
        ctx.lineTo(w - pad.r, y);
        ctx.stroke();
        ctx.fillStyle = val === 0.5 ? '#cc2446' : '#65666f';
        ctx.fillText(val.toFixed(2), pad.l - 8, y);
      });
      ctx.setLineDash([]);

      // Axes
      ctx.strokeStyle = '#202126';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();

      // X-axis label
      ctx.fillStyle = '#65666f';
      ctx.textAlign = 'center';
      ctx.fillText(`Number of tosses (n = ${history.length})`, pad.l + pw / 2, h - 10);

      if (history.length > 0) {
        ctx.beginPath();
        ctx.strokeStyle = '#202126';
        ctx.lineWidth = 1.8;
        const maxX = Math.max(10, history.length);
        history.forEach((p, idx) => {
          const x = pad.l + ((idx + 1) / maxX) * pw;
          const y = pad.t + ph * (1 - p);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Latest point
        const lastX = pad.l + (history.length / maxX) * pw;
        const lastY = pad.t + ph * (1 - history[history.length - 1]);
        ctx.beginPath();
        ctx.fillStyle = '#cc2446';
        ctx.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (history.length === 0) {
        coinReadout.innerHTML = 'Press a button above to simulate tosses. Classical benchmark: <strong>P(Heads) = 0.500</strong>.';
      } else {
        const p = heads / history.length;
        coinReadout.innerHTML =
          `Tosses: <strong>${history.length}</strong> &nbsp;·&nbsp; Heads: <strong>${heads}</strong> &nbsp;·&nbsp; ` +
          `Empirical P(Heads): <strong>${p.toFixed(3)}</strong> (Classical: 0.500)`;
      }
    }

    function flip(n) {
      if (n === 0) {
        history = [];
        heads = 0;
      } else {
        for (let i = 0; i < n; i++) {
          if (Math.random() < 0.5) heads++;
          history.push(heads / (history.length + 1));
        }
      }
      drawCoin();
    }

    document.querySelectorAll('#widget-coin [data-flips]').forEach(btn => {
      btn.addEventListener('click', () => flip(Number(btn.dataset.flips)));
    });

    // Seed with 25 tosses so the chart is immediately informative on load
    flip(25);
  }

  /* 3. Interactive Venn Diagram (Addition & Complement Rules) */
  const vennSvg = document.getElementById('venn-svg');
  const vennReadout = document.getElementById('venn-readout');
  if (vennSvg && vennReadout) {
    const sA = document.getElementById('venn-pa');
    const sB = document.getElementById('venn-pb');
    const sAB = document.getElementById('venn-pab');
    const vA = document.getElementById('venn-pa-val');
    const vB = document.getElementById('venn-pb-val');
    const vAB = document.getElementById('venn-pab-val');
    let mode = 'union';

    function renderVenn() {
      const pa = Number(sA.value);
      const pb = Number(sB.value);
      const minAB = Math.max(0, Number((pa + pb - 1).toFixed(2)));
      const maxAB = Math.min(pa, pb);
      sAB.min = minAB.toFixed(2);
      sAB.max = maxAB.toFixed(2);
      let pab = Number(sAB.value);
      if (pab < minAB) { pab = minAB; sAB.value = pab.toFixed(2); }
      if (pab > maxAB) { pab = maxAB; sAB.value = pab.toFixed(2); }

      vA.textContent = pa.toFixed(2);
      vB.textContent = pb.toFixed(2);
      vAB.textContent = pab.toFixed(2);

      const union = Number((pa + pb - pab).toFixed(2));
      const compA = Number((1 - pa).toFixed(2));
      const onlyA = Number((pa - pab).toFixed(2));
      const onlyB = Number((pb - pab).toFixed(2));
      const neither = Number((1 - union).toFixed(2));

      const rA = 42 + pa * 32;
      const rB = 42 + pb * 32;
      const overlapRatio = maxAB > 0 ? pab / maxAB : 0;
      const dist = pab === 0 ? rA + rB + 18 : (rA + rB) * (1 - 0.58 * overlapRatio);
      const cxA = 210 - dist / 2;
      const cxB = 210 + dist / 2;
      const cy = 98;

      const bgFill = mode === 'comp' ? '#cc24461c' : '#fafafa';
      const fillA = mode === 'union' ? '#cc24462a' : mode === 'comp' ? '#fafafa' : '#20212610';
      const fillB = mode === 'union' ? '#cc24462a' : mode === 'comp' ? '#cc244610' : '#20212610';

      vennSvg.innerHTML = `
        <defs>
          <clipPath id="clipA"><circle cx="${cxA}" cy="${cy}" r="${rA}"/></clipPath>
        </defs>
        <rect x="6" y="6" width="408" height="178" rx="6" fill="${bgFill}" stroke="#202126" stroke-width="1.2"/>
        <text x="18" y="24" font-size="12" fill="#65666f">S (P = 1.00)</text>
        <text x="400" y="24" text-anchor="end" font-size="11" fill="#65666f">Outside: ${neither.toFixed(2)}</text>
        <circle cx="${cxA}" cy="${cy}" r="${rA}" fill="${fillA}" stroke="#cc2446" stroke-width="1.8"/>
        <circle cx="${cxB}" cy="${cy}" r="${rB}" fill="${fillB}" stroke="#202126" stroke-width="1.8"/>
        ${pab > 0 ? `<circle cx="${cxB}" cy="${cy}" r="${rB}" clip-path="url(#clipA)" fill="${mode === 'inter' ? '#cc244666' : mode === 'union' ? '#cc244638' : '#20212614'}"/>` : ''}
        <text x="${cxA - (pab > 0 ? rA * 0.34 : 0)}" y="${cy - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#cc2446">A</text>
        <text x="${cxA - (pab > 0 ? rA * 0.34 : 0)}" y="${cy + 14}" text-anchor="middle" font-size="11" fill="#65666f">${onlyA.toFixed(2)}</text>
        <text x="${cxB + (pab > 0 ? rB * 0.34 : 0)}" y="${cy - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#202126">B</text>
        <text x="${cxB + (pab > 0 ? rB * 0.34 : 0)}" y="${cy + 14}" text-anchor="middle" font-size="11" fill="#65666f">${onlyB.toFixed(2)}</text>
        ${pab > 0 ? `<text x="${(cxA + cxB) / 2}" y="${cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#202126">${pab.toFixed(2)}</text>` : ''}
      `;

      if (mode === 'union') {
        vennReadout.innerHTML =
          `Addition Rule: <strong>P(A ∪ B) = ${pa.toFixed(2)} + ${pb.toFixed(2)} − ${pab.toFixed(2)} = ${union.toFixed(2)}</strong>` +
          (pab === 0 ? ' (Mutually exclusive: no overlap to subtract)' : '');
      } else if (mode === 'inter') {
        vennReadout.innerHTML =
          `Intersection: <strong>P(A ∩ B) = ${pab.toFixed(2)}</strong> &nbsp;·&nbsp; Conditional: <strong>P(A | B) = ${(pab / pb).toFixed(3)}</strong>`;
      } else {
        vennReadout.innerHTML =
          `Complement Rule: <strong>P(Aᶜ) = 1 − ${pa.toFixed(2)} = ${compA.toFixed(2)}</strong>`;
      }
    }

    [sA, sB, sAB].forEach(el => el.addEventListener('input', renderVenn));
    document.querySelectorAll('#widget-venn [data-vmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.vmode;
        if (m === 'disjoint') {
          sAB.value = '0.00';
          mode = 'union';
        } else {
          mode = m;
        }
        document.querySelectorAll('#widget-venn [data-vmode]').forEach(b => {
          b.classList.toggle('active', b.dataset.vmode === mode);
        });
        renderVenn();
      });
    });
    renderVenn();
  }

  /* 4. Interactive Conditional Probability Table */
  const condTable = document.getElementById('cond-table');
  const condReadout = document.getElementById('cond-readout');
  if (condTable && condReadout) {
    const messages = {
      all: 'Full sample space S (n = 100): <strong>P(Recovered) = 20 / 100 = 0.20 (20.0%)</strong> · <strong>P(Drug X) = 40 / 100 = 0.40 (40.0%)</strong>.',
      drug: 'Restricted to Drug X (n = 40): <strong>P(Recovered | Drug X) = 12 / 40 = 0.30 (30.0%)</strong>.',
      ctrl: 'Restricted to Control (n = 60): <strong>P(Recovered | Control) = 8 / 60 = 0.133 (13.3%)</strong>.',
      rec: 'Restricted to Recovered patients (n = 20): <strong>P(Drug X | Recovered) = 12 / 20 = 0.60 (60.0%)</strong>.'
    };

    function applyCond(mode) {
      condTable.querySelectorAll('tbody tr').forEach(tr => {
        tr.classList.remove('is-dim', 'is-focus');
        tr.querySelectorAll('td').forEach(td => td.classList.remove('is-dim', 'is-focus', 'is-hi'));
      });
      if (mode === 'drug') {
        condTable.querySelectorAll('tbody tr:not([data-row="drug"])').forEach(tr => tr.classList.add('is-dim'));
        condTable.querySelector('tr[data-row="drug"]').classList.add('is-focus');
        condTable.querySelector('[data-cell="drug-rec"]').classList.add('is-hi');
      } else if (mode === 'ctrl') {
        condTable.querySelectorAll('tbody tr:not([data-row="ctrl"])').forEach(tr => tr.classList.add('is-dim'));
        condTable.querySelector('tr[data-row="ctrl"]').classList.add('is-focus');
        condTable.querySelector('[data-cell="ctrl-rec"]').classList.add('is-hi');
      } else if (mode === 'rec') {
        condTable.querySelectorAll('tbody td').forEach(td => {
          const c = td.dataset.cell || '';
          if (c.endsWith('-rec')) td.classList.add('is-focus');
          else if (c) td.classList.add('is-dim');
        });
        condTable.querySelector('[data-cell="drug-rec"]').classList.add('is-hi');
      }
      condReadout.innerHTML = messages[mode];
    }

    document.querySelectorAll('#widget-cond [data-cond]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#widget-cond [data-cond]').forEach(b => b.classList.toggle('active', b === btn));
        applyCond(btn.dataset.cond);
      });
    });
    applyCond('all');
  }

  /* 5. Interactive Bayes' Rule Explorer (200-person natural-frequency grid) */
  const bayesSvg = document.getElementById('bayes-svg');
  const bayesReadout = document.getElementById('bayes-readout');
  if (bayesSvg && bayesReadout) {
    const sPrev = document.getElementById('b-prev');
    const sSens = document.getElementById('b-sens');
    const sSpec = document.getElementById('b-spec');
    const vPrev = document.getElementById('b-prev-val');
    const vSens = document.getElementById('b-sens-val');
    const vSpec = document.getElementById('b-spec-val');

    function renderBayes() {
      const prev = Number(sPrev.value) / 100;
      const sens = Number(sSens.value) / 100;
      const spec = Number(sSpec.value) / 100;
      const fpr = 1 - spec;

      vPrev.textContent = `${Number(sPrev.value).toFixed(1)}%`;
      vSens.textContent = `${Number(sSens.value)}%`;
      vSpec.textContent = `${Number(sSpec.value)}%`;

      const num = sens * prev;
      const den = num + fpr * (1 - prev);
      const post = den > 0 ? num / den : 0;

      // 200-dot natural frequency grid (20 cols x 10 rows)
      const N = 200;
      const diseased = Math.max(1, Math.round(N * prev));
      const healthy = N - diseased;
      const tp = Math.min(diseased, Math.round(diseased * sens));
      const fn = diseased - tp;
      const fp = Math.min(healthy, Math.round(healthy * fpr));
      const tn = healthy - fp;

      const colors = [
        ...Array(tp).fill('#cc2446'),
        ...Array(fn).fill('#202126'),
        ...Array(fp).fill('#e69b5a'),
        ...Array(tn).fill('#d5d6dc')
      ];

      let dots = '';
      for (let i = 0; i < N; i++) {
        const col = i % 20;
        const row = Math.floor(i / 20);
        const cx = 24 + col * 24.8;
        const cy = 20 + row * 20;
        dots += `<circle cx="${cx}" cy="${cy}" r="6.2" fill="${colors[i]}"/>`;
      }
      bayesSvg.innerHTML = dots;

      bayesReadout.innerHTML =
        `Exact posterior: <strong>P(D | +) = ${(post * 100).toFixed(1)}%</strong> &nbsp;·&nbsp; ` +
        `In 200 people: <strong>${tp}</strong> true positives, <strong>${fp}</strong> false positives, ` +
        `<strong>${fn}</strong> false negatives, <strong>${tn}</strong> true negatives.`;
    }

    [sPrev, sSens, sSpec].forEach(el => el.addEventListener('input', renderBayes));
    renderBayes();
  }
})();
