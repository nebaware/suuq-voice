// Seed CLI: reset the store with demo data and starter listings.
//   node scripts/seed.js           -> seeds DATA_DIR (default ./.data)
//   DATA_DIR=./.data npm run seed

import { initStore, saveStore, getState } from "../backend/src/core/store.js";
import { seedState, seedListings } from "../backend/src/core/seed.js";
import { createDirect } from "../backend/src/services/listings.js";

const env = { DATA_DIR: process.env.DATA_DIR || "./.data" };

const state = await initStore(env);
seedState(state);
seedListings(state, { listingsService: { createDirect: (input) => createDirect(state, input) } });
await saveStore(env);
console.log("Seeded:", {
  users: Object.keys(state.users).length,
  fixtures: Object.keys(state.fixtures).length,
  listings: Object.keys(state.listings).length,
  location: env.DATA_DIR + "/state.json",
});
