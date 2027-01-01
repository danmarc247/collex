import { BUILD_LABEL } from '../../build';
import { getOutpostBootLines } from '../contracts/bootLines';

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

export function introFrame(root: HTMLElement, mode: HTMLElement | 'travel') {
  const travel = mode === 'travel';
  const frame = document.createElement('div');
  frame.className = 'intro-loader-frame';
  applyStyles(frame, {
    position: 'fixed',
    inset: '16px',
    border: '1px solid #3A3D45',
    borderTop: '2px solid #FF2442',
    borderBottom: '2px solid #18E0D0',
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '24px 28px 84px',
  });

  const header = document.createElement('div');
  header.className = 'intro-loader-header';
  applyStyles(header, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '6px',
  });

  const kicker = document.createElement('span');
  kicker.className = 'intro-loader-kicker';
  kicker.textContent = travel ? 'SYS // 04 — TRANSIT TELEMETRY' : 'SYS // 04 — OUTPOST-04 TELEMETRY';
  applyStyles(kicker, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.625rem',
    fontWeight: '500',
    letterSpacing: '0.16em',
    color: '#000000',
    background: '#F5F5F7',
    padding: '2px 8px',
    textTransform: 'uppercase',
  });

  const logo = document.createElement('h1');
  logo.className = 'logo';
  logo.textContent = 'COLLEX';
  applyStyles(logo, {
    fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
    fontWeight: '400',
    fontSize: 'clamp(2.4rem, 5.2vw, 4.5rem)',
    letterSpacing: '0.18em',
    lineHeight: '1.05',
    color: '#F5F5F7',
    textShadow: 'none',
    margin: '4px 0 0',
    textTransform: 'uppercase',
  });

  const tagline = document.createElement('p');
  tagline.className = 'tagline';
  tagline.textContent = 'OUTPOST-04 // PROJECTION SANCTUARY';
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    letterSpacing: '0.18em',
    color: '#8C8C94',
    margin: '0',
    textTransform: 'uppercase',
  });

  header.append(kicker, logo, tagline);

  const bootLines = travel
    ? Array<string>(6).fill('')
    : getOutpostBootLines('projection_sanctuary', BUILD_LABEL);
  const logEl = document.createElement('ul');
  logEl.className = 'intro-loader-log muted small';
  logEl.setAttribute('data-testid', travel ? 'travel-log' : 'intro-boot-log');
  applyStyles(logEl, {
    listStyle: 'none',
    margin: '0',
    padding: '8px 12px',
    background: '#000000',
    border: '1px solid #3A3D45',
    borderLeft: '2px solid #18E0D0',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    lineHeight: '1.5',
    letterSpacing: '0.1em',
    fontVariantNumeric: 'tabular-nums',
    maxWidth: '640px',
    color: '#8C8C94',
    textShadow: 'none',
  });

  const lineEls: HTMLElement[] = [];
  for (let i = 0; i < bootLines.length; i++) {
    const li = document.createElement('li');
    li.className = 'intro-loader-line';
    li.textContent = bootLines[i] ?? '';
    if (li.dataset) li.dataset.bootIndex = String(i);
    applyStyles(li, {
      color: i === 0 ? '#F5F5F7' : '#8C8C94',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    });
    logEl.append(li);
    lineEls.push(li);
  }

  frame.append(header, logEl);

  const info = document.createElement('div');
  info.className = 'intro-loader-meta';
  const pctEl = document.createElement('span');
  pctEl.className = 'intro-loader-pct';
  pctEl.textContent = '000%';
  const stageEl = document.createElement('span');
  stageEl.className = 'intro-loader-stage';
  stageEl.textContent = `INIT // ${BUILD_LABEL.toUpperCase()}`;
  applyStyles(stageEl, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    color: '#8C8C94',
    textShadow: 'none',
  });
  if (travel) {
    tagline.dataset.testid = 'zone-preload-destination';
    stageEl.dataset.testid = 'zone-preload-status';
    pctEl.dataset.testid = 'travel-percent';
  }
  if (mode !== 'travel') info.append(mode);
  info.append(pctEl, stageEl);

  root.append(frame, info);
  function syncBootLines(pct: number): void {
    const activeCount = Math.max(1, Math.min(lineEls.length, Math.ceil((pct / 100) * lineEls.length)));
    for (let i = 0; i < lineEls.length; i++) {
      const li = lineEls[i];
      if (!li?.style) continue;
      li.style.color = i < activeCount ? '#F5F5F7' : '#8C8C94';
    }
  }

  return {
    destination: tagline,
    stage: stageEl,
    setJourney(name: string, lines: readonly string[]) {
      tagline.textContent = name;
      const labels = ['NAV', 'BUS', 'LNK', 'CLK', 'SYN', 'RDY'];
      const messages = [name, ...lines, 'CARRIER LOCK'];
      lineEls.forEach((line, i) => {
        line.textContent = `[0${i + 1}] ${labels[i]} // ${messages[i]}`;
      });
    },
    progress(pct: number) {
      pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
      syncBootLines(pct);
    },
  };
}
