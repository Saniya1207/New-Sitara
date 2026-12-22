/**
 * Project-wide configuration & feature flags for New Sitara Customer QR Menu.
 * Pages read these flags dynamically and never hardcode restaurant details.
 */
export const CONFIG = {
  RESTAURANT_NAME: "New Sitara Restaurant & Caterers",
  TAGLINE: "Good Food • Good Mood",
  WHATSAPP: "918830535029",
  PHONE_DISPLAY: "88305 35029",
  CITY: "Nallasopara",
  ADDRESS: "",          // placeholder until owner provides
  TIMINGS: "",          // placeholder until owner provides
  INSTAGRAM_URL: "",
  FACEBOOK_URL: "",
  ORDER_LIST: true,     // true = "+" buttons, Add to Order, My Order List page, cart badge. false = pure view-only menu
  CURRENCY: "₹",
  FIRESTORE_PROJECT_ID: "new-sitara-e2669",
  FIRESTORE_MENU_DOC: "menu/main",
};
