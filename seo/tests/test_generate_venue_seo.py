import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "generate_venue_seo.py"
SPEC = importlib.util.spec_from_file_location("generate_venue_seo", MODULE_PATH)
generator = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(generator)


class VendorSitemapTests(unittest.TestCase):
    def test_refresh_only_valid_public_responses(self):
        from io import BytesIO
        from unittest.mock import patch
        ns = generator.SITEMAP_NS
        root = generator.ET.Element(f"{{{ns}}}urlset")
        for url in (generator.SITE+"/vendors.html", generator.VENDOR_PREFIX+"old"):
            item = generator.ET.SubElement(root, f"{{{ns}}}url")
            generator.ET.SubElement(item, f"{{{ns}}}loc").text = url
        key = "11111111-1111-4111-8111-111111111111"
        with patch.object(generator.urllib.request, "urlopen") as opening:
            opening.side_effect = [TimeoutError(), BytesIO(b'{"ids":["bad"]}'),
                                   BytesIO(json.dumps({"ids":[key]}).encode())]
            for _ in range(2):
                self.assertEqual(generator.sync_vendor_profiles(root), set())
                self.assertEqual(len(root), 2)
            self.assertEqual(generator.sync_vendor_profiles(root), {generator.VENDOR_PREFIX+key})
            self.assertEqual(len(root), 1)
            self.assertEqual(root[0][0].text, generator.SITE+"/vendors.html")


class SitemapDeduplicationTests(unittest.TestCase):
    def test_duplicate_urls_are_removed_without_losing_first_entry_metadata(self):
        ns = generator.SITEMAP_NS
        root = generator.ET.Element(f"{{{ns}}}urlset")
        for url, lastmod in (
            ("https://selectmyvenue.com/venue.html?id=one", "2026-10-01"),
            ("https://selectmyvenue.com/venues.html", "2026-10-02"),
            ("https://selectmyvenue.com/venue.html?id=one", "2026-10-03"),
        ):
            item = generator.ET.SubElement(root, f"{{{ns}}}url")
            generator.ET.SubElement(item, f"{{{ns}}}loc").text = url
            generator.ET.SubElement(item, f"{{{ns}}}lastmod").text = lastmod

        removed = generator.deduplicate_sitemap_entries(root)
        urls = [
            (item.find(f"{{{ns}}}loc").text, item.find(f"{{{ns}}}lastmod").text)
            for item in root
        ]

        self.assertEqual(removed, 1)
        self.assertEqual(len(urls), 2)
        self.assertEqual(urls[0], ("https://selectmyvenue.com/venue.html?id=one", "2026-10-01"))
        self.assertEqual(urls[1][0], "https://selectmyvenue.com/venues.html")


