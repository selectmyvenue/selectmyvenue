import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [home, header, directory, robots, sitemap, pagesCss, venueProfile] = await Promise.all([
  read("index.html"),
  read("public-header.js"),
  read("venues.js"),
  read("robots.txt"),
  read("sitemap.xml"),
  read("public-pages.css"),
  read("venue-profile-luxury.css")
]);

// UI rollback must preserve the homepage's SEO and enquiry functionality.
assert.match(home, /<h1[\s\S]*?<\/h1>/i, "Homepage must retain a primary H1");
assert.match(home, /id="customerEnquiryForm"/i, "Existing customer enquiry form must remain present");
assert.match(home, /rel="canonical"/i, "Homepage canonical metadata must remain");
assert.match(home, /property="og:image"/i, "Homepage social preview metadata must remain");
assert.doesNotMatch(home, /smv-immersive-luxury\.js|smv-homepage-premium\.js|smv-immersive-luxury\.css|smv-website-luxury-system\.css|smv-homepage-brand-experience\.css|smv-royal-celebration\.css|smv-celebration-experience\.css/, "Recent homepage-wide visual layers must be detached");

// Preserve shared header/mobile behaviour while detaching only the recent global visual injections.
assert.match(header, /shared-home-header\.css/, "Shared header styling must remain");
assert.match(header, /customer-mobile-20261001\.css/, "Customer mobile styling must remain");
assert.match(header, /mobile-ui-final-20261001\.css/, "Final mobile styling must remain");
assert.match(header, /initMenu\(\)/, "Mobile navigation handler must remain");
assert.match(header, /loadAIAssistant\(\)/, "AI assistant loading must remain");
assert.doesNotMatch(header, /smv-three-phase-completion\.css|smv-three-phase-visual-upgrade\.css|smv-website-luxury-system\.css/, "Recent site-wide visual CSS injections must be detached");

// Preserve venue discovery safeguards and SEO crawl signals.
assert.match(directory, /smv_public_venues/, "Directory must use the public venue RPC");
assert.match(directory, /venue_status.*approved/s, "Fallback query must retain approved venue gate");
assert.match(directory, /verification_status.*verified/s, "Fallback query must retain verified venue gate");
assert.match(directory, /public_listing_enabled.*true/s, "Fallback query must retain public listing gate");
assert.match(robots, /Sitemap:\s*https:\/\/selectmyvenue\.com\/sitemap\.xml/i, "robots.txt must reference the sitemap");
assert.match(sitemap, /<urlset[\s\S]*<\/urlset>/i, "Sitemap must remain a valid URL set");
assert.doesNotMatch(pagesCss, /smv-three-phase-completion\.css|smv-three-phase-visual-upgrade\.css|smv-royal-celebration\.css|smv-celebration-experience\.css/, "Public pages must not import the recent global visual layers");

// Venue profile-specific visual styling is intentionally preserved.
assert.match(venueProfile, /smv-website-luxury-system\.css/, "Venue profile styling must retain its existing dependency");

console.log("PASS UI-only rollback: homepage SEO and enquiry form preserved");
console.log("PASS Shared header, mobile navigation and AI assistant preserved");
console.log("PASS Venue discovery safeguards, robots and sitemap preserved");
console.log("PASS Recent site-wide visual layers detached from public pages");
console.log("PASS Venue profile styling preserved");
