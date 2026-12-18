/**
 * window.BOUQUET_ART
 * Zero-dependency ASCII art & interactive geometry for a bouquet of
 * Pink Oriental Lilies wrapped in a unified purple floral cone with a
 * tucked interactive envelope.
 *
 * Grid dimensions: 64 monospace columns x 36 rows.
 * All characters are strictly 1-cell printable 7-bit ASCII for flawless alignment.
 */
(function (global) {
  'use strict';

  var palette = {
    ' ': null,
    'p': 'tok-pink-light',
    'P': 'tok-pink-mid',
    'm': 'tok-magenta',
    's': 'tok-spot',
    'g': 'tok-gold',
    'l': 'tok-leaf',
    'L': 'tok-stem',
    'v': 'tok-lavender',
    'u': 'tok-purple',
    'U': 'tok-plum',
    'r': 'tok-ribbon',
    'e': 'tok-env',
    'E': 'tok-env-edge',
    'w': 'tok-wax',
    'k': 'tok-sparkle'
  };

  var envelopeBox = {
    startRow: 22,
    startCol: 23,
    width: 18,
    height: 7
  };

  // 5-frame top-flap opening animation (18 cols x 7 rows each).
  // Rows 0-1 seamlessly match the surrounding lavender tissue & purple wrap
  // in bouquetRows[22..23] so the lifted flap and emerging letter stay inside envelopeBox.
  var envelopeFrames = [
    // Frame 0: Closed envelope with intact crimson wax heart seal
    [
      { chars: '..~^~^~^~^~^~^~^..', colors: 'uuvvvvvvvvvvvvvvuu' },
      { chars: '::::----------::::', colors: 'uUUUUuuuuuuuuUUUUu' },
      { chars: '+----------------+', colors: 'eeeeeeeeeeeeeeeeee' },
      { chars: '|\\              /|', colors: 'eE              Ee' },
      { chars: '| \\____(\\/)____/ |', colors: 'e EEEEEwwwwEEEEE e' },
      { chars: '| /   \'NOTE\'   \\ |', colors: 'e E   EEEEEE   E e' },
      { chars: '|/______________\\|', colors: 'eEeeeeeeeeeeeeeeEe' }
    ],
    // Frame 1: Wax seal cracks, top flap begins lifting
    [
      { chars: '..~^~^~^~^~^~^~^..', colors: 'uuvvvvvvvvvvvvvvuu' },
      { chars: '::::----------::::', colors: 'uUUUUuuuuuuuuUUUUu' },
      { chars: '+---.        .---+', colors: 'eeeeE        Eeeee' },
      { chars: '| \\  \'-.*.*-\'  / |', colors: 'e E  EEEwwEEE  E e' },
      { chars: '|  \\___/  \\___/  |', colors: 'e  EEEEE  EEEEE  e' },
      { chars: '| /   \'NOTE\'   \\ |', colors: 'e E   EEEEEE   E e' },
      { chars: '|/______________\\|', colors: 'eEeeeeeeeeeeeeeeEe' }
    ],
    // Frame 2: Top flap horizontal / half-open
    [
      { chars: '..~^~^~^~^~^~^~^..', colors: 'uuvvvvvvvvvvvvvvuu' },
      { chars: '::::----------::::', colors: 'uUUUUuuuuuuuuUUUUu' },
      { chars: '.================.', colors: 'eEEEEEEEEEEEEEEEEe' },
      { chars: '| ~~~~~~~~~~~~~~ |', colors: 'e EEEEEEEEEEEEEE e' },
      { chars: '|                |', colors: 'e                e' },
      { chars: '| /   \'NOTE\'   \\ |', colors: 'e E   EEEEEE   E e' },
      { chars: '|/______________\\|', colors: 'eEeeeeeeeeeeeeeeEe' }
    ],
    // Frame 3: Top flap lifted upward, top edge of cream letter visible inside
    [
      { chars: '..~^~^ ./\\. ^~^~..', colors: 'uuvvvv eEEe vvvvuu' },
      { chars: ':::: ./    \\. ::::', colors: 'uUUU eE    Ee UUUu' },
      { chars: '+--============--+', colors: 'eeeEEEEEEEEEEEEeee' },
      { chars: '|  |~~~~~~~~~~|  |', colors: 'e  eEEEEEEEEEEe  e' },
      { chars: '|                |', colors: 'e                e' },
      { chars: '| /   \'NOTE\'   \\ |', colors: 'e E   EEEEEE   E e' },
      { chars: '|/______________\\|', colors: 'eEeeeeeeeeeeeeeeEe' }
    ],
    // Frame 4: Top flap fully open upward, cream letter sheet visibly peeking out
    [
      { chars: '..~^~  ./\\.  ~^~..', colors: 'uuvvv  eEEe  vvvuu' },
      { chars: ':::  .+====+.  :::', colors: 'uUU  eeeeeeee  UUu' },
      { chars: ':: ./ |~~~~| \\. ::', colors: 'uU eE eEEEEe Ee Uu' },
      { chars: '+-/___|~~~~|___\\-+', colors: 'eeEEEEeEEEEeEEEEee' },
      { chars: '| \\            / |', colors: 'e E            E e' },
      { chars: '| /   \'NOTE\'   \\ |', colors: 'e E   EEEEEE   E e' },
      { chars: '|/______________\\|', colors: 'eEeeeeeeeeeeeeeeEe' }
    ]
  ];

  // 64 columns x 36 rows of luminous pink oriental lilies in a unified purple cone wrap.
  var bouquetRows = [
    // Row 0: Night sparkles above crown
    {
      chars:  '      *                    .        .                +          ',
      colors: '      k                    k        k                k          '
    },
    // Row 1: Crown lily top petal tip
    {
      chars:  '                             /^^\\                               ',
      colors: '                             pPPp                               '
    },
    // Row 2: Crown lily upper petal + Left & Right bud tips
    {
      chars:  '         ^                  /:||:\\                 ^            ',
      colors: '         p                  pPmmPp                 p            '
    },
    // Row 3: Crown lily upper star wings + Left & Right buds
    {
      chars:  '        /|\\      *    .-~~-./:||:\\.-~~-.          /|\\     *     ',
      colors: '        PmP      k    pPPPpPPsmmsPPpPPPp          PmP     k     '
    },
    // Row 4: Crown lily lush filled petals + spots + Left & Right buds
    {
      chars:  '       /:|:\\         (.:~:.\\.:||:./.:~:.)        /:|:\\          ',
      colors: '       PpPmP         pPPsssPPsmmsPPsssPPp        PpPmP          '
    },
    // Row 5: Crown lily golden stamens + Left & Right buds
    {
      chars:  '      (:|||:)         \'-.:. o\\\\//o .:.-\'        (:|||:)         ',
      colors: '      pPmPmPp         pPPssPggggggPssPPp        pPmPmPp         '
    },
    // Row 6: Crown lily lower stamens & petals + buds
    {
      chars:  '       \\:|:/     *     /.~-\\ @ || @ /-~.\\    .   \\:|:/          ',
      colors: '       PmPmP     k     pPPPm g mm g mPPPp    k   PmPmP          '
    },
    // Row 7: Crown lily lower star wings + bud emerald calyces
    {
      chars:  '      \\\\\\|///         (.:~:/ :||: \\:~:.)        \\\\\\|///    .    ',
      colors: '      llLLLll         pPPssP smms PssPPp        llLLLll    k    '
    },
    // Row 8: Crown lily lower petals + bud stems & upper leaves
    {
      chars:  '   *    \\|/     /\\     \'-.:/ :||: \\:.-\'    /\\     \\|/    /\\     ',
      colors: '   k    lLl     ll     pPPPp pmmp pPPPp    ll     lLl    ll     '
    },
    // Row 9: Crown lily bottom petal tip + flanking leaves
    {
      chars:  '        /|\\    /||\\          \\||/         /||\\    /|\\   /||\\    ',
      colors: '        lLl    lLLl          pmmp         lLLl    lLl   lLLl    '
    },
    // Row 10: Mid-left & Mid-right open lily top petals + central emerald leaves
    {
      chars:  '          /^^\\ \\||/      /\\   ||   /\\     \\||/   /^^\\   \\||/    ',
      colors: '          pPPp lLLl     lLLl  LL  lLLl    lLLl   pPPp   lLLl    '
    },
    // Row 11: Mid-left & Mid-right open lily upper star wings
    {
      chars:  '    .-~~-./:||:\\.-~~-. /:/\\:\\ || /:/\\:\\   .-~~-./:||:\\.-~~-.    ',
      colors: '    pPPPpPPsmmsPPpPPPp lLlLlL LL LlLlLl   pPPPpPPsmmsPPpPPPp    '
    },
    // Row 12: Mid-left & Mid-right lush spotted petals
    {
      chars:  '   (.:~:.\\.:||:./.:~:.)\\:\\/:\\||||/:/\\:/  (.:~:.\\.:||:./.:~:.)   ',
      colors: '   pPPsssPPsmmsPPsssPPplLLlLlLLlLlLLlLl  pPPsssPPsmmsPPsssPPp   '
    },
    // Row 13: Mid-left & Mid-right golden stamens
    {
      chars:  '    \'-.:. o\\\\//o .:.-\'  \\::/ /||\\ \\::/    \'-.:. *\\\\//* .:.-\'    ',
      colors: '    pPPssPggggggPssPPp  lLLl lLLl lLLl    pPPssPggggggPssPPp    '
    },
    // Row 14: Mid-left & Mid-right lower stamens & midribs
    {
      chars:  '     /.~-\\ @||@ /-~.\\   /\\  /:||:\\  /\\     /.~-\\ @||@ /-~.\\     ',
      colors: '     pPPPm gmmg mPPPp   ll  lLllLl  ll     pPPPm gmmg mPPPp     '
    },
    // Row 15: Mid-left & Mid-right lower spotted petals
    {
      chars:  '    (.:~:/ :||: \\:~:.) /::\\(:||||:) /:\\   (.:~:/ :||: \\:~:.)    ',
      colors: '    pPPssP smms PssPPp lLLllLllLLLlLlLL   pPPssP smms PssPPp    '
    },
    // Row 16: Mid-left & Mid-right lower star petal tips + sweeping outer leaves
    {
      chars:  '  /\\ \'-.:/ :||: \\:.-\'  \\:::\\\\ || ////::/   \'-.:/ :||: \\:.-\' /\\  ',
      colors: '  ll pPPPp pmmp pPPPp  lLLLll LL llllLLl   pPPPp pmmp pPPPp ll  '
    },
    // Row 17: Lower bloom tips + deep leaves
    {
      chars:  ' /||\\     \\||/   /\\     \\:::\\\\||////::/    /\\    \\||/     /||\\  ',
      colors: ' lLLl     pmmp   ll     lLLLllLLllllLLl    ll    pmmp     lLLl  '
    },
    // Row 18: Foliage canopy converging into unified collar
    {
      chars:  ' \\::\\~^~^~.\\/.~^~^\\    \\:::\\||///::/    /^~^~.\\/.~^~^~/::/      ',
      colors: ' lLLlvvvvvvppvvvvvl    lLLLlLLllLLLl    lvvvvvvppvvvvvvLLl      '
    },
    // Row 19: Continuous scalloped lavender tissue collar behind stems
    {
      chars:  '  \\~^~^~^~^~^~^~^~^\\  .~^~^~.\\||/.~^~^~.  /~^~^~^~^~^~^~^~^~/   ',
      colors: '  vvvvvvvvvvvvvvvvvv  vvvvvvvlLLlvvvvvvv  vvvvvvvvvvvvvvvvvvv   '
    },
    // Row 20: Full-width billowing lavender tissue rim & top purple cone edge
    {
      chars:  '  .~^~^~^~^~^~^~^~^~^~^~^~^~^\\||/^~^~^~^~^~^~^~^~^~^~^~^~^~^~.  ',
      colors: '  uvvvvvvvvvvvvvvvvvvvvvvvvvvlLLlvvvvvvvvvvvvvvvvvvvvvvvvvvvvu  '
    },
    // Row 21: Unified purple wrap upper fold cradling the lavender collar
    {
      chars:  '  /~~~~::..~^~^~^~^~^~^~^~^~^\\||/^~^~^~^~^~^~^~^~^~^..::~~~~~\\  ',
      colors: '  uuuuuUUUUvvvvvvvvvvvvvvvvvvlLLlvvvvvvvvvvvvvvvvvvvUUUUuuuuuu  '
    },
    // Row 22: Envelope row 0 — continuous tissue & diagonal outer cone edges
    {
      chars:  '  \\::::::\\~^~^~^~^/::::..~^~^~^~^~^~^~^..::::\\^~^~^~^~^/:::::/  ',
      colors: '  uuuuUUUUvvvvvvvvUUUUUuuvvvvvvvvvvvvvvuuUUUUUvvvvvvvvUUUUuuuu  '
    },
    // Row 23: Envelope row 1 — continuous purple/plum cone pleats
    {
      chars:  '   \\:::::\\:::\\::::::/::::::----------::::::\\::::::/:::/:::::/   ',
      colors: '   uuuuUUUuuuuUUUUUUuuuuUUUUuuuuuuuuUUUUuuuUUUUUUuuuuUUUuuuuu   '
    },
    // Row 24: Envelope row 2 — cone walls meeting envelope top cleanly
    {
      chars:  '    \\::::::\\:::\\:::::::+----------------+:::::::/:::/::::::/    ',
      colors: '    uuuuUUUUuuuuUUUUUUUeeeeeeeeeeeeeeeeeeUUUUUUUuuuuUUUUuuuu    '
    },
    // Row 25: Envelope row 3 — continuous cone walls flanking envelope flap
    {
      chars:  '      \\:::::\\:::\\::::::|\\              /|::::::/:::/:::::/      ',
      colors: '      uuuuUUUuuuuUUUUUUeE              EeuUUUUUuuuuUUUuuuu      '
    },
    // Row 26: Envelope row 4 — continuous cone walls flanking wax seal
    {
      chars:  '        \\::::\\:::\\:::::| \\____(\\/)____/ |:::::/:::/::::/        ',
      colors: '        uuuuUUuuuuUUUUUe EEEEEwwwwEEEEE eUUUUUuuuuUUuuuu        '
    },
    // Row 27: Envelope row 5 — continuous cone walls flanking NOTE label
    {
      chars:  '          \\:::\\:::\\::::| /   \'NOTE\'   \\ |::::/:::/:::/          ',
      colors: '          uuuuUuuuuUUUUe E   EEEEEE   E eUUUUuuuuUuuuu          '
    },
    // Row 28: Envelope row 6 — narrow waist above ribbon
    {
      chars:  '            \\::\\:::\\:::|/______________\\|:::/:::/::/            ',
      colors: '            uuuuuuuuUUUeEeeeeeeeeeeeeeeEeUUUuuuuuuuu            '
    },
    // Row 29: Satin ribbon cinching the entire cone waist right under envelope
    {
      chars:  '             \\:::.=====[================]=====.:::/             ',
      colors: '             uuuuurrrrrrrrrrrrrrrrrrrrrrrrrrrruuuuu             '
    },
    // Row 30: Sculpted satin ribbon bow at the cinched waist
    {
      chars:  '              \\::(  .--.\\    .====.    /.--.  )::/              ',
      colors: '              uuuurrrrrrr    rrrrrr    rrrrrrruuuu              '
    },
    // Row 31: Lower bow loops & flared upper skirt edges
    {
      chars:  '             /:::\'-.  .-\\   /      \\   /-.  .-`:::\\             ',
      colors: '             uuuurrrrrrrr   rrrrrrrr   rrrrrrrruuuu             '
    },
    // Row 32: Flowing ribbon tails over continuous pleated purple cone skirt
    {
      chars:  '            /::::::/ /:::\\_/::/||\\::\\_/:::\\ \\::::::\\            ',
      colors: '            uuuuUUUrrrUUUrrrrUuUUuUrrrrUUUrrrUUUuuuu            '
    },
    // Row 33: Flared purple/plum cone skirt & ribbon tail tips
    {
      chars:  '           /::::::/_/___/___/::::::\\___\\___\\_\\::::::\\           ',
      colors: '           uuuuUUUrrUUUUuuuuUUUUUUUUuuuuUUUUrrUUUuuuu           '
    },
    // Row 34: Lower wrap hem & emerging emerald lily stems
    {
      chars:  '         /:::::::\\_____/   \\ |||||| /   \\_____/:::::::\\         ',
      colors: '         UUUUuuuuuUUUUUu   L Llllll L   uUUUUUuuuuuUUUU         '
    },
    // Row 35: Clean cut stem tips & subtle bottom sparkles
    {
      chars:  '   *                        \\||||||/                   .        ',
      colors: '   k                        LLLLLLLL                   k        '
    }
  ];

  // 5 non-overlapping interactive bloom zones (all rows <= 18, safely above envelopeBox)
  var bloomZones = [
    {
      index: 0,
      label: 'Crown Pink Oriental Lily',
      rowStart: 1,
      rowEnd: 9,
      colStart: 21,
      colEnd: 41
    },
    {
      index: 1,
      label: 'Left Lily Bud',
      rowStart: 2,
      rowEnd: 9,
      colStart: 6,
      colEnd: 15
    },
    {
      index: 2,
      label: 'Left Pink Oriental Lily',
      rowStart: 10,
      rowEnd: 18,
      colStart: 3,
      colEnd: 21
    },
    {
      index: 3,
      label: 'Right Pink Oriental Lily',
      rowStart: 10,
      rowEnd: 18,
      colStart: 40,
      colEnd: 59
    },
    {
      index: 4,
      label: 'Right Lily Bud',
      rowStart: 2,
      rowEnd: 9,
      colStart: 48,
      colEnd: 57
    }
  ];

  var letterFrame = {
    top: '.~*~.  ---===( @}-;-  *  -;-{@ )===---  .~*~.',
    bottom: '\'~*~*\' ---===(   ~  . * .  ~   )===--- \'*~*~\''
  };

  var petalGlyphs = [
    { char: '*', className: 'tok-pink-light' },
    { char: '.', className: 'tok-pink-mid' },
    { char: '+', className: 'tok-gold' },
    { char: '~', className: 'tok-lavender' },
    { char: '\'', className: 'tok-sparkle' },
    { char: '*', className: 'tok-sparkle' },
    { char: 'o', className: 'tok-pink-light' },
    { char: '`', className: 'tok-magenta' }
  ];

  global.BOUQUET_ART = {
    palette: palette,
    bouquetRows: bouquetRows,
    envelopeBox: envelopeBox,
    envelopeFrames: envelopeFrames,
    bloomZones: bloomZones,
    letterFrame: letterFrame,
    petalGlyphs: petalGlyphs
  };
})(typeof window !== 'undefined' ? window : globalThis);
