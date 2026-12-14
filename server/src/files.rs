//! Finds the file behind a clean path and picks the representation to send:
//! the Markdown twin, a precompressed copy, or the file itself.

use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use crate::http::{Body, Response, http_date};

/// The MCP tools read whole files into memory: the pages' Markdown is a few kilobytes.
const MAX_TEXT_BYTES: u64 = 1024 * 1024;

pub struct Site {
    /// Canonical web root: every served path must stay under it.
    pub root: PathBuf,
}

/// What the client said it can take.
pub struct Wants<'a> {
    pub accept: &'a str,
    pub accept_encoding: &'a str,
    pub if_none_match: Option<&'a str>,
    pub user_agent: &'a str,
}

impl Site {
    /// The file a clean path names: the cover is index.html, /work is work.html,
    /// and a folder with an index.html answers for itself.
    pub fn resolve(&self, segments: &[String]) -> Option<PathBuf> {
        let mut path = self.root.clone();
        path.extend(segments);
        let candidates = match segments.last() {
            None => vec![path.join("index.html")],
            Some(last) => vec![path.clone(), path.with_file_name(format!("{last}.html")), path.join("index.html")],
        };
        candidates.into_iter().find(|candidate| self.is_servable(candidate))
    }

    /// A regular file whose real path, symlinks resolved, is still under the root.
    fn is_servable(&self, path: &Path) -> bool {
        fs::canonicalize(path)
            .ok()
            .filter(|real| real.starts_with(&self.root))
            .and_then(|real| fs::metadata(real).ok())
            .is_some_and(|meta| meta.is_file())
    }

    /// Builds the answer for `file` with the given status (200, or 404 for the not-found page).
    pub fn respond(&self, file: &Path, status: u16, url_path: &str, wants: &Wants) -> Response {
        let is_html = extension(file) == "html";
        let mut chosen = file.to_path_buf();
        let mut content_type = content_type(file);
        let mut variant = "";

        // The Markdown twin sits next to the page: about.html and about.md. The 404 has one too,
        // so an agent that asked for Markdown reads why the page is missing. An agent fetching a
        // page for a person gets it too when it takes any format, but never when it names HTML.
        if is_html && wants_markdown(wants) {
            let twin = file.with_extension("md");
            if self.is_servable(&twin) {
                chosen = twin;
                content_type = "text/markdown; charset=utf-8";
                variant = "md";
            }
        }

        let mut encoding = None;
        if is_compressible(content_type) {
            for (name, suffix) in [("br", ".br"), ("gzip", ".gz")] {
                let copy = with_suffix(&chosen, suffix);
                if accepts_encoding(wants.accept_encoding, name) && self.is_servable(&copy) {
                    chosen = copy;
                    encoding = Some(name);
                    break;
                }
            }
        }

        let (Ok(handle), Ok(meta)) = (File::open(&chosen), fs::metadata(&chosen)) else {
            return Response::text(500, "Internal Server Error\n");
        };
        let modified = meta.modified().unwrap_or(UNIX_EPOCH);
        let mtime = modified.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        let etag = format!("\"{:x}-{:x}{}{}\"", meta.len(), mtime, tag(variant), tag(encoding.unwrap_or("")));

        let mut headers = vec![("Content-Type", content_type.to_string())];
        if let Some(encoding) = encoding {
            headers.push(("Content-Encoding", encoding.to_string()));
        }
        if is_html {
            headers.push(("Vary", "Accept, Accept-Encoding, User-Agent".to_string()));
        } else if is_compressible(content_type) {
            headers.push(("Vary", "Accept-Encoding".to_string()));
        }
        headers.push(("ETag", etag.clone()));
        headers.push(("Last-Modified", http_date(modified)));
        headers.push(("Cache-Control", cache_control(url_path, status).to_string()));
        if self.is_photo(file) {
            headers.push(("X-Robots-Tag", "noindex".to_string()));
        }
        if status == 200 && content_type.starts_with("text/markdown") {
            if let Some(page) = self.page_of_twin(file) {
                headers.push(("Link", format!("<{page}>; rel=\"canonical\"")));
            }
        } else if status == 200 && is_html {
            headers.push(("Link", self.page_links(file)));
        }
        headers.extend(self.common_headers());

        if status == 200 && wants.if_none_match.is_some_and(|tags| etag_matches(tags, &etag)) {
            return Response { status: 304, headers, body: Body::Empty, content_length: 0 };
        }
        Response { status, headers, body: Body::File(handle), content_length: meta.len() }
    }

