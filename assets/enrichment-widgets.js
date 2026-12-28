(() => {
  'use strict';

  const BASE_N = 100; // Reference randomized size in a 100% pure M+ population

  function el(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function fmtMult(v) {
    return v >= 10 ? `${v.toFixed(1)}×` : `${v.toFixed(2)}×`;
  }

  function render() {
    const svg = document.getElementById('enrich-svg');
    const readout = document.getElementById('enrich-readout');
    const pEl = document.getElementById('enr-p');
    const rEl = document.getElementById('enr-r');
    const seEl = document.getElementById('enr-se');
    const spEl = document.getElementById('enr-sp');
    if (!svg || !readout || !pEl || !rEl || !seEl || !spEl) return;

    const p = Number(pEl.value) / 100;
    const r = Number(rEl.value) / 100;
    const se = Number(seEl.value) / 100;
    const sp = Number(spEl.value) / 100;

    document.getElementById('enr-p-val').textContent = `${Math.round(p * 100)}%`;
    document.getElementById('enr-r-val').textContent = `${Math.round(r * 100)}%`;
    document.getElementById('enr-se-val').textContent = `${Math.round(se * 100)}%`;
    document.getElementById('enr-sp-val').textContent = `${Math.round(sp * 100)}%`;

    // Exact Simon & Maitournam (2004) / FDA Table 1 extended for assay sensitivity & specificity
    const effUnsel = p + (1 - p) * r;
    const nUnsel = BASE_N / (effUnsel * effUnsel);

    const q = p * se + (1 - p) * (1 - sp); // Test-positive fraction
    const ppv = q > 0 ? (p * se) / q : 1;
    const effTestPos = ppv + (1 - ppv) * r;
    const nEnr = BASE_N / (effTestPos * effTestPos);
    const nScreen = q > 0 ? nEnr / q : nEnr;

    const ratioRand = nUnsel / nEnr;
    const ratioScreen = nUnsel / nScreen;

    const W = 740, H = 204;
    const padL = 176, padR = 96;
    const plotW = W - padL - padR;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    svg.appendChild(el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }));

    const rows = [
      { label: 'Enriched Randomized', sub: 'Test-positive enrolled', val: nEnr / BASE_N, fill: '#cc2446' },
      { label: 'Patients Screened', sub: 'To enroll enriched trial', val: nScreen / BASE_N, fill: '#65666f' },
      { label: 'Unselected Trial', sub: 'All-comers randomized', val: nUnsel / BASE_N, fill: '#202126' }
    ];

    const maxVal = Math.max(rows[0].val, rows[1].val, rows[2].val, 1.5);

    const ticks = 4;
    for (let i = 0; i <= ticks; i++) {
      const gx = padL + (i / ticks) * plotW;
      svg.appendChild(el('line', {
        x1: gx, y1: 22, x2: gx, y2: 168,
        stroke: i === 0 ? '#202126' : '#ececf0',
        'stroke-width': i === 0 ? 1.5 : 1
      }));
      const tv = (i / ticks) * maxVal;
      const tickLabel = i === 0 ? '0×' : (tv >= 10 ? `${tv.toFixed(0)}×` : `${tv.toFixed(1)}×`);
      svg.appendChild(el('text', {
        x: gx, y: 184, 'text-anchor': 'middle',
        fill: '#65666f', 'font-size': 10.5
      }, tickLabel));
    }

    svg.appendChild(el('text', {
      x: padL + plotW / 2, y: 199, 'text-anchor': 'middle',
      fill: '#65666f', 'font-size': 10.5
    }, 'Relative sample size (1.00× = idealized pure marker-positive trial)'));

    rows.forEach((row, idx) => {
      const y = 34 + idx * 46;
      const barW = Math.max(3, (row.val / maxVal) * plotW);

      svg.appendChild(el('text', {
        x: padL - 12, y: y + 12, 'text-anchor': 'end',
        fill: '#202126', 'font-size': 12, 'font-weight': 700
      }, row.label));
      svg.appendChild(el('text', {
        x: padL - 12, y: y + 25, 'text-anchor': 'end',
        fill: '#65666f', 'font-size': 10
      }, row.sub));

      svg.appendChild(el('rect', {
        x: padL, y: y + 1, width: barW, height: 24, rx: 3, fill: row.fill
      }));

      svg.appendChild(el('text', {
        x: padL + barW + 8, y: y + 17, 'text-anchor': 'start',
        fill: row.fill, 'font-size': 12, 'font-weight': 700
      }, fmtMult(row.val)));
    });

    const scrVal = fmtMult(nScreen / BASE_N);
    const unselVal = fmtMult(nUnsel / BASE_N);
    let scrNote;
    if (Math.abs(ratioScreen - 1) < 0.015) {
      scrNote = `Screening burden roughly matches randomizing an unselected trial (${scrVal} vs. ${unselVal}).`;
    } else if (ratioScreen > 1) {
      scrNote = `Even including screening, fewer total patients are screened than randomized in an unselected trial (${scrVal} vs. ${unselVal}).`;
    } else {
      scrNote = `Screening requires more patients (${scrVal}) than randomizing an unselected trial (${unselVal}), even though fewer are randomized.`;
    }

    readout.innerHTML =
      `<strong>Randomized Sample-Size Ratio (N<sub>unselected</sub> / N<sub>enriched</sub>): ${fmtMult(ratioRand)}</strong> ` +
      `(Assay PPV = <strong>${(ppv * 100).toFixed(1)}%</strong>; test-positive rate = <strong>${(q * 100).toFixed(1)}%</strong>).<br>` +
      `${scrNote}`;
  }

  function init() {
    const pEl = document.getElementById('enr-p');
    const rEl = document.getElementById('enr-r');
    const seEl = document.getElementById('enr-se');
    const spEl = document.getElementById('enr-sp');
    if (!pEl || !rEl || !seEl || !spEl) return;

    const presetBtns = document.querySelectorAll('#enrich-presets .w-btn');

    [pEl, rEl, seEl, spEl].forEach(inp => inp.addEventListener('input', () => {
      presetBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      render();
    }));

    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        presetBtns.forEach(b => {
          const isSelf = b === btn;
          b.classList.toggle('active', isSelf);
          b.setAttribute('aria-pressed', String(isSelf));
        });
        pEl.value = btn.dataset.p;
        rEl.value = btn.dataset.r;
        seEl.value = btn.dataset.se;
        spEl.value = btn.dataset.sp;
        render();
      });
    });

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