class PublicVenueEligibilityTests(unittest.TestCase):
    def test_public_rpc_projection_uses_name_and_real_location(self):
        # The live smv_public_venues RPC exposes only its public projection;
        # internal approval/verification columns are not part of its response.
        venue = {
            "id": "11111111-1111-4111-8111-111111111111",
            "venue_name": "Sample Banquet",
            "area": "Sector 29",
            "city": "Gurugram",
        }
        self.assertTrue(generator.is_public(venue))

    def test_excludes_rows_without_name_or_location(self):
        self.assertFalse(generator.is_public({"venue_name": "", "area": "Sector 29"}))
        self.assertFalse(generator.is_public({"venue_name": "Sample Banquet"}))
        self.assertFalse(generator.is_public({"venue_name": "Sample Banquet", "area": "", "city": ""}))
        self.assertTrue(generator.is_public({"venue_name": "Sample Banquet", "area": "Sector 29"}))
        self.assertTrue(generator.is_public({"venue_name": "Sample Banquet", "city": "Gurugram"}))

    def test_focus_market_prioritizes_delhi_and_gurgaon_aliases(self):
        self.assertEqual(generator.focus_market({"city": "Delhi", "area": "Chhatarpur"}), "Delhi")
        self.assertEqual(generator.focus_market({"city": "New Delhi", "area": "South Delhi"}), "Delhi")
        self.assertEqual(generator.focus_market({"city": "Gurgaon", "area": "Sector 29"}), "Gurgaon")
        self.assertEqual(generator.focus_market({"city": "Gurugram", "area": "Sector 56"}), "Gurgaon")

    def test_focus_market_does_not_misclassify_other_or_ambiguous_ncr_locations(self):
        self.assertIsNone(generator.focus_market({"city": "Noida", "area": "Delhi NCR"}))
        self.assertIsNone(generator.focus_market({"city": "Faridabad", "area": "Delhi NCR"}))
        self.assertIsNone(generator.focus_market({"city": "Delhi", "area": "Kundli"}))
        self.assertIsNone(generator.focus_market({"city": "Delhi", "area": "Sonipat"}))
        self.assertIsNone(generator.focus_market({"city": "Gurgaon", "area": "Noida"}))
        self.assertIsNone(generator.focus_market({"city": "Delhi NCR", "area": "Sector 29"}))
        self.assertIsNone(generator.focus_market({"city": "", "area": "NCR"}))

    def test_generated_page_redirects_to_real_profile_and_captures_attribution(self):
        venue = {
            "id": "11111111-1111-4111-8111-111111111111",
            "venue_name": "Sample Banquet",
            "area": "Sector 29",
            "city": "Gurugram",
            "venue_type": "Banquet Hall",
            "capacity_max": 300,
            "price_min_per_person": 1500,
        }
        page = generator.venue_page(venue, "https://selectmyvenue.com/venue-pages/sample-banquet-11111111/")
        self.assertIn("venue.html?id=11111111-1111-4111-8111-111111111111", page)
        self.assertIn('http-equiv="refresh" content="0;url=https://selectmyvenue.com/venue.html?id=11111111-1111-4111-8111-111111111111"', page)
        self.assertIn("location.replace(destination.toString())", page)
        self.assertIn('name="robots" content="noindex,follow"', page)
        self.assertIn('rel="canonical" href="https://selectmyvenue.com/venue.html?id=11111111-1111-4111-8111-111111111111"', page)
        self.assertIn("smv-traffic-attribution-v1", page)
        self.assertIn("saved.landing_title", page)
        self.assertIn('saved.source="SEO - Organic"', page)
        self.assertIn('name="description"', page)
        self.assertIn('rel="canonical"', page)
        self.assertIn("Sample Banquet", page)
        self.assertIn("Venue profile", page)
        self.assertEqual(generator.venue_profile_url(venue["id"]), "https://selectmyvenue.com/venue.html?id=11111111-1111-4111-8111-111111111111")
        self.assertIn(generator.GENERATED_MARKER, page)
        self.assertNotIn("Verified venue listing", page)
        self.assertNotIn("approved public listing", page)

    def test_generated_json_ld_is_valid_and_uses_only_supported_location_facts(self):
        venue = {
            "id": "11111111-1111-4111-8111-111111111111",
            "venue_name": "Sample Banquet",
            "area": "Sector 29",
            "city": "Gurugram",
            "venue_type": "Banquet Hall",
        }
        page = generator.venue_page(venue, "https://selectmyvenue.com/venue-pages/sample-banquet-11111111/")
        match = re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
        self.assertIsNotNone(match)
        schema = json.loads(match.group(1))
        self.assertEqual(schema["@type"], "LocalBusiness")
        self.assertEqual(schema["address"]["addressLocality"], "Gurugram")
        self.assertNotIn("additionalType", schema)

        broad_city_page = generator.venue_page(
            {
                "id": "22222222-2222-4222-8222-222222222222",
                "venue_name": "Gurgaon Sample Venue",
                "area": "Gurgaon",
                "city": "Delhi NCR",
            },
            "https://selectmyvenue.com/venue-pages/gurgaon-sample-22222222/",
        )
        self.assertIn("Gurgaon", broad_city_page)
        self.assertNotIn("Gurgaon, Delhi NCR", broad_city_page)
        broad_match = re.search(r'<script type="application/ld\+json">(.*?)</script>', broad_city_page, re.S)
        self.assertIsNotNone(broad_match)
        broad_schema = json.loads(broad_match.group(1))
        self.assertEqual(broad_schema["address"]["addressLocality"], "Gurgaon")

    def test_description_html_is_cleaned_and_city_is_not_repeated(self):
        venue = {
            "id": "33333333-3333-4333-8333-333333333333",
            "venue_name": "Sample Banquet",
            "area": "Sector 89A, Gurgaon",
            "city": "Gurgaon",
            "description": "<p>Beautiful wedding venue</p><div>with family dining</div> &amp; celebrations",
        }
        page = generator.venue_page(venue, "https://selectmyvenue.com/venue-pages/sample-banquet-33333333/")
        self.assertIn("Sample Banquet in Sector 89A, Gurgaon | Select My Venue", page)
        self.assertNotIn("Sector 89A, Gurgaon, Gurgaon", page)
        self.assertIn('content="Beautiful wedding venue with family dining &amp; celebrations"', page)
        self.assertNotIn("&lt;p&gt;", page)
        meta = re.search(r'<meta name="description" content="([^"]*)"', page)
        self.assertIsNotNone(meta)
        self.assertLessEqual(len(meta.group(1)), 160)

    def test_prunes_only_stale_pages_marked_as_generator_owned(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "venue-pages"
            stale = output / "stale-venue"
            current = output / "current-venue"
            manual = output / "manual-page"
            for directory in (stale, current, manual):
                directory.mkdir(parents=True)
            (stale / "index.html").write_text(generator.GENERATED_MARKER + "<html></html>", encoding="utf-8")
            (current / "index.html").write_text(generator.GENERATED_MARKER + "<html></html>", encoding="utf-8")
            (manual / "index.html").write_text("<html>Do not delete</html>", encoding="utf-8")

            removed = generator.prune_stale_generated_pages(output, {"current-venue"})

            self.assertEqual(removed, 1)
            self.assertFalse(stale.exists())
            self.assertTrue(current.exists())
            self.assertTrue(manual.exists())

    def test_schema_does_not_invent_locality_when_listing_has_no_location(self):
        venue = {
            "id": "22222222-2222-4222-8222-222222222222",
            "venue_name": "Sample Banquet",
        }
        page = generator.venue_page(venue, "https://selectmyvenue.com/venue-pages/sample-banquet-22222222/")
        self.assertIn('"addressCountry": "IN"', page)
        self.assertNotIn('"addressLocality"', page)
        self.assertNotIn("in Delhi NCR", page)
        self.assertIn("Location details on request", page)


if __name__ == "__main__":
    unittest.main()
