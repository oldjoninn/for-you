// ============================================================================
//  Garden settings: all the text on the page lives here.
//  Edit it, save and commit to update the bouquets and their letters.
// ============================================================================

window.BOUQUET_CONFIG = {
  // Browser tab title
  pageTitle: "For My Love: a little garden",

  // The "Tap to bloom" start page: the line above the heading and the one below it
  headerEyebrow: "A Little Garden, Just For You",
  headerSubtitle: "A bouquet for each occasion, with a letter tucked inside",

  // "For …" on the start page, and the default heading above a bouquet
  recipient: "My Love",
  // Signature used when a letter doesn't set its own
  sender: "Yours Always",

  // Monthsaries grow from a rule: one bouquet on the same day each month,
  // counting from `since`, for `count` months. Each one gets its id
  // ("monthsary-1", "monthsary-2", …), occasion, heading, date and that
  // month's birth flower where there is one (Jan carnation, Feb violet,
  // Mar narcissus, Apr daisy, May lily-of-the-valley, Jun rose, Jul larkspur,
  // Aug poppy, Oct cosmos, Nov chrysanthemum, Dec narcissus; Sep is an empty
  // wrap, and the 12th month is 1st Anniversary with an empty wrap). To write
  // one's letter or change anything about it, add a bouquet below with the same
  // id: its fields replace the generated ones.
  monthsaries: { since: "2026-09-06", count: 12 },

  // Optional "Send a heart" button at the end of each letter. It needs a
  // place to send to, so it stays hidden until `endpoint` is set:
  //   ntfy:     "https://ntfy.sh/<a long random topic name>"  (get the ntfy
  //             app and subscribe to the same topic to be notified)
  //   Formspree "https://formspree.io/f/<your form id>"
  // Anyone who reads this file can see the address, so use a topic name
  // nobody would guess.
  reply: { endpoint: "", label: "Send a heart back" },

  // The bouquets, in any order: the page sorts them by date. The left and
  // right arrows step through them in that order.
  //
  // Each bouquet has:
  //   id         a short name, only used inside the code
  //   occasion   shown on the arrows and at the top of its letter
  //   heading    shown above the bouquet
  //   opensOn    "YYYY-MM-DD". Until that day (by her phone's date) the bouquet
  //              is an empty wrap with "Opens <date>" under it, and its letter
  //              and song stay hidden. Leave it out for a bouquet that's
  //              always open (an "open when…" letter).
  //   hidden     true keeps a bouquet out of the garden entirely, for one
  //              that isn't ready. Works on generated monthsaries too:
  //              { id: "monthsary-9", hidden: true }
  //   flower     "lily", "poinsettia", "peony", "cosmos", "chrysanthemum",
  //              "narcissus", "carnation", "violet", "daisy",
  //              "lily-of-the-valley", "rose", "larkspur", "poppy", or "none"
  //              for an empty wrap with only the ribbon and the letter.
  //   palette    wrap and ribbon colors: "violet", "christmas", "valentine",
  //              "sage", "burgundy", "navy", "lilac", "monthsary", "amethyst",
  //              "meadow", "forest", "crimson", "cobalt", or "terracotta".
  //              Leave it out to use the flower's own colors.
  //   letter, bloomWhispers, budWhisper, allWhispersFound, music
  //              the same fields for each bouquet; see the birthday one below.
  //              Bouquets with flower "none" skip bloomWhispers, budWhisper
  //              and allWhispersFound, since there's nothing to tap.
  //
  // Local encryption commands keep letter text, whispers, song links, and reply
  // endpoints out of git using the gitignored letters.private.js file:
  //   npm run vault:init   create an encryption header and letters.private.js
  //   npm run encrypt      seal letters.private.js into this file
  //   npm run decrypt      restore plaintext into letters.private.js
  //
  // The build checks this file: a typo, a date that doesn't exist, an unknown
  // flower or palette, or two bouquets with one id stops the deploy with a
  // message saying where. A letter that is open (or opens within two weeks)
  // and still says "goes here" only prints a warning.
  //
  // After "Tap to bloom" she lands on the most recent bouquet that's open,
  // and the grid button at the top right shows them all.
  bouquets: [
    {
      id: "official-day",
      occasion: "The Day We Became Official",
      heading: "The day we became official, My Love",
      opensOn: "2026-09-06",
      flower: "rose",
      letter: {
        date: "September 6, 2026",
        greeting: "Dearest,",
        pages: [
          [
            "Your official day letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "Official day message 1 goes here.",
        "Official day message 2 goes here.",
        "Official day message 3 goes here.",
        "Official day message 4 goes here.",
        "Official day message 5 goes here."
      ],
      budWhisper: "Official day bud message goes here.",
      allWhispersFound: "Official day all-found message goes here.",
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    // Monthsary letters: these replace the generated monthsaries with the same id.
    {
      id: "monthsary-1",
      occasion: "1st Monthsary",
      heading: "Happy 1st monthsary, My Love",
      opensOn: "2026-10-06",
      flower: "cosmos",
      letter: {
        date: "October 6, 2026",
        greeting: "Dearest,",
        pages: [
          [
            "Your 1st monthsary letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "1st monthsary message 1 goes here.",
        "1st monthsary message 2 goes here.",
        "1st monthsary message 3 goes here.",
        "1st monthsary message 4 goes here.",
        "1st monthsary message 5 goes here."
      ],
      budWhisper: "1st monthsary bud message goes here.",
      allWhispersFound: "1st monthsary all-found message goes here.",
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    {
      id: "monthsary-2",
      occasion: "2nd Monthsary",
      heading: "Happy 2nd monthsary, My Love",
      opensOn: "2026-11-06",
      flower: "chrysanthemum",
      letter: {
        date: "November 6, 2026",
        greeting: "Dearest,",
        pages: [
          [
            "Your 2nd monthsary letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "2nd monthsary message 1 goes here.",
        "2nd monthsary message 2 goes here.",
        "2nd monthsary message 3 goes here.",
        "2nd monthsary message 4 goes here.",
        "2nd monthsary message 5 goes here."
      ],
      budWhisper: "2nd monthsary bud message goes here.",
      allWhispersFound: "2nd monthsary all-found message goes here.",
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    {
      id: "monthsary-3",
      occasion: "3rd Monthsary",
      heading: "Happy 3rd monthsary, My Love",
      opensOn: "2026-12-06",
      flower: "narcissus",
      letter: {
        date: "December 6, 2026",
        greeting: "Dearest,",
        pages: [
          [
            "Your 3rd monthsary letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "3rd monthsary message 1 goes here.",
        "3rd monthsary message 2 goes here.",
        "3rd monthsary message 3 goes here.",
        "3rd monthsary message 4 goes here.",
        "3rd monthsary message 5 goes here."
      ],
      allWhispersFound: "3rd monthsary all-found message goes here.",
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    {
      id: "christmas",
      occasion: "Christmas",
      heading: "Merry Christmas, My Love",
      opensOn: "2026-12-25",
      flower: "poinsettia",
      letter: {
        date: "December 25, 2026",
        greeting: "Dearest,",
        pages: [
          [
            "Your Christmas letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "Christmas message 1 goes here.",
        "Christmas message 2 goes here.",
        "Christmas message 3 goes here.",
        "Christmas message 4 goes here.",
        "Christmas message 5 goes here."
      ],
      allWhispersFound: "Christmas all-found message goes here.",
      // Paste a Spotify or YouTube link into `url` and set `enabled: true`
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    {
      id: "birthday",
      occasion: "Birthday",
      heading: "Happy birthday, My Love",
      opensOn: "2027-01-04",
      flower: "lily",

      // The letter opens from the envelope or the "Open the letter" button.
      // Write it as `pages`: each page is a list of paragraphs, and you decide
      // where every page ends. The greeting and photo sit on page 1; the closing,
      // signature and P.S. sit on the last page. Page buttons (and swiping on
      // phones) appear once there are 2 or more pages.
      letter: {
        date: "January 4, 2027", // shown beside the occasion; "" hides it
        greeting: "Dearest,",
        pages: [
          // Page 1
          [
            "Real flowers are wonderful, even if they fade after a week. So I wanted to wrap a few pink oriental lilies in violet paper that will stay in bloom for as long as you want to come back and look at them.",
            "Every petal here was placed slowly, the way I find myself thinking of you in the quiet moments between ordinary days.",
            "There is no occasion behind this. I just think you deserve something made with patience and kept just for you, something time and distance can't touch.",
            "Whenever you need a small reminder that you are cherished, open this ribbon again. The lilies will still be right here waiting."
          ],
          // Page 2: remove the // at the start of the next lines to add it, then keep adding pages the same way
          // [
          //   "First paragraph of page 2.",
          //   "Second paragraph of page 2."
          // ],
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "P.S. Tap any lily bloom in the bouquet for a little secret.",
        photo: {
          src: "",     // Optional image path in ./public/ (e.g., "./photo.jpg")
          caption: ""  // Optional caption below the photo
        }
      },

      // 5 short messages, one per open lily (the two back lilies reuse them)
      bloomWhispers: [
        "Pink oriental lilies mean warmth and devotion. You soften every room you walk into.",
        "This bloom is for every late-night conversation I never wanted to end.",
        "Even across miles or busy weeks, you are still my favorite thought to come home to.",
        "A little bud still opening, like all the good days still ahead of us.",
        "If I could hand you a real bouquet every morning, it would still fall short of how glad I am that you are here."
      ],

      // Message shown when tapping one of the closed buds
      budWhisper: "Still blooming, like everything ahead of us.",

      // Message shown once all 5 messages have been found
      allWhispersFound: "You found every hidden whisper ♥ Every petal was made for you.",

      // Music player in the bottom corner. Paste any Spotify link (track,
      // album or playlist) or YouTube link into `url`.
      // Set `enabled: false` to hide the music player.
      music: {
        enabled: true,
        label: "Our Song",
        title: "From The Start",
        artist: "Laufey",
        url: "https://open.spotify.com/track/43iIQbw5hx986dUEZbr3eN"
      }
    },

    {
      id: "monthsary-4",
      occasion: "4th Monthsary",
      heading: "Happy 4th monthsary, My Love",
      opensOn: "2027-01-06",
      flower: "carnation",
      letter: {
        date: "January 6, 2027",
        greeting: "Dearest,",
        pages: [
          [
            "Your 4th monthsary letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "4th monthsary message 1 goes here.",
        "4th monthsary message 2 goes here.",
        "4th monthsary message 3 goes here.",
        "4th monthsary message 4 goes here.",
        "4th monthsary message 5 goes here."
      ],
      budWhisper: "4th monthsary bud message goes here.",
      allWhispersFound: "4th monthsary all-found message goes here.",
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    },

    {
      id: "valentines",
      occasion: "Valentine's Day",
      heading: "Happy Valentine's Day, My Love",
      opensOn: "2027-02-14",
      flower: "peony",
      letter: {
        date: "February 14, 2027",
        greeting: "Dearest,",
        pages: [
          [
            "Your Valentine's Day letter goes here."
          ]
        ],
        closing: "With all my heart,",
        signature: "Yours Always",
        postscript: "",
        photo: { src: "", caption: "" }
      },
      bloomWhispers: [
        "Valentine's message 1 goes here.",
        "Valentine's message 2 goes here.",
        "Valentine's message 3 goes here.",
        "Valentine's message 4 goes here.",
        "Valentine's message 5 goes here."
      ],
      budWhisper: "Valentine's bud message goes here.",
      allWhispersFound: "Valentine's all-found message goes here.",
      // Paste a Spotify or YouTube link into `url` and set `enabled: true`
      music: { enabled: false, label: "Our Song", title: "", artist: "", url: "" }
    }
  ]
};
