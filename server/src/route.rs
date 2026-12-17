//! Turns a request target into the page it names, or into the one redirect that cleans it.
//!
//! Every Location this module produces is rebuilt from validated segments: it always starts
//! with a single "/" followed by a non-empty segment, so it can never read as "//other.host".

#[derive(Debug, PartialEq, Eq)]
pub enum Route {
    /// Clean path, as decoded segments: [] is the cover, ["work", "f0rge"] is /work/f0rge.
    Page(Vec<String>),
    /// Same page under its clean address, e.g. /about.html or /work/ to /work.
    Redirect(String),
    /// Liveness probe for the container platform.
    Health,
    /// Hidden files such as /.env: answered like any missing page. /.well-known is the one
    /// dot folder served, and only at the top of the site.
    Hidden,
    Bad,
}

pub fn route(target: &str) -> Route {
    let (path, query) = match target.split_once('?') {
        Some((path, query)) => (path, Some(query)),
        None => (target, None),
    };
    if !path.starts_with('/') {
        return Route::Bad;
    }
    if path == "/health" {
        return Route::Health;
    }

    let mut segments = Vec::new();
    let mut needs_redirect = false;
    for raw in path[1..].split('/') {
        if raw.is_empty() {
            // "//", or a trailing slash: the clean address drops it
            needs_redirect = true;
            continue;
        }
        let Some(segment) = percent_decode(raw) else {
            return Route::Bad;
        };
        if segment == "." || segment == ".." {
            return Route::Bad;
        }
        if segment.contains(['/', '\\']) || segment.chars().any(char::is_control) {
            return Route::Bad;
        }
        if segment.starts_with('.') && !(segments.is_empty() && segment == ".well-known") {
            return Route::Hidden;
        }
        segments.push(segment);
    }
    if let Some(location) = legacy(&segments) {
        return Route::Redirect(location.to_string());
    }
    // "/" itself is clean, and is the only path ending with a slash that is
    if path == "/" {
        needs_redirect = false;
    }

    if let Some(last) = segments.last_mut()
        && let Some(stem) = last.strip_suffix(".html")
    {
        if stem.is_empty() {
            return Route::Bad;
        }
        if stem == "index" {
            segments.pop();
        } else {
            *last = stem.to_string();
        }
        needs_redirect = true;
    } else if segments.last().is_some_and(|last| last == "index") {
        // /index and /notes/index are the cover and the folder page under another name
        segments.pop();
        needs_redirect = true;
    }

    if needs_redirect {
        let mut location = String::from("/");
        location.push_str(
            &segments.iter().map(|segment| percent_encode(segment)).collect::<Vec<_>>().join("/"),
        );
        if let Some(query) = query {
            location.push('?');
            location.push_str(query);
        }
        return Route::Redirect(location);
    }
    Route::Page(segments)
}

/// The former site, pierregueroult.dev, now forwards every path here unchanged. Its pages
/// lived under a locale (/en/blog, /fr/projects/x) and are still indexed: send each one to the
/// page that took its place, so search engines move it over instead of dropping a 404.
fn legacy(segments: &[String]) -> Option<&'static str> {
    let rest = match segments.first().map(String::as_str) {
        Some("en" | "fr") => &segments[1..],
        Some("blog" | "projects") => segments,
        _ => return None,
    };
    Some(match rest.first().map(String::as_str) {
        Some("blog") => "/notes",
        Some("projects") => "/work",
        Some("about") => "/about",
        Some("contact") => "/contact",
        _ => "/",
    })
}

