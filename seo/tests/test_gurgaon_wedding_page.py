import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGE = ROOT / "wedding-venues-in-gurgaon.html"
GENERAL_PAGE = ROOT / "venues-in-gurgaon.html"


class GurgaonWeddingSeoPageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = PAGE.read_text(encoding="utf-8")
        cls.general = GENERAL_PAGE.read_text(encoding="utf-8")

    def test_page_has_distinct_search_intent_and_canonical_metadata(self):
        self.assertIn("<title>Wedding Venues in Gurgaon | Select My Venue</title>", self.page)
        self.assertIn('name="description"', self.page)
        self.assertIn('href="https://selectmyvenue.com/wedding-venues-in-gurgaon.html"', self.page)
        self.assertIn("<h1>Wedding Venues in Gurgaon for Your Celebration</h1>", self.page)
        self.assertNotIn("<title>Wedding Venues in Gurgaon | Select My Venue</title>", self.general)

    def test_page_has_useful_local_and_event_specific_content(self):
        for phrase in ("Gurgaon (Gurugram)", "Banquet halls", "Hotels & resorts", "Farmhouses & lawns",
                       "Sector 48", "Sector 72", "Sector 89A", "Sector 92", "guest capacity",
                       "complete package", "parking"):
            self.assertIn(phrase.lower(), self.page.lower())

    def test_public_venue_links_match_visible_listing_cards(self):
        venue_ids = (
            "2a1919ff-2519-4de0-ac47-2ead7ba14259",
            "be0988e8-5e9c-4668-ae25-4d2ecf5dc7dd",
            "a8684463-d451-429c-bcf8-7df02ae85e17",
            "8a458605-b7c2-4d35-8a6a-ae1dfe8e952f",
        )
        for venue_id in venue_ids:
            self.assertIn(f'venue.html?id={venue_id}', self.page)

    def test_structured_data_matches_visible_listings_and_faqs(self):
        match = re.search(r'<script type="application/ld\+json">\s*(.*?)\s*</script>', self.page, re.S)
        self.assertIsNotNone(match)
        data = json.loads(match.group(1))
        graph = data["@graph"]
        item_list = next(item for item in graph if item["@type"] == "ItemList")
        self.assertEqual(len(item_list["itemListElement"]), 4)
        faq = next(item for item in graph if item["@type"] == "FAQPage")
        self.assertEqual(len(faq["mainEntity"]), 4)
        for question in faq["mainEntity"]:
            self.assertIn(question["name"], self.page)

    def test_page_links_to_related_gurgaon_searches(self):
        for target in ("banquet-halls-in-gurgaon.html", "venues-in-gurgaon.html", "wedding-venues-delhi-ncr.html"):
            self.assertIn(target, self.page)


if __name__ == "__main__":
    unittest.main()
