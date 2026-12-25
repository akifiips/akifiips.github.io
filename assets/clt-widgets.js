(() => {
  'use strict';

  function normalPdf(x, mu, sd) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  /* Figure 1: Interactive Law of Large Numbers Simulator */
  const llnCanvas = document.getElementById('lln-canvas');
  const llnReadout = document.getElementById('lln-readout');
  if (llnCanvas && llnReadout) {
    const ctx = llnCanvas.getContext('2d');
    const pops = {
      die: {
        name: 'Fair Die',
        mu: 3.5,
        sd: Math.sqrt(35 / 12),
        yMin: 1,
        yMax: 6,
        sample: () => 1 + Math.floor(Math.random() * 6)
      },
      exp: {
        name: 'Skewed Waiting Time (Exp)',
        mu: 2.0,
        sd: 2.0,
        yMin: 0,
        yMax: 5.5,
        sample: () => -2.0 * Math.log(1 - Math.random())
      },
      bern: {
        name: 'Rare Event (Bernoulli p = 0.2)',
        mu: 0.2,
        sd: 0.4,
        yMin: 0,
        yMax: 0.75,
        sample: () => (Math.random() < 0.2 ? 1 : 0)
      }
    };
    let currentPop = 'die';

    function runLln() {
      const pop = pops[currentPop];
      const N = 500;
      const numPaths = 5;
      const paths = [];
      for (let p = 0; p < numPaths; p++) {
        const arr = new Float64Array(N);
        let sum = 0;
        for (let i = 0; i < N; i++) {
          sum += pop.sample();
          arr[i] = sum / (i + 1);
        }
        paths.push(arr);
      }

      const W = llnCanvas.width;
      const H = llnCanvas.height;
      const pad = { l: 50, r: 18, t: 16, b: 30 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const toX = n => pad.l + ((n - 1) / (N - 1)) * pw;
      const toY = v => {
        const clamped = Math.max(pop.yMin, Math.min(pop.yMax, v));
        return pad.t + ((pop.yMax - clamped) / (pop.yMax - pop.yMin)) * ph;
      };

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, W, H);

      // Shaded +/- 1 SE envelope
      ctx.beginPath();
      for (let n = 1; n <= N; n += 2) {
        const x = toX(n);
        const y = toY(pop.mu + pop.sd / Math.sqrt(n));
        if (n === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let n = N; n >= 1; n -= 2) {
        ctx.lineTo(toX(n), toY(pop.mu - pop.sd / Math.sqrt(n)));
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(204, 36, 70, 0.10)';
      ctx.fill();

      // Axes & y ticks
      ctx.strokeStyle = '#202126';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, H - pad.b);
      ctx.lineTo(W - pad.r, H - pad.b);
      ctx.stroke();

      ctx.font = '11px SFMono-Regular, Consolas, Menlo, monospace';
      ctx.fillStyle = '#65666f';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 4; i++) {
        const val = pop.yMin + (i / 4) * (pop.yMax - pop.yMin);
        const y = toY(val);
        ctx.fillText(val.toFixed(1), pad.l - 7, y);
      }
      ctx.textAlign = 'center';
      ctx.fillText('Sample size n (1 to 500)', pad.l + pw / 2, H - 10);

      // 5 simulated paths
      const colors = ['#202126', '#4a5568', '#718096', '#a0aec0', '#cc2446'];
      paths.forEach((arr, idx) => {
        ctx.beginPath();
        ctx.strokeStyle = colors[idx];
        ctx.lineWidth = idx === 4 ? 1.8 : 1.15;
        ctx.globalAlpha = idx === 4 ? 0.95 : 0.65;
        for (let i = 0; i < N; i++) {
          const x = toX(i + 1);
          const y = toY(arr[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // True mean dashed line
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#cc2446';
      ctx.lineWidth = 1.6;
      const my = toY(pop.mu);
      ctx.moveTo(pad.l, my);
      ctx.lineTo(W - pad.r, my);
      ctx.stroke();
      ctx.setLineDash([]);

      const finals = paths.map(a => a[N - 1].toFixed(2)).join(', ');
      llnReadout.innerHTML =
        `<strong>${pop.name}</strong>: True mean <strong>μ = ${pop.mu.toFixed(2)}</strong>, ` +
        `SE at n = 500 is <strong>${(pop.sd / Math.sqrt(N)).toFixed(3)}</strong> · ` +
        `Final 5 averages at n = 500: <strong>[${finals}]</strong>`;
    }

    document.querySelectorAll('#widget-lln [data-lln-pop]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentPop = btn.dataset.llnPop;
        document.querySelectorAll('#widget-lln [data-lln-pop]').forEach(b => b.classList.toggle('active', b === btn));
        runLln();
      });
    });
    document.getElementById('lln-resim')?.addEventListener('click', runLln);
    runLln();
  }

  /* Figure 2: Interactive Central Limit Theorem Simulator */
  const cltCanvas = document.getElementById('clt-canvas');
  const cltReadout = document.getElementById('clt-readout');
  if (cltCanvas && cltReadout) {
    const ctx = cltCanvas.getContext('2d');
    const sN = document.getElementById('clt-n');
    const vN = document.getElementById('clt-n-val');

    const pops = {
      exp: {
        name: 'Right-Skewed (Exponential)',
        mu: 1.0,
        sd: 1.0,
        xMin: 0,
        xMax: 4.2,
        sample: () => -Math.log(1 - Math.random()),
        popShape: x => (x >= 0 ? Math.exp(-x) : 0)
      },
      unif: {
        name: 'Uniform(0, 1)',
        mu: 0.5,
        sd: Math.sqrt(1 / 12),
        xMin: -0.05,
        xMax: 1.05,
        sample: () => Math.random(),
        popShape: x => (x >= 0 && x <= 1 ? 1 : 0)
      },
      bimodal: {
        name: 'Bimodal (Two Peaks)',
        mu: 0.5,
        sd: Math.sqrt(0.32 * 0.32 + 0.07 * 0.07),
        xMin: -0.05,
        xMax: 1.05,
        sample: () => {
          const u1 = Math.random(), u2 = Math.random();
          const z = Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
          const center = Math.random() < 0.5 ? 0.18 : 0.82;
          return center + 0.07 * z;
        },
        popShape: x => 0.5 * normalPdf(x, 0.18, 0.07) + 0.5 * normalPdf(x, 0.82, 0.07)
      },
      die: {
        name: 'Fair Die (1–6)',
        mu: 3.5,
        sd: Math.sqrt(35 / 12),
        xMin: 0.5,
        xMax: 6.5,
        sample: () => 1 + Math.floor(Math.random() * 6),
        popShape: x => (x >= 0.8 && x <= 6.2 ? 1 / 6 : 0)
      }
    };

    let currentPop = 'exp';

    function runClt() {
      const pop = pops[currentPop];
      const n = Number(sN.value);
      vN.textContent = `n = ${n}`;

      const M = 2000;
      const means = new Float64Array(M);
      let mSum = 0;
      for (let i = 0; i < M; i++) {
        let s = 0;
        for (let j = 0; j < n; j++) s += pop.sample();
        const avg = s / n;
        means[i] = avg;
        mSum += avg;
      }
      const empMean = mSum / M;
      let vSum = 0;
      for (let i = 0; i < M; i++) vSum += (means[i] - empMean) ** 2;
      const empSe = Math.sqrt(vSum / M);
      const theoSe = pop.sd / Math.sqrt(n);

      const W = cltCanvas.width;
      const H = cltCanvas.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, W, H);

      // Left panel (Population shape) + Right panel (Sampling distribution of Xbar_n)
      const splitX = 235;
      const padT = 26, padB = 30;
      const ph = H - padT - padB;

      // --- Left Panel: Population ---
      const lX0 = 24, lW = splitX - 44;
      ctx.font = 'bold 11px SFMono-Regular, Consolas, Menlo, monospace';
      ctx.fillStyle = '#202126';
      ctx.textAlign = 'center';
      ctx.fillText('Population (X)', lX0 + lW / 2, 14);

      ctx.strokeStyle = '#202126';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lX0, H - padB);
      ctx.lineTo(lX0 + lW, H - padB);
      ctx.stroke();

      let maxPopY = 0;
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const x = pop.xMin + (i / steps) * (pop.xMax - pop.xMin);
        maxPopY = Math.max(maxPopY, pop.popShape(x));
      }
      maxPopY = maxPopY * 1.15 || 1;

      if (currentPop === 'die') {
        for (let f = 1; f <= 6; f++) {
          const cx = lX0 + ((f - pop.xMin) / (pop.xMax - pop.xMin)) * lW;
          const bh = ((1 / 6) / maxPopY) * ph;
          ctx.fillStyle = 'rgba(32, 33, 38, 0.22)';
          ctx.fillRect(cx - 10, H - padB - bh, 20, bh);
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(lX0, H - padB);
        for (let i = 0; i <= steps; i++) {
          const x = pop.xMin + (i / steps) * (pop.xMax - pop.xMin);
          const px = lX0 + (i / steps) * lW;
          const py = H - padB - (pop.popShape(x) / maxPopY) * ph;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(lX0 + lW, H - padB);
        ctx.closePath();
        ctx.fillStyle = 'rgba(32, 33, 38, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#202126';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Divider
      ctx.strokeStyle = '#e2e2e6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(splitX, 12);
      ctx.lineTo(splitX, H - 12);
      ctx.stroke();

      // --- Right Panel: Sampling distribution of Xbar_n ---
      const rX0 = splitX + 26, rW = W - rX0 - 20;
      ctx.font = 'bold 11px SFMono-Regular, Consolas, Menlo, monospace';
      ctx.fillStyle = '#202126';
      ctx.textAlign = 'center';
      ctx.fillText(`Sampling Distribution of X̄ₙ (n = ${n}, 2,000 samples)`, rX0 + rW / 2, 14);

      const bins = 36;
      const xMin = pop.xMin;
      const xMax = pop.xMax;
      const binW = (xMax - xMin) / bins;
      const counts = new Int32Array(bins);
      for (let i = 0; i < M; i++) {
        const b = Math.floor((means[i] - xMin) / binW);
        if (b >= 0 && b < bins) counts[b]++;
      }

      let maxDens = normalPdf(pop.mu, pop.mu, theoSe);
      for (let b = 0; b < bins; b++) {
        const d = counts[b] / (M * binW);
        if (d > maxDens) maxDens = d;
      }
      maxDens *= 1.12;

      // Histogram bars
      const pxBin = rW / bins;
      ctx.fillStyle = 'rgba(32, 33, 38, 0.22)';
      ctx.strokeStyle = 'rgba(32, 33, 38, 0.45)';
      ctx.lineWidth = 0.7;
      for (let b = 0; b < bins; b++) {
        const dens = counts[b] / (M * binW);
        const bh = (dens / maxDens) * ph;
        ctx.fillRect(rX0 + b * pxBin, H - padB - bh, Math.max(1, pxBin - 1), bh);
        ctx.strokeRect(rX0 + b * pxBin, H - padB - bh, Math.max(1, pxBin - 1), bh);
      }

      // Theoretical Normal curve N(mu, sigma^2/n)
      ctx.beginPath();
      ctx.strokeStyle = '#cc2446';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      for (let i = 0; i <= 160; i++) {
        const x = xMin + (i / 160) * (xMax - xMin);
        const d = normalPdf(x, pop.mu, theoSe);
        const px = rX0 + (i / 160) * rW;
        const py = H - padB - (d / maxDens) * ph;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Right axis + labels
      ctx.strokeStyle = '#202126';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rX0, H - padB);
      ctx.lineTo(rX0 + rW, H - padB);
      ctx.stroke();

      ctx.font = '10px SFMono-Regular, Consolas, Menlo, monospace';
      ctx.fillStyle = '#65666f';
      const muPx = rX0 + ((pop.mu - xMin) / (xMax - xMin)) * rW;
      ctx.fillText(`μ = ${pop.mu.toFixed(1)}`, muPx, H - 10);

      cltReadout.innerHTML =
        `<strong>${pop.name}</strong> at <strong>n = ${n}</strong>: &nbsp;` +
        `Observed mean = <strong>${empMean.toFixed(3)}</strong> (true μ = ${pop.mu.toFixed(2)}) · ` +
        `Observed SE = <strong>${empSe.toFixed(3)}</strong> (theoretical σ/√n = ${theoSe.toFixed(3)})`;
    }

    sN.addEventListener('input', runClt);
    document.querySelectorAll('#widget-clt [data-clt-pop]').forEach(btn => {
      btn.addEventListener('click', () => {
        currentPop = btn.dataset.cltPop;
        document.querySelectorAll('#widget-clt [data-clt-pop]').forEach(b => b.classList.toggle('active', b === btn));
        runClt();
      });
    });
    document.querySelectorAll('#widget-clt [data-clt-n]').forEach(btn => {
      btn.addEventListener('click', () => {
        sN.value = btn.dataset.cltN;
        runClt();
      });
    });
    runClt();
  }
})();
