"""Finalize Quarto HTML with shared navigation, clean search index, sitemap, robots, and RSS."""
from pathlib import Path
from html.parser import HTMLParser
from datetime import datetime
import json
import os
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
SITE_URL = "https://akifiips.github.io"


class ArticleText(HTMLParser):
    """Extract readable body text, skipping scripts, styles, TOC, header metadata, and references."""
    def __init__(self):
        super().__init__()
        self.in_main = False
        self.in_title = False
        self.skip_tags = 0
        self.skip_depth = 0
        self.skip_stack = []
        self.title = []
        self.text = []

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        cls = attr_map.get("class", "")
        el_id = attr_map.get("id", "")
        if tag == "main":
            self.in_main = True
        if tag == "title":
            self.in_title = True
        if tag in ("script", "style"):
            self.skip_tags += 1
        if self.skip_stack:
            self.skip_stack.append(tag)
        elif (
            el_id in ("title-block-header", "refs", "references", "TOC")
            or "article-toc" in cls
            or "quarto-title-meta" in cls
        ):
            self.skip_stack.append(tag)

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False
        if tag == "title":
            self.in_title = False
        if tag in ("script", "style"):
            self.skip_tags = max(0, self.skip_tags - 1)
        if self.skip_stack and self.skip_stack[-1] == tag:
            self.skip_stack.pop()

    def handle_data(self, data):
        if self.skip_tags or self.skip_stack:
            return
        if self.in_main:
            self.text.append(data)
        if self.in_title:
            self.title.append(data)


entries = []
sitemap_urls = []
rss_items = []

for path in sorted(OUT.rglob("*.html")):
    content = path.read_text(encoding="utf-8")
    relative_root = os.path.relpath(OUT, path.parent).replace(os.sep, "/")
    content = re.sub(
        r'href="[^"]*" data-site-link="([^"]*)"',
        lambda m: f'href="{relative_root}/{m.group(1)}" data-site-link="{m.group(1)}"',
        content,
    )
    if "assets/site.js" not in content:
        content = content.replace("</body>", f'<script src="{relative_root}/assets/site.js"></script></body>')
    path.write_text(content, encoding="utf-8")

    rel_posix = path.relative_to(OUT).as_posix()
    if rel_posix != "404.html":
        loc = f"{SITE_URL}/" if rel_posix == "index.html" else f"{SITE_URL}/{rel_posix}"
        sitemap_urls.append(loc)

    relative_path = path.relative_to(OUT)
    if "posts" in relative_path.parts and path.name == "index.html":
        parser = ArticleText()
        parser.feed(content)
        title = re.sub(r"\s*[—–-]\s*Akif Mustafa\s*$", "", " ".join(parser.title).strip())
        body_text = re.sub(r"\s+", " ", " ".join(parser.text)).strip()
        desc_match = re.search(r'<meta[^>]+name="description"[^>]+content="([^"]*)"', content)
        date_match = re.search(r'datetime="(\d{4}-\d{2}-\d{2})"', content)
        section = "Statistics Foundations" if "foundations" in relative_path.parts else "Biostatistics"
        entries.append({
            "title": title,
            "href": rel_posix,
            "section": section,
            "text": body_text[:12000],
        })
        rss_items.append({
            "title": title,
            "link": f"{SITE_URL}/{rel_posix}",
            "description": desc_match.group(1) if desc_match else body_text[:220],
            "date": date_match.group(1) if date_match else "",
        })

(OUT / "search-data.json").write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")
(OUT / ".nojekyll").touch()

# robots.txt
(OUT / "robots.txt").write_text(
    f"User-agent: *\nAllow: /\nSitemap: {SITE_URL}/sitemap.xml\n",
    encoding="utf-8",
)

# sitemap.xml
urlset = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
for loc in sitemap_urls:
    u = ET.SubElement(urlset, "url")
    ET.SubElement(u, "loc").text = loc
ET.ElementTree(urlset).write(OUT / "sitemap.xml", encoding="utf-8", xml_declaration=True)

# index.xml (RSS 2.0)
rss_items.sort(key=lambda x: x["date"], reverse=True)
rss = ET.Element("rss", version="2.0")
channel = ET.SubElement(rss, "channel")
ET.SubElement(channel, "title").text = "Akif Mustafa"
ET.SubElement(channel, "link").text = SITE_URL
ET.SubElement(channel, "description").text = "Statistics foundations and biostatistics writing by Akif Mustafa."
for item in rss_items:
    el = ET.SubElement(channel, "item")
    ET.SubElement(el, "title").text = item["title"]
    ET.SubElement(el, "link").text = item["link"]
    ET.SubElement(el, "guid").text = item["link"]
    ET.SubElement(el, "description").text = item["description"]
    if item["date"]:
        dt = datetime.strptime(item["date"], "%Y-%m-%d")
        ET.SubElement(el, "pubDate").text = dt.strftime("%a, %d %b %Y 00:00:00 +0000")
ET.ElementTree(rss).write(OUT / "index.xml", encoding="utf-8", xml_declaration=True)

print(f"Prepared {len(entries)} article(s) for search, sitemap, and RSS.")