    /// The page a Markdown twin stands for, so a search engine indexes the page and not
    /// its twin: about.md (or /about read as Markdown) gives /about, index.md gives /.
    /// The not-found sheet stands for no page.
    fn page_of_twin(&self, file: &Path) -> Option<String> {
        let page = file.with_extension("html");
        if page == self.root.join("404.html") || !self.is_servable(&page) {
            return None;
        }
        let mut relative = page.strip_prefix(&self.root).ok()?.with_extension("");
        if relative.file_name().is_some_and(|name| name == "index") {
            relative.pop();
        }
        Some(format!("/{}", relative.to_str()?))
    }

    /// What a page points agents to without being parsed: its Markdown twin, when there is
    /// one, and the sitemap.
    fn page_links(&self, file: &Path) -> String {
        let sitemap = "</sitemap-index.xml>; rel=\"sitemap\"".to_string();
        let twin = file.with_extension("md");
        match twin.strip_prefix(&self.root).ok().filter(|_| self.is_servable(&twin)).and_then(|path| path.to_str()) {
            Some(path) => format!("</{path}>; rel=\"alternate\"; type=\"text/markdown\", {sitemap}"),
            None => sitemap,
        }
    }

    /// A built text file under the root, such as "llms.txt": what the MCP tools read.
    pub fn read_text(&self, relative: &str) -> Option<String> {
        let path = self.root.join(relative);
        if !self.is_servable(&path) || fs::metadata(&path).ok()?.len() > MAX_TEXT_BYTES {
            return None;
        }
        fs::read_to_string(path).ok()
    }

    /// Every page's Markdown twin, root-relative and sorted ("about.md", "off-the-desk/music.md"),
    /// the not-found sheet left out.
    pub fn markdown_pages(&self) -> Vec<String> {
        let mut pages = Vec::new();
        self.collect_twins(&self.root, 0, &mut pages);
        pages.sort();
        pages
    }

    fn collect_twins(&self, folder: &Path, depth: usize, pages: &mut Vec<String>) {
        let Ok(entries) = fs::read_dir(folder) else { return };
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if name.starts_with('.') || name.starts_with('_') {
                continue;
            }
            if path.is_dir() && depth < 3 {
                self.collect_twins(&path, depth + 1, pages);
            } else if extension(&path) == "md" && self.page_of_twin(&path).is_some() {
                if let Some(relative) = path.strip_prefix(&self.root).ok().and_then(Path::to_str) {
                    pages.push(relative.to_string());
                }
            }
        }
    }

    /// The exploration chapter's photographs, under /photos: kept out of image search wherever
    /// they appear, while the page that shows them stays indexed. Read from the resolved file,
    /// so no spelling of the URL gets around it.
    fn is_photo(&self, file: &Path) -> bool {
        file.strip_prefix(&self.root).is_ok_and(|relative| relative.starts_with("photos"))
    }

    /// Headers every answer carries.
    pub fn common_headers(&self) -> Vec<(&'static str, String)> {
        vec![
            ("X-Content-Type-Options", "nosniff".to_string()),
            ("X-Frame-Options", "DENY".to_string()),
            ("Content-Security-Policy", "frame-ancestors 'self'".to_string()),
            ("Referrer-Policy", "strict-origin-when-cross-origin".to_string()),
        ]
    }
}

fn tag(part: &str) -> String {
    if part.is_empty() { String::new() } else { format!("-{part}") }
}

fn extension(path: &Path) -> &str {
    path.extension().and_then(|ext| ext.to_str()).unwrap_or("")
}

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_os_string();
    name.push(suffix);
    PathBuf::from(name)
}

/// Only /_astro holds hashed file names, safe to keep for a year.
fn cache_control(url_path: &str, status: u16) -> &'static str {
    if status == 200 && url_path.starts_with("/_astro/") {
        "public, max-age=31536000, immutable"
    } else {
        "public, max-age=0, must-revalidate"
    }
}

fn content_type(path: &Path) -> &'static str {
    match extension(path) {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "xml" => "application/xml; charset=utf-8",
        "txt" => "text/plain; charset=utf-8",
        "md" => "text/markdown; charset=utf-8",
        "jsonl" => "application/jsonl; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "gif" => "image/gif",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "pdf" => "application/pdf",
        _ => "application/octet-stream",
    }
}

fn is_compressible(content_type: &str) -> bool {
    content_type.starts_with("text/")
        || content_type.starts_with("application/json")
        || content_type.starts_with("application/manifest+json")
        || content_type.starts_with("application/xml")
        || content_type == "image/svg+xml"
}