fn percent_decode(raw: &str) -> Option<String> {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = bytes.get(i + 1..i + 3)?;
            let value = u8::from_str_radix(std::str::from_utf8(hex).ok()?, 16).ok()?;
            out.push(value);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// Encodes everything but unreserved characters and a few safe sub-delimiters,
/// so the Location header stays plain ASCII.
fn percent_encode(segment: &str) -> String {
    let mut out = String::with_capacity(segment.len());
    for byte in segment.bytes() {
        if byte.is_ascii_alphanumeric() || b"-._~!$&'()*+,;=:@".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn page(segments: &[&str]) -> Route {
        Route::Page(segments.iter().map(|s| s.to_string()).collect())
    }

    #[test]
    fn clean_paths_are_pages() {
        assert_eq!(route("/"), page(&[]));
        assert_eq!(route("/about"), page(&["about"]));
        assert_eq!(route("/work/f0rge?x=1"), page(&["work", "f0rge"]));
        assert_eq!(route("/_astro/site.abc.js"), page(&["_astro", "site.abc.js"]));
        assert_eq!(route("/caf%C3%A9"), page(&["café"]));
    }

    #[test]
    fn untidy_paths_redirect_to_the_clean_one() {
        assert_eq!(route("/about.html"), Route::Redirect("/about".into()));
        assert_eq!(route("/index.html"), Route::Redirect("/".into()));
        assert_eq!(route("/notes/index.html"), Route::Redirect("/notes".into()));
        assert_eq!(route("/index"), Route::Redirect("/".into()));
        assert_eq!(route("/notes/index?a"), Route::Redirect("/notes?a".into()));
        assert_eq!(route("/work/"), Route::Redirect("/work".into()));
        assert_eq!(route("/work/?a=1"), Route::Redirect("/work?a=1".into()));
        assert_eq!(route("/work//f0rge"), Route::Redirect("/work/f0rge".into()));
        assert_eq!(route("/caf%C3%A9/"), Route::Redirect("/caf%C3%A9".into()));
    }

    #[test]
    fn no_redirect_leaves_the_host() {
        for target in ["//evil.com/", "///evil.com", "//evil.com/x.html", "//evil.com", "/%2F%2Fevil.com/"] {
            match route(target) {
                Route::Redirect(location) => {
                    assert!(location.starts_with('/') && !location.starts_with("//"), "{target} -> {location}");
                }
                Route::Page(_) | Route::Bad | Route::Hidden | Route::Health => {}
            }
        }
        assert_eq!(route("//evil.com/"), Route::Redirect("/evil.com".into()));
    }

    #[test]
    fn traversal_and_odd_bytes_are_refused() {
        for target in [
            "about",
            "/../etc/passwd",
            "/a/../b",
            "/%2e%2e/etc/passwd",
            "/a/%2E",
            "/a%2Fb",
            "/a%5Cb",
            "/\\evil.com",
            "/a%00b",
            "/a%0Ab",
            "/%zz",
            "/%C3",
            "*",
            "http://evil.com/",
        ] {
            assert_eq!(route(target), Route::Bad, "{target}");
        }
    }

    #[test]
    fn hidden_files_stay_hidden() {
        assert_eq!(route("/.env"), Route::Hidden);
        assert_eq!(route("/a/.git/config"), Route::Hidden);
        assert_eq!(route("/%2Eenv"), Route::Hidden);
        assert_eq!(route("/.html"), Route::Hidden);
        assert_eq!(route("/a/.well-known/security.txt"), Route::Hidden);
        assert_eq!(route("/.well-known/.env"), Route::Hidden);
        assert_eq!(route("/.well-known/../.env"), Route::Bad);
    }

    #[test]
    fn well_known_is_served_at_the_top() {
        assert_eq!(route("/.well-known/security.txt"), page(&[".well-known", "security.txt"]));
        assert_eq!(route("/%2Ewell-known/gpc.json"), page(&[".well-known", "gpc.json"]));
    }

    #[test]
    fn former_site_paths_land_on_their_new_page() {
        for (target, location) in [
            ("/en", "/"),
            ("/fr/", "/"),
            ("/en/blog", "/notes"),
            ("/en/blog/deploy-sonarqube-on-coolify", "/notes"),
            ("/fr/blog/x?ref=old", "/notes"),
            ("/blog/x", "/notes"),
            ("/en/projects/x", "/work"),
            ("/projects", "/work"),
            ("/fr/about", "/about"),
            ("/en/contact", "/contact"),
            ("/en/anything/else", "/"),
            ("/en/index.html", "/"),
        ] {
            assert_eq!(route(target), Route::Redirect(location.into()), "{target}");
        }
    }

    #[test]
    fn current_pages_are_not_taken_for_former_ones() {
        assert_eq!(route("/notes"), page(&["notes"]));
        assert_eq!(route("/work/en"), page(&["work", "en"]));
        assert_eq!(route("/english"), page(&["english"]));
        assert_eq!(route("/en/.env"), Route::Hidden);
    }

    #[test]
    fn health_is_exact() {
        assert_eq!(route("/health"), Route::Health);
        assert_eq!(route("/health/x"), page(&["health", "x"]));
    }
}
