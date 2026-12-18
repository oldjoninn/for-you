/**
 * 2D ASCII Bouquet Renderer & Fallback Controller
 * Preserves the exact original <pre id="bouquet-canvas"> 64x36 ASCII art
 * renderer, 5-frame top-flap envelope animation, interactive bloom/envelope
 * hit regions, keyboard accessibility, and #rising-letter helper.
 */

export function createFallback2D({
  art = {},
  bouquetCanvas,
  risingLetter,
  prefersReducedMotion = () => false,
  onBloomClick,
  onEnvelopeClick
} = {}) {
  let currentEnvelopeFrame = 0;
  let rowElements = [];

  function isReducedMotion() {
    return typeof prefersReducedMotion === 'function'
      ? Boolean(prefersReducedMotion())
      : Boolean(prefersReducedMotion);
  }

  function getBloomIndexAt(rowIdx, colIdx) {
    const zones = art.bloomZones;
    if (!Array.isArray(zones)) {
      return -1;
    }
    for (let i = 0; i < zones.length; i += 1) {
      const z = zones[i];
      if (
        rowIdx >= z.rowStart &&
        rowIdx <= z.rowEnd &&
        colIdx >= z.colStart &&
        colIdx <= z.colEnd
      ) {
        return z.index;
      }
    }
    return -1;
  }

  function buildBouquetRowFragment(rowIdx, frameIndex) {
    const rows = art.bouquetRows || [];
    const row = rows[rowIdx];
    const palette = art.palette || {};
    const envBox = art.envelopeBox;
    const frames = art.envelopeFrames;
    const frameRows = frames && frames[frameIndex];

    const frag = document.createDocumentFragment();
    if (!row) {
      return frag;
    }

    const len = row.chars.length;
    let envButtonAssigned = false;

    let curText = '';
    let curClass = null;
    let curRegionType = null; // null | 'envelope' | 'bloom'
    let curRegionVal = null;

    function flushRun() {
      if (!curText) {
        return;
      }
      if (!curClass && !curRegionType) {
        frag.appendChild(document.createTextNode(curText));
      } else {
        const span = document.createElement('span');
        if (curClass) {
          span.className = curClass;
        }
        if (curRegionType === 'envelope') {
          span.setAttribute('data-envelope', 'true');
          if (!envButtonAssigned && envBox && rowIdx === envBox.startRow + 2) {
            span.setAttribute('role', 'button');
            span.setAttribute('tabindex', '0');
            span.setAttribute('aria-label', 'Open tucked letter');
            envButtonAssigned = true;
          }
        } else if (curRegionType === 'bloom') {
          span.setAttribute('data-bloom', curRegionVal);
        }
        span.textContent = curText;
        frag.appendChild(span);
      }
      curText = '';
    }

    for (let col = 0; col < len; col += 1) {
      let ch = row.chars[col];
      let colorCode = row.colors[col];
      let regionType = null;
      let regionVal = null;

      const insideEnvBox = Boolean(
        envBox &&
        rowIdx >= envBox.startRow &&
        rowIdx < envBox.startRow + envBox.height &&
        col >= envBox.startCol &&
        col < envBox.startCol + envBox.width
      );

      if (insideEnvBox && frameRows) {
        const envRow = rowIdx - envBox.startRow;
        const envCol = col - envBox.startCol;
        const fRow = frameRows[envRow];
        if (fRow) {
          ch = fRow.chars[envCol];
          colorCode = fRow.colors[envCol];
        }
        if (envRow >= 2 || colorCode === 'e' || colorCode === 'E' || colorCode === 'w') {
          regionType = 'envelope';
          regionVal = 'true';
        }
      } else if (ch !== ' ' || colorCode !== ' ') {
        const bloomIdx = getBloomIndexAt(rowIdx, col);
        if (bloomIdx !== -1) {
          regionType = 'bloom';
          regionVal = String(bloomIdx);
        }
      }

      const colorClass = palette[colorCode] || '';

      if (
        curText &&
        colorClass === curClass &&
        regionType === curRegionType &&
        regionVal === curRegionVal
      ) {
        curText += ch;
      } else {
        flushRun();
        curText = ch;
        curClass = colorClass;
        curRegionType = regionType;
        curRegionVal = regionVal;
      }
    }

    flushRun();
    return frag;
  }

  function renderBouquet() {
    if (!bouquetCanvas || !Array.isArray(art.bouquetRows)) {
      return;
    }
    rowElements = [];
    const frag = document.createDocumentFragment();
    const total = art.bouquetRows.length;

    for (let r = 0; r < total; r += 1) {
      const rowSpan = document.createElement('span');
      rowSpan.className = 'bouquet-row';
      rowSpan.setAttribute('data-row', String(r));
      rowSpan.appendChild(buildBouquetRowFragment(r, currentEnvelopeFrame));
      rowElements.push(rowSpan);
      frag.appendChild(rowSpan);
      if (r < total - 1) {
        frag.appendChild(document.createTextNode('\n'));
      }
    }

    bouquetCanvas.replaceChildren(frag);
  }

  function renderEnvelopeFrame(frameIndex) {
    const frames = art.envelopeFrames;
    const envBox = art.envelopeBox;
    if (!frames || !envBox || !rowElements.length) {
      return;
    }
    const clamped = Math.max(0, Math.min(frames.length - 1, frameIndex));
    currentEnvelopeFrame = clamped;

    const endRow = Math.min(rowElements.length, envBox.startRow + envBox.height);
    for (let r = envBox.startRow; r < endRow; r += 1) {
      const rowEl = rowElements[r];
      if (rowEl) {
        rowEl.replaceChildren(buildBouquetRowFragment(r, clamped));
      }
    }
  }

  function getEnvelopeButtonEl() {
    if (!bouquetCanvas) {
      return null;
    }
    return (
      bouquetCanvas.querySelector('[data-envelope="true"][tabindex="0"]') ||
      bouquetCanvas.querySelector('[data-envelope="true"]')
    );
  }

  function getEnvelopeTopCoords() {
    if (!bouquetCanvas || !art.envelopeBox) {
      return { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };
    }
    const envTopRow = rowElements[art.envelopeBox.startRow];
    const targetEl =
      (envTopRow && envTopRow.querySelector('[data-envelope="true"]')) ||
      getEnvelopeButtonEl() ||
      bouquetCanvas;
    const rect = targetEl.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + 4
    };
  }

  function focusEnvelope() {
    const envEl = getEnvelopeButtonEl();
    if (envEl && typeof envEl.focus === 'function') {
      envEl.focus();
      return true;
    }
    return false;
  }

  function setRisingLetterState(state) {
    if (!risingLetter) {
      return;
    }
    if (state === 'hidden' || isReducedMotion()) {
      risingLetter.classList.remove('is-rising', 'is-tucking');
      return;
    }
    if (state === 'rising' || state === 'open') {
      risingLetter.classList.remove('is-rising', 'is-tucking');
      void risingLetter.offsetWidth;
      risingLetter.classList.add('is-rising');
      return;
    }
    if (state === 'tucking') {
      risingLetter.classList.remove('is-rising', 'is-tucking');
      void risingLetter.offsetWidth;
      risingLetter.classList.add('is-tucking');
    }
  }

  function handleClick(e) {
    const envEl = e.target && typeof e.target.closest === 'function'
      ? e.target.closest('[data-envelope="true"]')
      : null;
    if (envEl) {
      if (typeof onEnvelopeClick === 'function') {
        onEnvelopeClick(e.clientX, e.clientY);
      }
      return;
    }

    const bloomEl = e.target && typeof e.target.closest === 'function'
      ? e.target.closest('[data-bloom]')
      : null;
    if (bloomEl) {
      const bloomIndex = Number(bloomEl.getAttribute('data-bloom'));
      if (Number.isNaN(bloomIndex)) {
        return;
      }
      let x = e.clientX;
      let y = e.clientY;
      if (!x && !y) {
        const rect = bloomEl.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
      if (typeof onBloomClick === 'function') {
        onBloomClick(bloomIndex, x, y);
      }
    }
  }

  function handleKeydown(e) {
    if (e.key !== 'Enter' && e.key !== ' ') {
      return;
    }
    const envEl = e.target && typeof e.target.closest === 'function'
      ? e.target.closest('[data-envelope="true"]')
      : null;
    if (envEl) {
      e.preventDefault();
      if (typeof onEnvelopeClick === 'function') {
        onEnvelopeClick();
      }
    }
  }

  if (bouquetCanvas) {
    bouquetCanvas.addEventListener('click', handleClick);
    bouquetCanvas.addEventListener('keydown', handleKeydown);
  }

  renderBouquet();

  function dispose() {
    if (bouquetCanvas) {
      bouquetCanvas.removeEventListener('click', handleClick);
      bouquetCanvas.removeEventListener('keydown', handleKeydown);
    }
    rowElements = [];
  }

  return {
    renderBouquet,
    renderEnvelopeFrame,
    setRisingLetterState,
    getEnvelopeTopCoords,
    focusEnvelope,
    getEnvelopeFrame: () => currentEnvelopeFrame,
    dispose
  };
}