/// Splits a comma list into (token, q), q from 0 to 1000; malformed weights count as 0.
fn weighted(list: &str) -> impl Iterator<Item = (&str, u16)> {
    list.split(',').filter_map(|item| {
        let mut params = item.split(';');
        let token = params.next()?.trim();
        if token.is_empty() {
            return None;
        }
        let mut q = 1000;
        for param in params {
            if let Some(value) = param.trim().strip_prefix("q=").or_else(|| param.trim().strip_prefix("Q=")) {
                q = parse_q(value).unwrap_or(0);
            }
        }
        Some((token, q))
    })
}

fn parse_q(value: &str) -> Option<u16> {
    let (int, frac) = value.split_once('.').unwrap_or((value, ""));
    if frac.len() > 3 || !frac.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let frac_value: u16 = format!("{frac:0<3}").parse().ok()?;
    match int {
        "0" => Some(frac_value),
        "1" if frac_value == 0 => Some(1000),
        _ => None,
    }
}

/// The client takes `coding` if it names it, or a wildcard, with a non-zero weight.
fn accepts_encoding(header: &str, coding: &str) -> bool {
    let mut wildcard = None;
    for (token, q) in weighted(header) {
        if token.eq_ignore_ascii_case(coding) {
            return q > 0;
        }
        if token == "*" {
            wildcard = Some(q);
        }
    }
    wildcard.is_some_and(|q| q > 0)
}

/// The agents that fetch a page because a person asked them to, by their User-Agent.
const READING_AGENTS: [&str; 3] = ["chatgpt-user", "claude-user", "perplexity-user"];

fn wants_markdown(wants: &Wants) -> bool {
    if accepts(wants.accept, "text/markdown") {
        return true;
    }
    let agent = wants.user_agent.to_ascii_lowercase();
    READING_AGENTS.iter().any(|name| agent.contains(name)) && !accepts(wants.accept, "text/html")
}

/// True only when the media type is named outright: "*/*" alone keeps the HTML.
fn accepts(header: &str, media_type: &str) -> bool {
    weighted(header).any(|(token, q)| token.eq_ignore_ascii_case(media_type) && q > 0)
}

