/**
 * TravelIcons.jsx
 * Hand-crafted SVG icon set for the Travel feature.
 * All icons: 18 × 18 viewBox · strokeWidth 1.6 · round caps/joins · currentColor
 */

const BASE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1.6",
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

// ── Tab / Section icons ───────────────────────────────────────────────────────

/** ✈ Flights — commercial plane with contrail */
export function IcoFlights({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M2 11.5L7.5 9 5 4l1.5-.5 4 4.5 4-1.5a1.25 1.25 0 0 1 .5 2.4L11 10.5l-1 4.5-1.5.5-.5-4.5L2 11.5z"/>
      <path d="M2 15.2l2-.7M2 13.5l1.2-.4" strokeWidth="1.1" strokeDasharray="1.3 1" opacity=".5"/>
    </svg>
  );
}

/** 📅 Itinerary — calendar with a checkmark */
export function IcoItinerary({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <rect x="2" y="3" width="14" height="13" rx="2"/>
      <path d="M6 2v2M12 2v2M2 7h14"/>
      <path d="M5.5 11.5l2 2 4.5-4.5"/>
    </svg>
  );
}

/** 🪪 Travellers — passport booklet with photo area */
export function IcoTravellers({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M5 2h8a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2z"/>
      {/* Spine stripe */}
      <line x1="6.5" y1="2" x2="6.5" y2="17" strokeWidth="2.8" strokeOpacity=".1"/>
      {/* Photo circle */}
      <circle cx="11" cy="8.5" r="2.5"/>
      {/* Data lines */}
      <path d="M7.5 14h5M7.5 12h4"/>
    </svg>
  );
}

/** 👗 OOTD — three-star sparkle (glamour / style) */
export function IcoOOTD({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      {/* Large centre star */}
      <path d="M9 2l1.4 4.3h4.5L11 9l1.4 4.3L9 11 5.6 13.3 7 9 3.1 6.3h4.5L9 2z"/>
      {/* Small top-right sparkle */}
      <path d="M15 3.5l.5 1.5h1.5l-1.2.9.5 1.5-1.3-1-1.3 1 .5-1.5-1.2-.9H14.5L15 3.5z" strokeWidth="1.1"/>
      {/* Small bottom-left sparkle */}
      <path d="M4 12.5l.4 1.2h1.3l-1 .7.4 1.2-1.1-.8-1.1.8.4-1.2-1-.7h1.3L4 12.5z" strokeWidth="1.1"/>
    </svg>
  );
}

/** 🧳 Packing — rolling suitcase */
export function IcoPacking({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <rect x="3" y="6" width="12" height="9" rx="2"/>
      <path d="M6 6V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V6"/>
      <path d="M3 10.5h12"/>
      <path d="M6.5 10.5v4.5M11.5 10.5v4.5"/>
      <circle cx="6" cy="15.8" r="1" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="15.8" r="1" fill="currentColor" stroke="none"/>
      <path d="M7.5 3.5h3"/>
    </svg>
  );
}

// ── Itinerary category icons ──────────────────────────────────────────────────

/** 🚗 Transport */
export function IcoTransport({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M3 10.5L4.8 7h8.4l1.8 3.5"/>
      <rect x="2" y="10.5" width="14" height="4.5" rx="1.5"/>
      <circle cx="5.5" cy="15" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="12.5" cy="15" r="1.2" fill="currentColor" stroke="none"/>
      <path d="M2 12.5h14"/>
      <path d="M7 7V5.5h4V7"/>
    </svg>
  );
}

/** 🍽 Food & Drink — fork and knife */
export function IcoFood({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      {/* Fork */}
      <line x1="6" y1="2" x2="6" y2="5"/>
      <line x1="8" y1="2" x2="8" y2="5"/>
      <path d="M5.5 5a2.5 2.5 0 0 0 3 0"/>
      <line x1="7" y1="6.5" x2="7" y2="16"/>
      {/* Knife */}
      <path d="M13 2v3c.8.3 1.5 1 1.5 2V16"/>
    </svg>
  );
}

/** 🎯 Activity — compass rose */
export function IcoActivity({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="9" cy="9" r="7"/>
      <circle cx="9" cy="9" r="2.5"/>
      <path d="M9 2v2M9 14v2M2 9h2M14 9h2"/>
    </svg>
  );
}

