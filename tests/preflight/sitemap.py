"""Read-only public audit. No credentials, submissions or cross-host requests."""
from html.parser import HTMLParser
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree
import re
import subprocess
import tempfile

SITE = "https://renova-dom.eu"
PUBLIC = {SITE + path for path in (
    "/", "/kalkulator", "/inspiracija", "/izvodaci", "/o-nama", "/pretplata",
    "/radim-sam", "/vanjski-radovi", "/vanjski-radovi/krov",
    "/vanjski-radovi/dvoriste", "/renovacija-po-gradovima",
)}
errors = []


def get(url, types):
    with tempfile.NamedTemporaryFile() as output:
        headers = subprocess.check_output([
            "curl", "--max-time", "25", "-sS", "-D", "-", "-o", output.name, url
        ]).decode("latin1").strip().split("\r\n\r\n")[-1]
        output.seek(0)
        data = output.read()
    status = headers.splitlines()[0]
    content = re.search(r"^content-type:\s*([^;\r\n]+)", headers, re.I | re.M)
    mime = content[1].lower() if content else ""
    tags = re.findall(r"^x-robots-tag:(.+)", headers, re.I | re.M)
    print(url, status, mime, tags)
    if status.split()[1] != "200" or mime not in types:
        errors.append((url, status, mime, re.findall(r"^location:(.+)", headers, re.I | re.M)))
    return data, tags


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.directives = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and values.get("rel") == "canonical":
            self.canonicals.append(values.get("href"))
        if tag == "meta" and values.get("name", "").lower() in ("robots", "googlebot"):
            self.directives.append(values.get("content", ""))


robots = RobotFileParser()
robots.parse(get(SITE + "/robots.txt", {"text/plain"})[0].decode().splitlines())
sitemap = SITE + "/sitemap.xml"
assert sitemap in (robots.site_maps() or []) and robots.can_fetch("Googlebot", sitemap)
root = ElementTree.fromstring(get(sitemap, {"application/xml", "text/xml"})[0])
ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
assert root.tag == ns + "urlset"
urls = [entry.findtext(ns + "loc") for entry in root]
if len(urls) != len(PUBLIC) or set(urls) != PUBLIC:
    errors.append(("Unexpected or missing URLs", set(urls) ^ PUBLIC))
for url in urls:
    if url not in PUBLIC:
        continue
    body, headers = get(url, {"text/html"})
    page = Metadata()
    page.feed(body.decode())
    allowed = robots.can_fetch("Googlebot", url)
    print("  canonical", page.canonicals, "meta", page.directives, "allowed", allowed)
    # The bare HTTPS origin and its root path identify the same resource.
    if page.canonicals == [SITE]:
        page.canonicals = [SITE + "/"]
    if (page.canonicals != [url] or not allowed or
            re.search(r"\b(noindex|none)\b", " ".join(headers + page.directives), re.I)):
        errors.append(url)
if errors:
    raise SystemExit(str(errors))