fn etag_matches(header: &str, etag: &str) -> bool {
    header.split(',').map(str::trim).any(|candidate| {
        candidate == "*" || candidate.strip_prefix("W/").unwrap_or(candidate) == etag
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_pdf_as_pdf() {
        assert_eq!(content_type(Path::new("cv/a.pdf")), "application/pdf");
        assert!(!is_compressible(content_type(Path::new("cv/a.pdf"))));
    }

    #[test]
    fn reads_quality_values() {
        assert!(accepts_encoding("gzip, deflate, br, zstd", "br"));
        assert!(accepts_encoding("gzip;q=0.5, br;q=1.0", "br"));
        assert!(!accepts_encoding("br;q=0, gzip", "br"));
        assert!(!accepts_encoding("br;q=0.000", "br"));
        assert!(accepts_encoding("*", "gzip"));
        assert!(!accepts_encoding("*;q=0", "gzip"));
        assert!(!accepts_encoding("", "gzip"));
        assert!(!accepts_encoding("br;q=2", "br"));
        assert!(accepts_encoding("BR", "br"));
    }

    #[test]
    fn reading_agents_get_markdown_unless_they_name_html() {
        let ask = |accept, user_agent| wants_markdown(&Wants { accept, accept_encoding: "", if_none_match: None, user_agent });
        assert!(ask("*/*", "Claude-User/1.0"));
        assert!(ask("", "Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)"));
        assert!(!ask("text/html", "Claude-User/1.0"));
        assert!(!ask("text/html,*/*;q=0.8", "Perplexity-User/1.0"));
        assert!(!ask("*/*", "Mozilla/5.0"));
        assert!(!ask("*/*", "Googlebot/2.1"));
        assert!(ask("text/markdown", "Mozilla/5.0"));
    }

    #[test]
    fn markdown_needs_to_be_named() {
        assert!(accepts("text/markdown", "text/markdown"));
        assert!(accepts("text/markdown, text/html;q=0.9", "text/markdown"));
        assert!(!accepts("text/html,application/xhtml+xml,*/*;q=0.8", "text/markdown"));
        assert!(!accepts("text/markdown;q=0", "text/markdown"));
    }

    #[test]
    fn matches_etags() {
        assert!(etag_matches("\"a-1\"", "\"a-1\""));
        assert!(etag_matches("\"x\", W/\"a-1\"", "\"a-1\""));
        assert!(etag_matches("*", "\"a-1\""));
        assert!(!etag_matches("\"a-2\"", "\"a-1\""));
    }

    fn header<'a>(response: &'a Response, name: &str) -> Option<&'a str> {
        response.headers.iter().find(|(key, _)| *key == name).map(|(_, value)| value.as_str())
    }

    #[test]
    fn sends_the_markdown_twin_when_asked_even_for_the_404() {
        let root = std::env::temp_dir().join(format!("sheet-server-twins-{}", std::process::id()));
        fs::create_dir_all(&root).unwrap();
        for (name, body) in [("about.html", "<p>a</p>"), ("about.md", "# a"), ("404.html", "<p>gone</p>"), ("404.md", "# gone")] {
            fs::write(root.join(name), body).unwrap();
        }
        let site = Site { root: fs::canonicalize(&root).unwrap() };
        let markdown = Wants { accept: "text/markdown", accept_encoding: "", if_none_match: None, user_agent: "" };
        let browser = Wants { accept: "text/html,*/*;q=0.8", accept_encoding: "", if_none_match: None, user_agent: "" };
        let about = site.resolve(&["about".to_string()]).unwrap();
        let missing = site.resolve(&["404".to_string()]).unwrap();

        let page = site.respond(&about, 200, "/about", &markdown);
        assert_eq!((page.status, header(&page, "Content-Type")), (200, Some("text/markdown; charset=utf-8")));
        let page = site.respond(&about, 200, "/about", &browser);
        assert_eq!(header(&page, "Content-Type"), Some("text/html; charset=utf-8"));
        let gone = site.respond(&missing, 404, "/404", &markdown);
        assert_eq!((gone.status, header(&gone, "Content-Type")), (404, Some("text/markdown; charset=utf-8")));
        assert_eq!(gone.content_length, 6);
        assert_eq!(header(&site.respond(&about, 200, "/about", &markdown), "Link"), Some("</about>; rel=\"canonical\""));
        assert_eq!(header(&site.respond(&about.with_extension("md"), 200, "/about.md", &browser), "Link"), Some("</about>; rel=\"canonical\""));
        assert_eq!(
            header(&site.respond(&about, 200, "/about", &browser), "Link"),
            Some("</about.md>; rel=\"alternate\"; type=\"text/markdown\", </sitemap-index.xml>; rel=\"sitemap\"")
        );
        assert_eq!(header(&site.respond(&missing, 404, "/404", &browser), "Link"), None);
        assert_eq!(header(&gone, "Link"), None);
        let twin_of_404 = site.respond(&missing.with_extension("md"), 200, "/404.md", &browser);
        assert_eq!(header(&twin_of_404, "Link"), None);
        for (name, body) in [("index.html", "<p>c</p>"), ("index.md", "# c"), ("reindex.html", "<p>r</p>"), ("reindex.md", "# r")] {
            fs::write(root.join(name), body).unwrap();
        }
        let cover = site.resolve(&[]).unwrap();
        assert_eq!(header(&site.respond(&cover, 200, "/", &markdown), "Link"), Some("</>; rel=\"canonical\""));
        let reindex = site.resolve(&["reindex".to_string()]).unwrap();
        assert_eq!(header(&site.respond(&reindex, 200, "/reindex", &markdown), "Link"), Some("</reindex>; rel=\"canonical\""));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn keeps_only_the_photos_out_of_image_search() {
        let root = std::env::temp_dir().join(format!("sheet-server-photos-{}", std::process::id()));
        fs::create_dir_all(root.join("photos")).unwrap();
        fs::write(root.join("photos/a.jpg"), "jpeg").unwrap();
        fs::write(root.join("photos.html"), "<p>p</p>").unwrap();
        let site = Site { root: fs::canonicalize(&root).unwrap() };
        let browser = Wants { accept: "*/*", accept_encoding: "", if_none_match: None, user_agent: "" };

        let photo = site.resolve(&["photos".to_string(), "a.jpg".to_string()]).unwrap();
        assert_eq!(header(&site.respond(&photo, 200, "/photos/a.jpg", &browser), "X-Robots-Tag"), Some("noindex"));
        let page = site.resolve(&["photos".to_string()]).unwrap();
        assert_eq!(header(&site.respond(&page, 200, "/photos", &browser), "X-Robots-Tag"), None);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn caches_only_hashed_assets_for_long() {
        assert_eq!(cache_control("/_astro/a.js", 200), "public, max-age=31536000, immutable");
        assert_eq!(cache_control("/og/home.png", 200), "public, max-age=0, must-revalidate");
        assert_eq!(cache_control("/_astro/gone.js", 404), "public, max-age=0, must-revalidate");
    }
}