/** 🏨 Hotel / Stay — building with lit windows */
export function IcoHotel({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <rect x="3" y="2" width="12" height="15" rx="1.2"/>
      <line x1="9" y1="2" x2="9" y2="17" strokeOpacity=".2"/>
      <rect x="5" y="5" width="2" height="2" rx=".4" fill="currentColor" stroke="none"/>
      <rect x="11" y="5" width="2" height="2" rx=".4" fill="currentColor" stroke="none"/>
      <rect x="5" y="9.5" width="2" height="2" rx=".4" fill="currentColor" stroke="none"/>
      <rect x="11" y="9.5" width="2" height="2" rx=".4" fill="currentColor" stroke="none"/>
      <path d="M7 17v-4.5h4V17"/>
    </svg>
  );
}

/** 😌 Free time — smile face */
export function IcoFreeTime({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="9" cy="9" r="7"/>
      <path d="M6 11a3.1 3.1 0 0 0 6 0" strokeWidth="1.6"/>
      <circle cx="6.5" cy="8" r=".9" fill="currentColor" stroke="none"/>
      <circle cx="11.5" cy="8" r=".9" fill="currentColor" stroke="none"/>
    </svg>
  );
}

/** ⋯ Other — three horizontal dots */
export function IcoOtherDots({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="currentColor">
      <circle cx="4.5" cy="9" r="1.4"/>
      <circle cx="9"   cy="9" r="1.4"/>
      <circle cx="13.5" cy="9" r="1.4"/>
    </svg>
  );
}

// ── Packing category icons ────────────────────────────────────────────────────

/** 📄 Documents — folded document */
export function IcoDocuments({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M4 2h7l3 3v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/>
      <path d="M11 2v3h3"/>
      <path d="M6 9h6M6 12h4"/>
    </svg>
  );
}

/** 👕 Clothing — T-shirt silhouette */
export function IcoClothing({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M6.5 2L2 5l2.5 2V15.5h11V7L18 5l-4.5-3"/>
      <path d="M6.5 2C8 4.5 10 4.5 11.5 2"/>
    </svg>
  );
}

/** 💻 Tech — laptop computer */
export function IcoTech({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <rect x="3" y="4" width="12" height="8" rx="1.5"/>
      <path d="M1 14h16"/>
      <path d="M5.5 12v2M12.5 12v2"/>
      <path d="M6 8.5h6M7 10.5h4"/>
    </svg>
  );
}

/** 🧴 Toiletries — water droplet */
export function IcoToiletries({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M9 3C9 3 3.5 9 3.5 12.5a5.5 5.5 0 0 0 11 0C14.5 9 9 3 9 3z"/>
      <path d="M7 13a2.2 2.2 0 0 0 2 1.5"/>
    </svg>
  );
}

/** 💊 Health — medical cross */
export function IcoHealth({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <rect x="6.5" y="2.5" width="5" height="13" rx="1.8"/>
      <rect x="2.5" y="6.5" width="13" height="5" rx="1.8"/>
    </svg>
  );
}

/** 📦 Other / Box */
export function IcoBoxPack({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M2 7l7-5 7 5v9H2z"/>
      <path d="M2 7l7 5 7-5"/>
      <path d="M9 12v4"/>
      <path d="M6.5 5.5L9 7.2l2.5-1.7"/>
    </svg>
  );
}

// ── Detail / inline icons ─────────────────────────────────────────────────────

/** 📍 Map pin — location */
export function IcoMapPin({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M9 2a5 5 0 0 1 5 5c0 4.2-5 9-5 9S4 11.2 4 7a5 5 0 0 1 5-5z"/>
      <circle cx="9" cy="7" r="1.8" fill="currentColor" stroke="none"/>
    </svg>
  );
}

/** 📝 Notes — lined notepad */
export function IcoNotepad({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M4 2h8l2 2v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/>
      <path d="M12 2v2h2"/>
      <path d="M6 8h6M6 11h6M6 14h4"/>
    </svg>
  );
}

