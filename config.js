// ============================================================================
//  BOUQUET CONFIGURATION — Customize everything here!
//  Edit any text below, save, and commit to update your bouquet & letter.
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
  letter: {
    date: "", // Optional date stamp shown beside the occasion (e.g., "December 18, 2026")
    greeting: "Dearest,",
    paragraphs: [
      "Real flowers are wonderful, even if they fade after a week. So I wanted to wrap a few pink oriental lilies in violet paper that will stay in bloom for as long as you want to come back and look at them.",
      "Every petal here was placed slowly, the way I find myself thinking of you in the quiet moments between ordinary days—soft, vivid, and unmistakable from across the room.",
      "There is no grand occasion behind this, only the quiet certainty that you deserve something made with patience and kept just for you, untouched by time or distance.",
      "Whenever you need a small reminder that you are cherished, open this ribbon again—the lilies will still be right here waiting."
    ],
    closing: "With all my heart,",
    signature: "Yours Always",
    postscript: "P.S. Tap any lily bloom in the bouquet for a little secret.",
    photo: {
      src: "",     // Optional image URL or path in ./public/ (e.g., "./photo.jpg")
      caption: ""  // Optional handwritten caption below the keepsake photo
    }
  },

  // Optional multi-note keepsake mode: uncomment to add dated notes alongside `letter`
  // (when `notes` has 2+ items, Previous / Next buttons appear in the letter card):
  // notes: [
  //   {
  //     occasion: "Anniversary",
  //     date: "December 18, 2026",
  //     greeting: "My Love,",
  //     paragraphs: ["..."],
  //     closing: "Forever yours,",
  //     signature: "Yours Always",
  //     postscript: "",
  //     photo: { src: "./memory.jpg", caption: "Our favorite evening" }
  //   }
  // ],

  // 5 short romantic whispers — one for each of the 5 lily blooms/buds
  bloomWhispers: [
    "Pink oriental lilies mean warmth and quiet devotion—just like the way you soften every room you walk into.",
    "This bloom is for every late-night conversation I never wanted to end.",
    "Even across miles or busy weeks, you are still my favorite thought to come home to.",
    "A little bud still opening—just like all the good days still ahead of us.",
    "If I could hand you a real bouquet every morning, it would still fall short of how glad I am that you are here."
  ],

  // Whisper shown when tapping one of the 3 closed lily buds
  budWhisper: "Still blooming—just like everything ahead of us.",

  // Secret bonus message revealed once all 5 lily whispers have been discovered
  allWhispersFound: "You found every hidden whisper ♥ — every petal was made for you.",

  // Optional music mini-player docked at the bottom corner.
  // Paste ANY Spotify link (track, album, or playlist) OR ANY YouTube link
  // (youtube.com/watch?v=..., youtu.be/..., or youtube.com/shorts/...) into `url`.
  // Set `enabled: false` if you prefer to hide the music player completely.
  music: {
    enabled: true,
    label: "Our Song",
    title: "From The Start",
    artist: "Laufey",
    url: "https://open.spotify.com/track/43iIQbw5hx986dUEZbr3eN"
  }
};
