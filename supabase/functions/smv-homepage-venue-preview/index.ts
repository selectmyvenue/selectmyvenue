import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://selectmyvenue.com",
  "https://www.selectmyvenue.com",
]);
const cors = (origin: string | null) => ({
  "Vary": "Origin",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
});
const respond = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...cors(origin) },
  });
const clean = (value: unknown, max = 120) => String(value ?? "").trim().slice(0, max);
const norm = (value: unknown) => clean(value).toLowerCase()
  .replace(/gurugram/g, "gurgaon")
  .replace(/[^a-z0-9\s]/g, " ")
  .replace(/\s+/g, " ");
const normCity = (value: unknown) => {
  const city = norm(value);
  return city === "new delhi" ? "delhi" : city;
};

async function hash(value: string, key: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value + ":" + key));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function scoreVenue(venue: any, request: any) {
  const city = normCity(venue.city);
  if (!city || city !== normCity(request.city)) return null;

  const maxCapacity = Number(venue.capacity_max || 0);
  const minCapacity = Number(venue.capacity_min || 0);
  const guests = Number(request.guests || 0);
  const price = venue.price_min_per_person == null ? null : Number(venue.price_min_per_person);
  const budget = request.budgetPerPerson == null ? null : Number(request.budgetPerPerson);

  // Exclude only known hard conflicts. Unknown capacity or price stays eligible.
  if (guests && maxCapacity && maxCapacity < guests) return null;
  if (guests && minCapacity && minCapacity > guests) return null;
  if (budget !== null && price !== null && Number.isFinite(price) && price > budget) return null;

  let relevanceScore = 15;
  const matchReasons: string[] = ["City matches"];
  const needsConfirmation: string[] = [];

  if (request.area) {
    if (norm(venue.area) === norm(request.area) || norm(venue.area).includes(norm(request.area))) {
      relevanceScore += 10;
      matchReasons.push("Preferred locality matches");
    } else {
      needsConfirmation.push("Preferred locality differs; check travel distance");
    }
  } else {
    relevanceScore += 10;
  }

  if (guests && maxCapacity && maxCapacity >= guests && (!minCapacity || minCapacity <= guests)) {
    relevanceScore += 20;
    matchReasons.push("Published capacity fits guest count");
  } else if (!maxCapacity) {
    needsConfirmation.push("Capacity to confirm");
  }

  if (budget !== null && price !== null && Number.isFinite(price) && price <= budget) {
    relevanceScore += 20;
    matchReasons.push("Published starting price is within budget");
  } else if (price === null || !Number.isFinite(price)) {
    needsConfirmation.push("Price to confirm");
  }

  const eventTypes = Array.isArray(venue.event_types) ? venue.event_types.map(norm) : [];
  if (eventTypes.length && eventTypes.some((event: string) => event.includes(norm(request.eventType)))) {
    relevanceScore += 15;
    matchReasons.push("Event type is listed by venue");
  } else if (!eventTypes.length) {
    needsConfirmation.push("Event suitability to confirm");
  }

  if (request.venueType && norm(venue.venue_type).includes(norm(request.venueType))) {
    relevanceScore += 10;
    matchReasons.push("Venue type matches preference");
  }

  const food = norm(request.food);
  if (food === "veg" && venue.food_veg === true) {
    relevanceScore += 10;
    matchReasons.push("Vegetarian option listed");
  } else if (food === "non-veg" && venue.food_non_veg === true) {
    relevanceScore += 10;
    matchReasons.push("Non-vegetarian option listed");
  } else if (food === "both" && venue.food_veg === true && venue.food_non_veg === true) {
    relevanceScore += 10;
    matchReasons.push("Veg and non-veg options listed");
  } else if (food === "jain") {
    needsConfirmation.push("Jain food availability to confirm");
  }

  if (!needsConfirmation.length) {
    needsConfirmation.push("Confirm final quotation and event-date availability with venue");
  }

  return {
    ...venue,
    relevanceScore,
    matchReasons,
    needsConfirmation: [...new Set(needsConfirmation)],
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (origin && !allowedOrigins.has(origin)) return respond({ error: "Origin not allowed" }, 403, origin);
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return respond({ error: "Venue preview service is not configured" }, 503, origin);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return respond({ error: "Invalid request body" }, 400, origin);
  }

  const eventType = clean(body.eventType, 80);
  const city = clean(body.city, 30);
  const area = clean(body.area, 100);
  const guests = body.guests == null || body.guests === "" ? null : Number(body.guests);
  const budgetPerPerson = body.budgetPerPerson == null || body.budgetPerPerson === "" ? null : Number(body.budgetPerPerson);
  const venueType = clean(body.venueType, 80);
  const food = clean(body.food, 40);

  if (!eventType || !["Delhi", "Gurgaon"].includes(city)) {
    return respond({ error: "Select a valid event type and Delhi or Gurgaon/Gurugram" }, 400, origin);
  }
  if (guests !== null && (!Number.isInteger(guests) || guests < 1 || guests > 100000)) {
    return respond({ error: "Check the guest count" }, 400, origin);
  }
  if (budgetPerPerson !== null && (!Number.isFinite(budgetPerPerson) || budgetPerPerson < 0 || budgetPerPerson > 10000000)) {
    return respond({ error: "Check the per-person budget" }, 400, origin);
  }

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Reuse the existing public-search rate-limit table; no schema or CRM writes.
  const ip = clean(
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "unknown",
    120,
  );
  const ipHash = await hash("venue-preview:" + ip, serviceKey);
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count, error: rateError } = await db
    .from("smv_public_search_rate_limits")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);

  if (rateError) return respond({ error: "Venue preview is temporarily unavailable" }, 503, origin);
  if ((count || 0) >= 8) return respond({ error: "Too many searches. Please try again in a few minutes." }, 429, origin);

  const { error: limitError } = await db.from("smv_public_search_rate_limits").insert({ ip_hash: ipHash });
  if (limitError) return respond({ error: "Venue preview is temporarily unavailable" }, 503, origin);

  // This RPC is the authoritative public eligibility gate:
  // approved + verified + public_listing_enabled.
  const { data: rows, error: venueError } = await db.rpc("smv_public_venues");
  if (venueError || !Array.isArray(rows)) {
    return respond({ error: "Verified public venue inventory is unavailable" }, 503, origin);
  }

  const request = { eventType, city, area, guests, budgetPerPerson, venueType, food };
  const venues = rows
    .map((row: any) => row?.venue || row)
    .map((venue: any) => scoreVenue(venue, request))
    .filter(Boolean)
    .sort((a: any, b: any) => b.relevanceScore - a.relevanceScore)
    .slice(0, 12);

  // Deliberately no customer_enquiries insert/update and no contact data accepted.
  return respond({ success: true, venues }, 200, origin);
});
