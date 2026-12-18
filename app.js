(function (global) {
  'use strict';

  var config = global.BOUQUET_CONFIG || {};
  var art = global.BOUQUET_ART || {};

  var reducedMotionQuery = typeof global.matchMedia === 'function'
    ? global.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // DOM references
  var ambientLayer = document.getElementById('ambient-layer');
  var heroEyebrow = document.getElementById('hero-eyebrow');
  var heroTitle = document.getElementById('hero-title');
  var heroSubtitle = document.getElementById('hero-subtitle');

  var bouquetCanvas = document.getElementById('bouquet-canvas');
  var risingLetter = document.getElementById('rising-letter');
  var bloomWhisper = document.getElementById('bloom-whisper');
  var openLetterBtn = document.getElementById('open-letter-btn');

  var letterBackdrop = document.getElementById('letter-backdrop');
  var letterModal = document.getElementById('letter-modal');
  var letterOccasion = document.getElementById('letter-occasion');
  var letterCloseBtn = document.getElementById('letter-close-btn');
  var letterFrameTop = document.getElementById('letter-frame-top');
  var letterGreeting = document.getElementById('letter-greeting');
  var letterBody = document.getElementById('letter-body');
  var letterClosing = document.getElementById('letter-closing');
  var letterSignature = document.getElementById('letter-signature');
  var letterPostscript = document.getElementById('letter-postscript');
  var letterFrameBottom = document.getElementById('letter-frame-bottom');

  var musicDock = document.getElementById('music-dock');
  var musicToggleBtn = document.getElementById('music-toggle-btn');
  var musicTrackLabel = document.getElementById('music-track-label');
  var musicPanel = document.getElementById('music-panel');
  var musicEmbedSlot = document.getElementById('music-embed-slot');

  // State
  var currentEnvelopeFrame = 0;
  var isAnimating = false;
  var isLetterOpen = false;
  var lastTriggerType = null; // 'envelope' | 'button'
  var rowElements = [];
  var lineTimers = [];
  var whisperTimer = null;
  var ambientInterval = null;
  var embedMounted = false;
  var MAX_AMBIENT_PARTICLES = 14;

  // ---------------------------------------------------------------------------
  // 1. Initialize Page & Letter Content from BOUQUET_CONFIG & BOUQUET_ART
  // ---------------------------------------------------------------------------
  function initCopy() {
    if (config.pageTitle) {
      document.title = config.pageTitle;
    }

    if (heroEyebrow && config.headerEyebrow) {
      heroEyebrow.textContent = config.headerEyebrow;
    }

    if (heroTitle) {
      var recipient = (config.recipient || '').trim();
      if (recipient) {
        heroTitle.textContent = /^for\s+/i.test(recipient) ? recipient : 'For ' + recipient;
      } else {
        heroTitle.textContent = 'For You';
      }
    }

    if (heroSubtitle && config.headerSubtitle) {
      heroSubtitle.textContent = config.headerSubtitle;
    }

    var letter = config.letter || {};
    if (letterOccasion) {
      letterOccasion.textContent = config.occasion || '';
    }
    if (letterGreeting) {
      letterGreeting.textContent = letter.greeting || '';
    }
    if (letterClosing) {
      letterClosing.textContent = letter.closing || '';
    }
    if (letterSignature) {
      letterSignature.textContent = letter.signature || config.sender || '';
    }
    if (letterPostscript) {
      letterPostscript.textContent = letter.postscript || '';
    }

    var frame = art.letterFrame || {};
    if (letterFrameTop && frame.top) {
      letterFrameTop.textContent = frame.top;
    }
    if (letterFrameBottom && frame.bottom) {
      letterFrameBottom.textContent = frame.bottom;
    }

    if (letterBody) {
      letterBody.replaceChildren();
      var paragraphs = Array.isArray(letter.paragraphs) ? letter.paragraphs : [];
      var frag = document.createDocumentFragment();
      for (var i = 0; i < paragraphs.length; i += 1) {
        var p = document.createElement('p');
        p.className = 'letter-line';
        p.textContent = paragraphs[i];
        frag.appendChild(p);
      }
      letterBody.appendChild(frag);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. ASCII Bouquet Renderer & Envelope Frame Updater
  // ---------------------------------------------------------------------------
  function getBloomIndexAt(rowIdx, colIdx) {
    var zones = art.bloomZones;
    if (!Array.isArray(zones)) {
      return -1;
    }
    for (var i = 0; i < zones.length; i += 1) {
      var z = zones[i];
      if (rowIdx >= z.rowStart && rowIdx <= z.rowEnd && colIdx >= z.colStart && colIdx <= z.colEnd) {
        return z.index;
      }
    }
    return -1;
  }

  function buildBouquetRowFragment(rowIdx, frameIndex) {
    var rows = art.bouquetRows || [];
    var row = rows[rowIdx];
    var palette = art.palette || {};
    var envBox = art.envelopeBox;
    var frames = art.envelopeFrames;
    var frameRows = frames && frames[frameIndex];

    var frag = document.createDocumentFragment();
    if (!row) {
      return frag;
    }

    var len = row.chars.length;
    var envButtonAssigned = false;

    var curText = '';
    var curClass = null;
    var curRegionType = null; // null | 'envelope' | 'bloom'
    var curRegionVal = null;

    function flushRun() {
      if (!curText) {
        return;
      }
      if (!curClass && !curRegionType) {
        frag.appendChild(document.createTextNode(curText));
      } else {
        var span = document.createElement('span');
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

    for (var col = 0; col < len; col += 1) {
      var ch = row.chars[col];
      var colorCode = row.colors[col];
      var regionType = null;
      var regionVal = null;

      var insideEnvBox = Boolean(
        envBox &&
        rowIdx >= envBox.startRow &&
        rowIdx < envBox.startRow + envBox.height &&
        col >= envBox.startCol &&
        col < envBox.startCol + envBox.width
      );

      if (insideEnvBox && frameRows) {
        var envRow = rowIdx - envBox.startRow;
        var envCol = col - envBox.startCol;
        var fRow = frameRows[envRow];
        if (fRow) {
          ch = fRow.chars[envCol];
          colorCode = fRow.colors[envCol];
        }
        if (envRow >= 2 || colorCode === 'e' || colorCode === 'E' || colorCode === 'w') {
          regionType = 'envelope';
          regionVal = 'true';
        }
      } else if (ch !== ' ' || colorCode !== ' ') {
        var bloomIdx = getBloomIndexAt(rowIdx, col);
        if (bloomIdx !== -1) {
          regionType = 'bloom';
          regionVal = String(bloomIdx);
        }
      }

      var colorClass = palette[colorCode] || '';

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
    var frag = document.createDocumentFragment();
    var total = art.bouquetRows.length;

    for (var r = 0; r < total; r += 1) {
      var rowSpan = document.createElement('span');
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
    var frames = art.envelopeFrames;
    var envBox = art.envelopeBox;
    if (!frames || !envBox || !rowElements.length) {
      return;
    }
    var clamped = Math.max(0, Math.min(frames.length - 1, frameIndex));
    currentEnvelopeFrame = clamped;

    var endRow = Math.min(rowElements.length, envBox.startRow + envBox.height);
    for (var r = envBox.startRow; r < endRow; r += 1) {
      var rowEl = rowElements[r];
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

  // ---------------------------------------------------------------------------
  // 3. Particle Bursts & Ambient Floating Sparkles / Petals
  // ---------------------------------------------------------------------------
  function pickPetalGlyph(preferWarm) {
    var glyphs = art.petalGlyphs;
    if (!Array.isArray(glyphs) || !glyphs.length) {
      return { char: '*', className: 'tok-pink-light' };
    }
    if (preferWarm) {
      var warm = glyphs.filter(function (g) {
        return (
          g.className === 'tok-pink-light' ||
          g.className === 'tok-pink-mid' ||
          g.className === 'tok-gold' ||
          g.className === 'tok-sparkle'
        );
      });
      if (warm.length) {
        return warm[Math.floor(Math.random() * warm.length)];
      }
    }
    return glyphs[Math.floor(Math.random() * glyphs.length)];
  }

  function emitPetalBurst(originX, originY, options) {
    if (!ambientLayer || prefersReducedMotion()) {
      return;
    }
    var opts = options || {};
    var count = opts.count || 12;
    var upwardOnly = Boolean(opts.upwardOnly);

    for (var i = 0; i < count; i += 1) {
      var glyph = pickPetalGlyph(true);
      var particle = document.createElement('span');
      particle.className = 'burst-petal ' + (glyph.className || 'tok-pink-light');
      particle.textContent = glyph.char;
      particle.style.left = originX + 'px';
      particle.style.top = originY + 'px';
      particle.style.fontSize = (11 + Math.random() * 6).toFixed(1) + 'px';
      ambientLayer.appendChild(particle);

      var angle = upwardOnly
        ? -Math.PI + Math.random() * Math.PI
        : Math.random() * Math.PI * 2;
      var dist = (upwardOnly ? 44 : 34) + Math.random() * 64;
      var dx = Math.cos(angle) * dist;
      var dy = Math.sin(angle) * dist - (upwardOnly ? 26 : 16);
      var fallY = dy + 22 + Math.random() * 24;
      var rot = (Math.random() * 140 - 70).toFixed(0);
      var duration = 760 + Math.random() * 440;

      if (typeof particle.animate === 'function') {
        var anim = particle.animate(
          [
            { opacity: 0.95, transform: 'translate(-50%, -50%) scale(0.75) rotate(0deg)' },
            { opacity: 1, transform: 'translate(calc(-50% + ' + (dx * 0.72).toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px)) scale(1.15) rotate(' + (Number(rot) * 0.6).toFixed(0) + 'deg)', offset: 0.55 },
            { opacity: 0, transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + fallY.toFixed(1) + 'px)) scale(0.65) rotate(' + rot + 'deg)' }
          ],
          {
            duration: duration,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards'
          }
        );
        (function (el) {
          anim.onfinish = function () {
            el.remove();
          };
        })(particle);
      } else {
        (function (el) {
          setTimeout(function () {
            el.remove();
          }, duration);
        })(particle);
      }
    }
  }

  function getEnvelopeTopCoords() {
    if (!bouquetCanvas || !art.envelopeBox) {
      return { x: window.innerWidth / 2, y: window.innerHeight * 0.55 };
    }
    var envTopRow = rowElements[art.envelopeBox.startRow];
    var targetEl =
      (envTopRow && envTopRow.querySelector('[data-envelope="true"]')) ||
      getEnvelopeButtonEl() ||
      bouquetCanvas;
    var rect = targetEl.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + 4
    };
  }

  function spawnAmbientParticle() {
    if (!ambientLayer || prefersReducedMotion()) {
      return;
    }
    var active = ambientLayer.querySelectorAll('.ambient-particle').length;
    if (active >= MAX_AMBIENT_PARTICLES) {
      return;
    }

    var glyph = pickPetalGlyph(false);
    var el = document.createElement('span');
    el.className = 'ambient-particle ' + (glyph.className || 'tok-sparkle');
    el.textContent = glyph.char;
    el.style.left = (3 + Math.random() * 94).toFixed(2) + 'vw';
    el.style.top = (12 + Math.random() * 80).toFixed(2) + 'vh';
    el.style.fontSize = (10 + Math.random() * 6).toFixed(1) + 'px';
    el.style.opacity = '0';
    ambientLayer.appendChild(el);

    var driftX = (Math.random() * 44 - 22).toFixed(1);
    var driftY = (-48 - Math.random() * 72).toFixed(1);
    var duration = 6400 + Math.random() * 4200;
    var peakOpacity = (0.35 + Math.random() * 0.4).toFixed(2);

    if (typeof el.animate === 'function') {
      var anim = el.animate(
        [
          { opacity: 0, transform: 'translate(0px, 8px) scale(0.75)' },
          { opacity: Number(peakOpacity), transform: 'translate(' + (Number(driftX) * 0.45).toFixed(1) + 'px, ' + (Number(driftY) * 0.45).toFixed(1) + 'px) scale(1)', offset: 0.45 },
          { opacity: 0, transform: 'translate(' + driftX + 'px, ' + driftY + 'px) scale(0.8)' }
        ],
        {
          duration: duration,
          easing: 'ease-in-out',
          fill: 'forwards'
        }
      );
      anim.onfinish = function () {
        el.remove();
      };
    } else {
      setTimeout(function () {
        el.remove();
      }, duration);
    }
  }

  function startAmbientLoop() {
    if (!ambientLayer) {
      return;
    }
    if (ambientInterval) {
      clearInterval(ambientInterval);
      ambientInterval = null;
    }
    if (prefersReducedMotion()) {
      return;
    }
    // Seed a gentle initial scattering
    for (var i = 0; i < 6; i += 1) {
      setTimeout(spawnAmbientParticle, i * 240);
    }
    ambientInterval = setInterval(spawnAmbientParticle, 950);
  }

  // ---------------------------------------------------------------------------
  // 4. Interactive Lily Blooms & Whispers
  // ---------------------------------------------------------------------------
  function showBloomWhisper(bloomIndex) {
    if (!bloomWhisper) {
      return;
    }
    var whispers = Array.isArray(config.bloomWhispers) ? config.bloomWhispers : [];
    var text = whispers[bloomIndex];
    if (!text) {
      return;
    }

    if (whisperTimer) {
      clearTimeout(whisperTimer);
      whisperTimer = null;
    }

    bloomWhisper.textContent = text;
    bloomWhisper.classList.add('is-visible');

    whisperTimer = setTimeout(function () {
      bloomWhisper.classList.remove('is-visible');
      bloomWhisper.textContent = '';
      whisperTimer = null;
    }, 3500);
  }

  function handleBloomActivate(bloomEl, clientX, clientY) {
    if (!bloomEl) {
      return;
    }
    var bloomIndex = Number(bloomEl.getAttribute('data-bloom'));
    if (Number.isNaN(bloomIndex)) {
      return;
    }

    var x = clientX;
    var y = clientY;
    if (!x && !y) {
      var rect = bloomEl.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }

    var count = 10 + Math.floor(Math.random() * 5); // 10-14 petals
    emitPetalBurst(x, y, { count: count, upwardOnly: false });
    showBloomWhisper(bloomIndex);
  }

  // ---------------------------------------------------------------------------
  // 5. Top-Animation Opening & Closing State Machine
  // ---------------------------------------------------------------------------
  function clearLineTimers() {
    for (var i = 0; i < lineTimers.length; i += 1) {
      clearTimeout(lineTimers[i]);
    }
    lineTimers = [];
  }

  function getLetterLines() {
    if (!letterBody) {
      return [];
    }
    return Array.prototype.slice.call(letterBody.querySelectorAll('.letter-line'));
  }

  function setAllLinesVisible(visible) {
    clearLineTimers();
    var lines = getLetterLines();
    for (var i = 0; i < lines.length; i += 1) {
      if (visible) {
        lines[i].classList.add('is-visible');
      } else {
        lines[i].classList.remove('is-visible');
      }
    }
  }

  function revealLinesStaggered() {
    clearLineTimers();
    var lines = getLetterLines();
    if (!lines.length) {
      return;
    }
    if (prefersReducedMotion()) {
      setAllLinesVisible(true);
      return;
    }
    for (var i = 0; i < lines.length; i += 1) {
      (function (line, delay) {
        var timer = setTimeout(function () {
          line.classList.add('is-visible');
        }, delay);
        lineTimers.push(timer);
      })(lines[i], 140 + i * 260);
    }
  }

  function runEnvelopeSequence(targetFrames, stepMs, onDone) {
    var idx = 0;
    function step() {
      if (idx >= targetFrames.length) {
        if (onDone) {
          onDone();
        }
        return;
      }
      renderEnvelopeFrame(targetFrames[idx]);
      idx += 1;
      if (idx < targetFrames.length) {
        setTimeout(step, stepMs);
      } else if (onDone) {
        onDone();
      }
    }
    step();
  }

  function openLetter(triggerType) {
    if (isAnimating || isLetterOpen || !letterBackdrop || !letterModal) {
      return;
    }
    isAnimating = true;
    lastTriggerType = triggerType || 'button';

    setAllLinesVisible(false);
    letterBackdrop.classList.remove('is-closing');
    letterModal.classList.remove('is-open', 'is-closing');
    if (risingLetter) {
      risingLetter.classList.remove('is-rising', 'is-tucking');
    }

    if (prefersReducedMotion()) {
      renderEnvelopeFrame(4);
      letterBackdrop.hidden = false;
      letterModal.classList.add('is-open');
      setAllLinesVisible(true);
      isLetterOpen = true;
      isAnimating = false;
      if (letterCloseBtn) {
        letterCloseBtn.focus();
      }
      return;
    }

    // Step 0 -> 1 -> 2 -> 3 -> 4 (~95ms each)
    runEnvelopeSequence([1, 2, 3, 4], 95, function () {
      var topCoords = getEnvelopeTopCoords();
      emitPetalBurst(topCoords.x, topCoords.y, { count: 16, upwardOnly: true });

      if (risingLetter) {
        void risingLetter.offsetWidth;
        risingLetter.classList.add('is-rising');
      }

      setTimeout(function () {
        letterBackdrop.hidden = false;
        void letterModal.offsetWidth;
        letterModal.classList.add('is-open');
        isLetterOpen = true;
        isAnimating = false;

        if (letterCloseBtn) {
          letterCloseBtn.focus();
        }
        revealLinesStaggered();
      }, 320);
    });
  }

  function restoreTriggerFocus() {
    if (lastTriggerType === 'envelope') {
      var envEl = getEnvelopeButtonEl();
      if (envEl && typeof envEl.focus === 'function') {
        envEl.focus();
        return;
      }
    }
    if (openLetterBtn && typeof openLetterBtn.focus === 'function') {
      openLetterBtn.focus();
    }
  }

  function closeLetter() {
    if (isAnimating || !isLetterOpen || !letterBackdrop || !letterModal) {
      return;
    }
    isAnimating = true;
    clearLineTimers();

    if (prefersReducedMotion()) {
      letterModal.classList.remove('is-open', 'is-closing');
      letterBackdrop.classList.remove('is-closing');
      letterBackdrop.hidden = true;
      if (risingLetter) {
        risingLetter.classList.remove('is-rising', 'is-tucking');
      }
      renderEnvelopeFrame(0);
      isLetterOpen = false;
      isAnimating = false;
      restoreTriggerFocus();
      return;
    }

    letterModal.classList.remove('is-open');
    letterModal.classList.add('is-closing');
    letterBackdrop.classList.add('is-closing');

    if (risingLetter) {
      risingLetter.classList.remove('is-rising');
      void risingLetter.offsetWidth;
      risingLetter.classList.add('is-tucking');
    }

    setTimeout(function () {
      letterBackdrop.hidden = true;
      letterBackdrop.classList.remove('is-closing');
      letterModal.classList.remove('is-closing');
      isLetterOpen = false;

      // Fold envelope shut 4 -> 3 -> 2 -> 1 -> 0 (~85ms each)
      runEnvelopeSequence([3, 2, 1, 0], 85, function () {
        if (risingLetter) {
          risingLetter.classList.remove('is-tucking');
        }
        isAnimating = false;
        restoreTriggerFocus();
      });
    }, 280);
  }

  // ---------------------------------------------------------------------------
  // 6. Music Mini-Player (#music-dock)
  // ---------------------------------------------------------------------------
  function parseMusicEmbed(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') {
      return null;
    }
    var trimmed = rawUrl.trim();
    if (!trimmed) {
      return null;
    }

    // Spotify: open.spotify.com/(intl-xx/)?(track|album|playlist)/<id>
    var spotifyMatch = trimmed.match(
      /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i
    );
    if (spotifyMatch) {
      var kind = spotifyMatch[1].toLowerCase();
      var spotifyId = spotifyMatch[2];
      return {
        provider: 'spotify',
        embedUrl: 'https://open.spotify.com/embed/' + kind + '/' + spotifyId + '?utm_source=generator&theme=0',
        height: 152
      };
    }

    // YouTube: youtube.com/watch?v=<id>, youtu.be/<id>, youtube.com/shorts/<id>, youtube.com/embed/<id>
    try {
      var parsed = new URL(trimmed);
      var host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
      var videoId = '';

      if (host === 'youtu.be') {
        videoId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname === '/watch') {
          videoId = parsed.searchParams.get('v') || '';
        } else {
          var parts = parsed.pathname.replace(/^\/+/, '').split('/');
          if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
            videoId = parts[1];
          }
        }
      }

      if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
        return {
          provider: 'youtube',
          embedUrl: 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) + '?rel=0',
          height: 180
        };
      }
    } catch (_err) {
      // Invalid URL
    }

    return null;
  }

  function initMusicPlayer() {
    if (!musicDock || !musicToggleBtn || !musicPanel || !musicEmbedSlot) {
      return;
    }

    var music = config.music || {};
    var embedInfo = parseMusicEmbed(music.url);

    if (music.enabled === false || !embedInfo) {
      musicDock.hidden = true;
      return;
    }

    if (musicTrackLabel) {
      if (music.title && music.artist) {
        musicTrackLabel.textContent = music.title + ' — ' + music.artist;
      } else {
        musicTrackLabel.textContent = music.title || music.label || 'Our Song';
      }
    }

    musicToggleBtn.addEventListener('click', function () {
      var shouldOpen = musicPanel.hidden;
      if (shouldOpen) {
        if (!embedMounted) {
          var iframe = document.createElement('iframe');
          iframe.src = embedInfo.embedUrl;
          iframe.height = String(embedInfo.height);
          iframe.title = (music.title || music.label || 'Music player') + ' (' + embedInfo.provider + ')';
          iframe.loading = 'lazy';
          iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
          iframe.allowFullscreen = true;
          musicEmbedSlot.appendChild(iframe);
          embedMounted = true;
        }
        musicPanel.hidden = false;
        musicDock.classList.remove('is-collapsed');
        musicToggleBtn.setAttribute('aria-expanded', 'true');
      } else {
        musicPanel.hidden = true;
        musicDock.classList.add('is-collapsed');
        musicToggleBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Event Wiring
  // ---------------------------------------------------------------------------
  function bindEvents() {
    if (bouquetCanvas) {
      bouquetCanvas.addEventListener('click', function (e) {
        var envEl = e.target.closest('[data-envelope="true"]');
        if (envEl) {
          openLetter('envelope');
          return;
        }
        var bloomEl = e.target.closest('[data-bloom]');
        if (bloomEl) {
          handleBloomActivate(bloomEl, e.clientX, e.clientY);
        }
      });

      bouquetCanvas.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') {
          return;
        }
        var envEl = e.target.closest('[data-envelope="true"]');
        if (envEl) {
          e.preventDefault();
          openLetter('envelope');
        }
      });
    }

    if (openLetterBtn) {
      openLetterBtn.addEventListener('click', function () {
        openLetter('button');
      });
    }

    if (letterCloseBtn) {
      letterCloseBtn.addEventListener('click', function () {
        closeLetter();
      });
    }

    if (letterBackdrop) {
      letterBackdrop.addEventListener('click', function (e) {
        if (e.target === letterBackdrop) {
          closeLetter();
        }
      });
    }

    if (letterModal) {
      letterModal.addEventListener('click', function (e) {
        if (e.target.closest('#letter-close-btn')) {
          return;
        }
        setAllLinesVisible(true);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isLetterOpen) {
        closeLetter();
      }
    });

    if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', function () {
        startAmbientLoop();
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  initCopy();
  renderBouquet();
  initMusicPlayer();
  bindEvents();
  startAmbientLoop();

  global.BOUQUET_APP = {
    renderEnvelopeFrame: renderEnvelopeFrame,
    openLetter: openLetter,
    closeLetter: closeLetter,
    parseMusicEmbed: parseMusicEmbed
  };
})(typeof window !== 'undefined' ? window : globalThis);
