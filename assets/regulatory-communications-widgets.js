(() => {
  'use strict';

  const MEETINGS = {
    'type-a': {
      name: 'Type A',
      purpose: 'Stalled programs, clinical holds, dispute resolution, post-SPA nonagreement, or post-CRL (within 3 months)',
      grant: 14,
      pkgOffset: 0,      // Day 0 (with request)
      pkgLabel: 'Day 0 (with request)',
      prelimBefore: 2,
      meeting: 30,
      has3DayCheck: false,
      minutes: 30,
      wroUnilateral: 'Sponsor may request WRO; FDA does not routinely impose WRO unilaterally.',
      statNote: 'Full briefing package must be finalized before submitting the request. Typically triggered by a critical safety or statistical analysis impasse.'
    },
    'type-b': {
      name: 'Type B',
      purpose: 'Milestone meetings: Pre-IND, Pre-NDA/Pre-BLA, REMS/PMR outside review, Breakthrough/RMAT program meetings',
      grant: 21,
      pkgOffset: 30,     // 30 days before Day 60 -> Day 30
      pkgLabel: 'Day 30 (30d before)',
      prelimBefore: 2,
      meeting: 60,
      has3DayCheck: false,
      minutes: 30,
      wroUnilateral: 'Pre-IND: FDA may elect WRO unilaterally. Pre-NDA/BLA and other Type B: WRO if requested by sponsor.',
      statNote: 'Pre-NDA/BLA aligns on final SAP execution, CDISC/ADaM/ADRG conformance, pooled safety summaries, and complete-application content.'
    },
    'type-b-eop': {
      name: 'Type B (EOP)',
      purpose: 'End-of-Phase 2 (pre-Phase 3) and eligible End-of-Phase 1 meetings (21 CFR 312 Subpart E, 314 Subpart H, 601 Subpart E)',
      grant: 14,
      pkgOffset: 20,     // 50 days before Day 70 -> Day 20 (just 6 days after grant!)
      pkgLabel: 'Day 20 (50d before)',
      prelimBefore: 5,
      meeting: 70,
      has3DayCheck: true,
      minutes: 30,
      wroUnilateral: 'Sponsor may request WRO; live discussion is standard for EOP2 confirmatory alignment.',
      statNote: 'Key bottleneck: package is due 50 days before a Day-70 meeting (Day 20) — only 6 days after FDA’s Day-14 grant letter. Must include summary Phase 2 efficacy/safety data.'
    },
    'type-c': {
      name: 'Type C',
      purpose: 'General development/review questions outside A/B/D/INTERACT; protocol amendments; early consultation on novel surrogate endpoints',
      grant: 21,
      pkgOffset: 28,     // 47 days before Day 75 -> Day 28 (just 7 days after grant!)
      pkgLabel: 'Day 28 (47d before*)',
      prelimBefore: 5,
      meeting: 75,
      has3DayCheck: true,
      minutes: 30,
      wroUnilateral: 'FDA may elect WRO unilaterally even when another format is requested.',
      statNote: '*Exception: for a novel surrogate endpoint proposed as the primary basis for approval in a new context of use, the package is due on Day 0 with the request.'
    },
    'type-d': {
      name: 'Type D',
      purpose: 'Narrow issues at key decision points: <= 2 topics, typically 3–5 questions, <= 3 FDA disciplines/divisions',
      grant: 14,
      pkgOffset: 0,      // Day 0 (with request)
      pkgLabel: 'Day 0 (with request)',
      prelimBefore: 5,
      meeting: 50,
      has3DayCheck: true,
      minutes: 30,
      wroUnilateral: 'FDA may elect WRO unilaterally. Requests exceeding narrow scope are converted by FDA to Type B or Type C.',
      statNote: 'Ideal for targeted statistical follow-up (e.g., clarifying an estimand or multiplicity comment). Package must be complete at Day 0.'
    },
    'interact': {
      name: 'INTERACT',
      purpose: 'Early pre-IND advice for novel products/technologies with IND-enabling challenges (requires selected candidate; not allowed post-pre-IND/IND)',
      grant: 21,
      pkgOffset: 0,      // Day 0 (with request)
      pkgLabel: 'Day 0 (with request)',
      prelimBefore: 5,
      meeting: 75,
      has3DayCheck: true,
      minutes: 30,
      wroUnilateral: 'FDA may elect WRO unilaterally. Post-meeting record: annotated preliminary responses within 30 days if advice changes.',
      statNote: 'Package is due on Day 0 with the request. Focuses on early IND-enabling evidence generation, novel platforms, or complex nonclinical/CMC strategy.'
    }
  };

  function el(tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderTimeline(key) {
    const svg = document.getElementById('pdufa-timeline-svg');
    const readout = document.getElementById('pdufa-timeline-readout');
    if (!svg || !readout) return;

    const m = MEETINGS[key] || MEETINGS['type-b-eop'];
    const W = 760, H = 228;
    const padL = 44, padR = 44;
    const axisY = 114;
    const totalDays = m.meeting + m.minutes + 20; // Request -> Meeting -> Minutes (+30) -> Clarify (+20)
    const scaleX = d => padL + (d / totalDays) * (W - padL - padR);

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();

    // Background
    svg.appendChild(el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }));

    // Phase shading bands
    const x0 = scaleX(0);
    const xMtg = scaleX(m.meeting);
    const xMin = scaleX(m.meeting + m.minutes);
    const xClar = scaleX(totalDays);

    svg.appendChild(el('rect', {
      x: x0, y: 30, width: xMtg - x0, height: 158,
      fill: '#fafafa', stroke: '#e2e2e6', 'stroke-width': 1, rx: 4
    }));
    svg.appendChild(el('rect', {
      x: xMtg, y: 30, width: xClar - xMtg, height: 158,
      fill: '#cc244606', stroke: '#e2a8b3', 'stroke-width': 1, 'stroke-dasharray': '4 3', rx: 4
    }));

    // Band headers
    svg.appendChild(el('text', {
      x: (x0 + xMtg) / 2, y: 46, 'text-anchor': 'middle',
      fill: '#65666f', 'font-size': 11, 'font-weight': 600
    }, `PRE-MEETING WINDOW (0 to Day ${m.meeting})`));
    svg.appendChild(el('text', {
      x: (xMtg + xClar) / 2, y: 46, 'text-anchor': 'middle',
      fill: '#cc2446', 'font-size': 11, 'font-weight': 600
    }, `POST-MEETING RECORD (+${m.minutes}d / +20d)`));

    // Main horizontal axis
    svg.appendChild(el('line', {
      x1: x0, y1: axisY, x2: xClar, y2: axisY,
      stroke: '#202126', 'stroke-width': 2
    }));

    // Highlight tight window between Grant and Package Due for Type B(EOP) and Type C
    if (m.pkgOffset > m.grant) {
      const xGrant = scaleX(m.grant);
      const xPkg = scaleX(m.pkgOffset);
      svg.appendChild(el('line', {
        x1: xGrant, y1: axisY, x2: xPkg, y2: axisY,
        stroke: '#cc2446', 'stroke-width': 5
      }));
    }

    const prelimDay = m.meeting - m.prelimBefore;
    const milestones = [
      { day: 0, label: 'Request', sub: m.pkgOffset === 0 ? 'Day 0 (+Package)' : 'Day 0', pos: 'above', accent: m.pkgOffset === 0 },
      { day: m.grant, label: 'FDA Grant', sub: `Day ${m.grant}`, pos: 'below', accent: false }
    ];
    if (m.pkgOffset > 0) {
      milestones.push({ day: m.pkgOffset, label: 'Package Due', sub: `Day ${m.pkgOffset}`, pos: 'above', accent: true });
    }
    milestones.push({
      day: prelimDay,
      label: 'Prelim. Resp.',
      sub: `T−${m.prelimBefore}d (Day ${prelimDay})`,
      pos: 'below',
      accent: false
    });
    milestones.push({
      day: m.meeting,
      label: 'Meeting / WRO',
      sub: `Day ${m.meeting}`,
      pos: 'above',
      accent: true
    });
    milestones.push({
      day: m.meeting + m.minutes,
      label: key === 'interact' ? 'Annot. Resp.' : 'FDA Minutes',
      sub: `+${m.minutes}d`,
      pos: 'below',
      accent: false
    });
    milestones.push({
      day: totalDays,
      label: 'Clarification',
      sub: '+20d window',
      pos: 'above',
      accent: false
    });

    // Collision-safe label placement
    const lastX = { above: -999, below: -999 };
    milestones.forEach(pt => {
      const cx = scaleX(pt.day);
      const isAbove = pt.pos === 'above';
      let labelX = cx;
      if (labelX - lastX[pt.pos] < 78) {
        labelX = lastX[pt.pos] + 78;
      }
      if (labelX > W - 46) labelX = W - 46;
      lastX[pt.pos] = labelX;

      const stemY = isAbove ? axisY - 26 : axisY + 26;
      const textY1 = isAbove ? axisY - 40 : axisY + 40;
      const textY2 = isAbove ? axisY - 27 : axisY + 53;

      svg.appendChild(el('line', {
        x1: cx, y1: axisY, x2: labelX, y2: stemY,
        stroke: pt.accent ? '#cc2446' : '#b5b5bd',
        'stroke-width': 1.2
      }));
      svg.appendChild(el('circle', {
        cx, cy: axisY, r: pt.accent ? 5.5 : 4.5,
        fill: pt.accent ? '#cc2446' : '#ffffff',
        stroke: pt.accent ? '#cc2446' : '#202126',
        'stroke-width': 2
      }));
      svg.appendChild(el('text', {
        x: labelX, y: textY1, 'text-anchor': 'middle',
        fill: pt.accent ? '#cc2446' : '#202126',
        'font-size': 11, 'font-weight': 700
      }, pt.label));
      svg.appendChild(el('text', {
        x: labelX, y: textY2, 'text-anchor': 'middle',
        fill: '#65666f', 'font-size': 10
      }, pt.sub));
    });

    // Footer legend inside SVG
    const footText = m.has3DayCheck
      ? 'Sponsor action: confirm meeting need & send revised agenda within 3 calendar days of preliminary responses.'
      : 'Sponsor action: review preliminary responses (sent at least 2 days prior) and narrow discussion to unresolved items.';
    svg.appendChild(el('text', {
      x: W / 2, y: 210, 'text-anchor': 'middle',
      fill: '#65666f', 'font-size': 11
    }, footText));

    // Readout
    readout.innerHTML =
      `<strong>${m.name}</strong> — ${m.purpose}.<br>` +
      `<strong>Key deadlines:</strong> Grant ${m.grant}d · Package ${m.pkgLabel} · Prelim. responses ≥${m.prelimBefore}d before · Meeting/WRO Day ${m.meeting} · Official record +${m.minutes}d · Request for Clarification +20d (FDA replies +20d).<br>` +
      `<strong>WRO rule:</strong> ${m.wroUnilateral}<br>` +
      `<strong>Statistical planning note:</strong> ${m.statNote}`;
  }

  function init() {
    const btns = document.querySelectorAll('#pdufa-timeline-controls .w-btn');
    if (!btns.length) return;
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderTimeline(btn.dataset.meeting);
      });
    });
    renderTimeline('type-b-eop');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
