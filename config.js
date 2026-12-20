// ============================================================================
//  Bouquet settings: all the text on the page lives here.
//  Edit it, save and commit to update the bouquet and the letter.
// ============================================================================

window.BOUQUET_CONFIG = {
  // Browser tab title
  pageTitle: "For You — Pink Oriental Lilies",

  // Header text shown above the bouquet
  headerEyebrow: "A Little Garden, Just For You",
  headerSubtitle: "Pink oriental lilies wrapped in violet & a note tucked inside",

  // Recipient, sender, and occasion badge inside the letter
  recipient: "My Love",
  sender: "Yours Always",
  occasion: "Just Because",

  // The tucked-in letter (opens when clicking the envelope or "Open Letter")
  // Write it as `pages`: each page is a list of paragraphs, and you decide where
  // every page ends. The greeting and photo sit on page 1, and the closing,
  // signature and P.S. sit on the last page. "Next" / "Back" buttons (and swipe
  // on phones) appear automatically once there are 2 or more pages.
  letter: {
    date: "", // Optional date stamp shown beside the occasion (e.g., "December 18, 2026")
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
      src: "",     // Optional image URL or path in ./public/ (e.g., "./photo.jpg")
      caption: ""  // Optional handwritten caption below the keepsake photo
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

  // Whisper shown when tapping one of the closed lily buds
  budWhisper: "Still blooming, like everything ahead of us.",

  // Message shown once all 5 lily whispers have been found
  allWhispersFound: "You found every hidden whisper ♥ Every petal was made for you.",

  // Optional music mini-player docked at the bottom corner.
  // Paste ANY Spotify link (track, album, or playlist) OR ANY YouTube link
  // (youtube.com/watch?v=..., youtu.be/..., or youtube.com/shorts/...) into `url`.
  // Set `enabled: false` to hide the music player.
  music: {
    enabled: true,
    label: "Our Song",
    title: "From The Start",
    artist: "Laufey",
    url: "https://open.spotify.com/track/43iIQbw5hx986dUEZbr3eN"
  }
};
