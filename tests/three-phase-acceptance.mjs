import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [home, header, directory, robots, sitemap, css, visual] = await Promise.all([
  read("index.html"),
  read("public-header.js"),
  read("venues.js"),
  read("robots.txt"),
  read("sitemap.xml"),
  read("smv-three-phase-completion.css"),
  read("smv-three-phase-visual-upgrade.css")
]);

// Phase 1 — homepage trust, visual system and conversion entry points.
assert.match(home, /<h1[\s\S]*?<\/h1>/i, "Homepage must retain a primary H1");
assert.match(home, /id="featuredVenues"/i, "Homepage featured venue discovery section must remain installed");
assert.match(home, /id="customerEnquiryForm"/i, "Existing customer enquiry form must remain present");
assert.match(home, /hero-bright-wedding-v2\.webp/, "Homepage must use its event-led hero imagery");

// Phase 2 — discovery transparency and safe public inventory.
assert.match(directory, /smv_public_venues/, "Directory must use the public venue RPC");
assert.match(directory, /venue_status.*approved/s, "Fallback query must retain approved venue gate");
assert.match(directory, /verification_status.*verified/s, "Fallback query must retain verified venue gate");
assert.match(directory, /public_listing_enabled.*true/s, "Fallback query must retain public listing gate");
assert.match(directory, /LISTING DETAILS · \$\{completeness\}\/8 PROVIDED/, "Cards must disclose listing information coverage");
assert.match(directory, /data-empty-clear/, "Zero-result state must offer a clear-filter action");
assert.match(directory, /compare\.length<3/, "Comparison must remain limited to three venues");

// Phase 3 — crawl and page experience signals.
assert.match(home, /<link[^>]+rel="canonical"[^>]+https:\/\/selectmyvenue\.com\//i, "Homepage canonical must remain");
assert.match(home, /property="og:image"[\s\S]{0,180}hero-bright-wedding-v2\.webp/i, "Homepage social preview should use event imagery");
assert.match(robots, /Sitemap:\s*https:\/\/selectmyvenue\.com\/sitemap\.xml/i, "robots.txt must reference the sitemap");
assert.match(sitemap, /<urlset[\s\S]*<\/urlset>/i, "Sitemap must remain a valid URL set");

// Shared presentation layer must load without changing the existing header or form handlers.
assert.match(header, /smv-three-phase-completion\.css/, "Shared public pages must load the completion stylesheet");
assert.match(header, /smv-three-phase-visual-upgrade\.css/, "Shared public pages must load the visible experience upgrade");
assert.match(visual, /#featuredVenues \.venue-card:hover/, "Homepage venue cards must have visible interactive polish");
assert.match(visual, /\.search-landing-hero/, "Delhi and Gurgaon SEO landing pages must share the premium hero treatment");
assert.match(visual, /\.cta-card h2/, "SEO landing pages must share the premium conversion treatment");
assert.match(css, /prefers-reduced-motion/, "New visual layer must respect reduced-motion preferences");
assert.match(css, /smv-home-enquiry-edge/, "Homepage fixed enquiry CTA must stay inside the viewport");

console.log("PASS Phase 1 homepage experience and enquiry preservation");
console.log("PASS Phase 2 verified discovery, completeness disclosure and recovery");
console.log("PASS Phase 3 canonical, social preview, sitemap and robots signals");
console.log("PASS Shared responsive, accessibility and reduced-motion polish");