/** 🌏 Globe — nationality */
export function IcoGlobe({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="9" cy="9" r="7"/>
      <path d="M9 2v14M2 9h14"/>
      <path d="M4.2 5.5a11 11 0 0 1 9.6 0"/>
      <path d="M4.2 12.5a11 11 0 0 0 9.6 0"/>
    </svg>
  );
}

/** 💎 Diamond — accessories */
export function IcoDiamond({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M9 16L2.5 8.5l2-5h9l2 5L9 16z"/>
      <path d="M2.5 8.5h13"/>
      <path d="M6.5 3.5l-1.5 5 4 7M11.5 3.5l1.5 5-4 7"/>
    </svg>
  );
}

/** 👟 Shoe — footwear */
export function IcoShoe({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M2 13.5v.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.5c-1.5-1.3-3.5-2-5-2H9L7.5 9l-1.5.5L2 13.5z"/>
      <path d="M7.5 11.5V9l3-5.5 2 1.5-3 5.5"/>
    </svg>
  );
}

/** ☁️ Weather — sun behind cloud */
export function IcoWeather({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="13" cy="5" r="2.5"/>
      <path d="M11 7.5A4 4 0 0 0 4 7.5v.5a3.5 3.5 0 0 0 0 7h8a2.5 2.5 0 0 0 0-5h-.3A4 4 0 0 0 11 7.5z"/>
    </svg>
  );
}

/** 💸 Wallet — expenses tab */
export function IcoWallet({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M5 4h10a1 1 0 0 1 1 1v1H4V5a1 1 0 0 1 1-1z"/>
      <rect x="2" y="6" width="14" height="10" rx="2"/>
      <rect x="11" y="10" width="4" height="3" rx="1"/>
      <circle cx="13" cy="11.5" r=".7" fill="currentColor" stroke="none"/>
    </svg>
  );
}

/** 👤 User — single person */
export function IcoUser({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="9" cy="6.5" r="3"/>
      <path d="M2.5 16c0-3.5 3-5 6.5-5s6.5 1.5 6.5 5"/>
    </svg>
  );
}

/** 👥 Members — two people */
export function IcoMembers({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <circle cx="6" cy="5.5" r="2.5"/>
      <path d="M1 15c0-3 2.2-4.5 5-4.5s5 1.5 5 4.5"/>
      <circle cx="13" cy="5.5" r="2"/>
      <path d="M15 15c0-2.2-1.5-3.8-3-4.5"/>
    </svg>
  );
}

/** 🏆 Trophy — 100 % complete */
export function IcoTrophy({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" {...BASE}>
      <path d="M5.5 2h7v5.5a3.5 3.5 0 0 1-7 0V2z"/>
      <path d="M5.5 4.5H4a2 2 0 0 0 1.5 2.5"/>
      <path d="M12.5 4.5H14a2 2 0 0 1-1.5 2.5"/>
      <path d="M9 12.5v3M7 15.5h4"/>
      <rect x="6.5" y="11" width="5" height="2" rx="1"/>
    </svg>
  );
}

/** ✓ Check — small checkmark for packing presets */
export function IcoCheckSmall({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6l3 3 5-5"/>
    </svg>
  );
}

/** → Arrow right */
export function IcoArrowRight({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7h8M8 4l3 3-3 3"/>
    </svg>
  );
}

/** 🚂 Train — TSHR / rail booking */
export function IcoTrain({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="2" width="12" height="11" rx="3"/>
      <path d="M3 9h12"/>
      <path d="M6 13l-1.5 3M12 13l1.5 3"/>
      <circle cx="6.5" cy="6" r="1" fill="currentColor" stroke="none"/>
      <circle cx="11.5" cy="6" r="1" fill="currentColor" stroke="none"/>
    </svg>
  );
}

/** 🏨 Hotel building — accommodation */
export function IcoHotelBuilding({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="14" height="12" rx="2"/>
      <path d="M2 8h14"/>
      <path d="M6 12h1M11 12h1M6 15h1M11 15h1"/>
      <path d="M7 4V2.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V4"/>
    </svg>
  );
}

/** 🗺 Tour — guided excursion */
export function IcoTour({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="7" r="3"/>
      <path d="M9 10v6"/>
      <path d="M6 13h6"/>
      <path d="M4 7a5 5 0 1 1 10 0"/>
    </svg>
  );
}
