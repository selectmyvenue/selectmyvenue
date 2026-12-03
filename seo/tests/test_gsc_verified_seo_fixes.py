import html as html_lib
import pathlib
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[2]
SITEMAP = ROOT / "sitemap.xml"


class GscVerifiedSeoFixTests(unittest.TestCase):
    def test_audited_static_titles_and_descriptions_fit_snippet_limits(self):
        pages = (
            "index.html",
            "venues-in-gurgaon.html",
            "banquet-halls-in-delhi.html",
            "banquet-halls-in-gurgaon.html",
            "banquet-halls-in-noida.html",
            "party-halls-in-delhi.html",
            "party-halls-in-gurgaon.html",
            "party-halls-in-noida.html",
            "venues.html",
            "venues-for-every-event-delhi-ncr.html",
            "wedding-venues-in-delhi.html",
        )
        for name in pages:
            html = (ROOT / name).read_text(encoding="utf-8")
            title = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
            description = re.search(
                r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)',
                html,
                re.I | re.S,
            )
            self.assertIsNotNone(title, name)
            self.assertIsNotNone(description, name)
            title_text = re.sub(r"\s+", " ", html_lib.unescape(title.group(1))).strip()
            self.assertLessEqual(len(title_text), 60, name)
            self.assertLessEqual(len(description.group(1)), 160, name)

    def test_venue_profiles_have_early_clean_canonical_and_invalid_ids_are_noindex(self):
        html = (ROOT / "venue.html").read_text(encoding="utf-8")
        robots_position = html.index('<meta name="robots"')
        early_script_position = html.index('canonical.id = "venueCanonical"')
        self.assertLess(robots_position, early_script_position)
        self.assertIn('canonical.href = "https://selectmyvenue.com/venue.html?id=" + encodeURIComponent(id);', html)
        self.assertIn('robots.setAttribute("content", "noindex,follow")', html)

    def test_profile_url_parameters_are_removed_after_quote_intent_is_captured(self):
        js = (ROOT / "venue-profile.js").read_text(encoding="utf-8")
        capture = js.index('const autoQuote = params.get("quote") === "1";')
        cleanup = js.index('cleanParams.delete("quote");')
        self.assertLess(capture, cleanup)
        self.assertIn('cleanParams.delete("pv");', js)
        self.assertIn('window.history.replaceState', js)

    def test_dynamic_profile_metadata_is_bounded(self):
        js = (ROOT / "venue-profile.js").read_text(encoding="utf-8")
        self.assertIn('const maxName = 60 - suffix.length;', js)
        self.assertIn('const maxLength = 155;', js)
        self.assertIn('buildVenueSeoTitle(name)', js)
        self.assertIn('buildVenueMetaDescription(name,location)', js)

    def test_city_pages_link_to_real_public_profiles(self):
        expected = {
            "wedding-venues-in-delhi.html": (
                "fd910df3-a01b-40bf-969a-9f0ee5bfc92c",
                "2e50fb82-d85f-4c14-8640-ab6a92641404",
                "416d7571-1b79-4723-bc99-8b236826699d",
            ),
            "banquet-halls-in-delhi.html": (
                "2ca7f0d4-2b46-473f-a733-1a703ce78aa2",
                "b9b4fab8-91ef-4932-90f6-0c6517a7facb",
                "8d364f9e-c67a-4205-b2fa-3126a6c50071",
            ),
            "banquet-halls-in-gurgaon.html": (
                "7d47f088-ceea-43fa-8ddc-1cbbc5259ff8",
                "be0988e8-5e9c-4668-ae25-4d2ecf5dc7dd",
                "a8684463-d451-429c-bcf8-7df02ae85e17",
            ),
        }
        for page, ids in expected.items():
            html = (ROOT / page).read_text(encoding="utf-8")
            for venue_id in ids:
                self.assertIn(f"venue.html?id={venue_id}", html, page)

    def test_broad_delhi_ncr_wedding_page_routes_to_city_specific_pages(self):
        html = (ROOT / "venues-for-wedding-delhi-ncr.html").read_text(encoding="utf-8")
        self.assertIn('href="wedding-venues-in-delhi.html"', html)
        self.assertIn('href="wedding-venues-in-gurgaon.html"', html)

    def test_sitemap_keeps_profile_urls_clean_and_refreshes_changed_pages(self):
        root = ET.parse(SITEMAP).getroot()
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        entries = {}
        for node in root.findall("sm:url", ns):
            loc = node.findtext("sm:loc", namespaces=ns)
            lastmod = node.findtext("sm:lastmod", namespaces=ns)
            if loc:
                self.assertNotIn(loc, entries)
                entries[loc] = lastmod
        for page in (
            "wedding-venues-in-delhi.html",
            "banquet-halls-in-delhi.html",
            "banquet-halls-in-gurgaon.html",
            "venues-for-wedding-delhi-ncr.html",
        ):
            self.assertEqual(entries["https://selectmyvenue.com/" + page], "2026-12-03")
        profile_urls = [url for url in entries if "/venue.html?" in url]
        self.assertTrue(profile_urls)
        for url in profile_urls:
            self.assertIn("?id=", url)
            self.assertNotIn("&pv=", url)
            self.assertNotIn("&quote=", url)
            self.assertEqual(entries[url], "2026-12-03")


if __name__ == "__main__":
    unittest.main()
