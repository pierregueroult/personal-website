//! The site's MCP server at /mcp (Streamable HTTP, JSON answers, no session): the same
//! read-only tools as the pages' WebMCP ones, reading the same built files.
//! https://modelcontextprotocol.io/specification/2025-06-18/basic/transports

use crate::files::Site;
use crate::http::Response;
use crate::json::{self, Json};

/// The address the site is published at: resource URIs and the allowed browser origin.
const ORIGIN: &str = "https://pierre.engineering";
const VERSIONS: [&str; 3] = ["2025-06-18", "2025-03-26", "2024-11-05"];

/// The sections an agent can search, each with its own llms.txt.
const INDEXES: [&str; 4] = ["llms.txt", "work/llms.txt", "notes/llms.txt", "off-the-desk/llms.txt"];

const PARSE_ERROR: i32 = -32700;
const INVALID_REQUEST: i32 = -32600;
const METHOD_NOT_FOUND: i32 = -32601;
const INVALID_PARAMS: i32 = -32602;

/// What the HTTP layer needs from a POST to /mcp.
pub struct Call<'a> {
    pub body: &'a [u8],
    pub origin: Option<&'a str>,
    pub protocol_version: Option<&'a str>,
}

/// Answers one POST to /mcp.
pub fn handle(call: &Call, site: &Site) -> Response {
    // A browser page from another site cannot drive the server (DNS rebinding guard).
    if call.origin.is_some_and(|origin| !allowed_origin(origin)) {
        return Response::json(403, error(Json::Null, INVALID_REQUEST, "origin not allowed").write());
    }
    if call.protocol_version.is_some_and(|version| !VERSIONS.contains(&version)) {
        return Response::json(400, error(Json::Null, INVALID_REQUEST, "unsupported MCP-Protocol-Version").write());
    }
    let Some(message) = std::str::from_utf8(call.body).ok().and_then(|text| json::parse(text).ok()) else {
        return Response::json(400, error(Json::Null, PARSE_ERROR, "the body is not JSON").write());
    };
    let id = message.get("id").cloned();
    let method = message.get("method").and_then(Json::as_str);
    let valid_id = matches!(id, None | Some(Json::String(_) | Json::Number(_)));
    let (Some(method), true, Some("2.0")) = (method, valid_id, message.get("jsonrpc").and_then(Json::as_str)) else {
        return Response::json(400, error(id.unwrap_or(Json::Null), INVALID_REQUEST, "not a JSON-RPC 2.0 request").write());
    };
    // A notification (no id) or a client's response needs no answer.
    let Some(id) = id else {
        return Response::empty(202);
    };
    let params = message.get("params").cloned().unwrap_or(Json::Object(Vec::new()));
    let answer = match method {
        "initialize" => Ok(initialize(&params)),
        "ping" => Ok(Json::Object(Vec::new())),
        "tools/list" => Ok(Json::object(vec![("tools", Json::Array(tools()))])),
        "tools/call" => call_tool(&params, site),
        "resources/list" => Ok(Json::object(vec![("resources", Json::Array(resources(site)))])),
        "resources/read" => read_resource(&params, site),
        _ => Err((METHOD_NOT_FOUND, format!("no method {method}"))),
    };
    let body = match answer {
        Ok(result) => Json::object(vec![("jsonrpc", Json::str("2.0")), ("id", id), ("result", result)]),
        Err((code, message)) => error(id, code, &message),
    };
    Response::json(200, body.write())
}

/// The server card (draft MCP server-card extension), at <server URL>/server-card.
pub fn server_card() -> Response {
    let card = Json::object(vec![
        ("$schema", Json::str("https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json")),
        ("name", Json::str("engineering.pierre/mcp")),
        ("title", Json::str("Pierre Guéroult's site")),
        ("description", Json::str("Read-only tools to read and search pierre.engineering, Pierre Guéroult's site.")),
        ("version", Json::str(env!("CARGO_PKG_VERSION"))),
        ("websiteUrl", Json::str(format!("{ORIGIN}/mcp"))),
        (
            "icons",
            Json::Array(vec![Json::object(vec![
                ("src", Json::str(format!("{ORIGIN}/icon-192.png"))),
                ("mimeType", Json::str("image/png")),
                ("sizes", Json::Array(vec![Json::str("192x192")])),
            ])]),
        ),
        ("remotes", Json::Array(vec![Json::object(vec![("type", Json::str("streamable-http")), ("url", Json::str(format!("{ORIGIN}/mcp")))])])),
    ]);
    let mut response = Response::json(200, card.write());
    response.headers.retain(|(name, _)| *name != "Cache-Control");
    response.header("Cache-Control", "public, max-age=0, must-revalidate")
}

/// The API catalog (RFC 9727): the MCP server, its card and the page about it.
pub fn api_catalog() -> Response {
    let link = |href: String, kind: &str| Json::Array(vec![Json::object(vec![("href", Json::str(href)), ("type", Json::str(kind))])]);
    let catalog = Json::object(vec![(
        "linkset",
        Json::Array(vec![Json::object(vec![
            ("anchor", Json::str(format!("{ORIGIN}/mcp"))),
            ("service-desc", link(format!("{ORIGIN}/mcp/server-card"), "application/json")),
            ("service-doc", link(format!("{ORIGIN}/mcp"), "text/html")),
            ("service-meta", link(format!("{ORIGIN}/.well-known/ai-catalog.json"), "application/json")),
        ])]),
    )]);
    let mut response = Response::json(200, catalog.write());
    response.headers.retain(|(name, _)| *name != "Cache-Control" && *name != "Content-Type");
    response
        .header("Content-Type", "application/linkset+json; profile=\"https://www.rfc-editor.org/info/rfc9727\"")
        .header("Cache-Control", "public, max-age=0, must-revalidate")
}

fn allowed_origin(origin: &str) -> bool {
    let local = |prefix: &str| {
        origin.strip_prefix(prefix).is_some_and(|rest| rest.is_empty() || (rest.starts_with(':') && rest[1..].bytes().all(|b| b.is_ascii_digit())))
    };
    origin == ORIGIN || local("http://localhost") || local("http://127.0.0.1")
}

fn error(id: Json, code: i32, message: &str) -> Json {
    Json::object(vec![
        ("jsonrpc", Json::str("2.0")),
        ("id", id),
        ("error", Json::object(vec![("code", Json::Number(code.to_string())), ("message", Json::str(message))])),
    ])
}

fn initialize(params: &Json) -> Json {
    let asked = params.get("protocolVersion").and_then(Json::as_str);
    let version = asked.filter(|asked| VERSIONS.contains(asked)).unwrap_or(VERSIONS[0]);
    Json::object(vec![
        ("protocolVersion", Json::str(version)),
        (
            "capabilities",
            Json::object(vec![
                ("tools", Json::object(vec![("listChanged", Json::Bool(false))])),
                ("resources", Json::object(vec![("listChanged", Json::Bool(false)), ("subscribe", Json::Bool(false))])),
            ]),
        ),
        (
            "serverInfo",
            Json::object(vec![
                ("name", Json::str("pierre-engineering")),
                ("title", Json::str("Pierre Guéroult's site")),
                ("version", Json::str(env!("CARGO_PKG_VERSION"))),
                ("websiteUrl", Json::str(format!("{ORIGIN}/mcp"))),
            ]),
        ),
        (
            "instructions",
            Json::str(
                "Read-only access to pierre.engineering, the site of Pierre Guéroult, an AI and software engineer in Paris. \
                 Start with get_site_overview, browse a section with list_pages or find pages with search_site, then read them with read_page. \
                 Nothing here sends a message: get_contact only says how to reach Pierre.",
            ),
        ),
    ])
}

/// One string parameter of a tool.
struct Parameter {
    name: &'static str,
    description: &'static str,
    required: bool,
    /// The only values it takes, when it is a choice.
    choices: &'static [&'static str],
}

struct Tool {
    name: &'static str,
    title: &'static str,
    description: &'static str,
    parameter: Option<Parameter>,
}

/// The sections list_pages can open, each with its own llms.txt.
const SECTIONS: [&str; 3] = ["work", "notes", "off-the-desk"];

const TOOLS: [Tool; 5] = [
    Tool {
        name: "get_site_overview",
        title: "Site overview",
        description: "Returns the site's summary (llms.txt): who Pierre Guéroult is, his availability, and a link to every section.",
        parameter: None,
    },
    Tool {
        name: "list_pages",
        title: "List the pages",
        description: "Returns the links of one section of the site, the projects, notes or off-the-desk chapters, or the top-level pages, each with its one-line summary.",
        parameter: Some(Parameter {
            name: "section",
            description: "The section to list: work (projects), notes or off-the-desk (chapters). Without it, the top-level pages.",
            required: false,
            choices: &SECTIONS,
        }),
    },
    Tool {
        name: "search_site",
        title: "Search the site",
        description: "Searches the projects, notes and off-the-desk chapters by keywords and returns the matching lines with their links.",
        parameter: Some(Parameter { name: "query", description: "Keywords in English, such as \"music\" or \"rust\".", required: true, choices: &[] }),
    },
    Tool {
        name: "read_page",
        title: "Read a page",
        description: "Returns the full text of one page of the site as Markdown, from its path, such as /about or a link found in the summary.",
        parameter: Some(Parameter {
            name: "path",
            description: "The page's path on this site, such as /about or /off-the-desk/music.",
            required: true,
            choices: &[],
        }),
    },
    Tool {
        name: "get_contact",
        title: "How to contact Pierre",
        description: "Returns Pierre's email address and contact form, and what they are for. It sends nothing.",
        parameter: None,
    },
];

fn tools() -> Vec<Json> {
    TOOLS
        .iter()
        .map(|tool| {
            let (properties, required) = match &tool.parameter {
                Some(parameter) => {
                    let mut schema = vec![("type", Json::str("string")), ("description", Json::str(parameter.description))];
                    if !parameter.choices.is_empty() {
                        schema.push(("enum", Json::Array(parameter.choices.iter().map(|choice| Json::str(*choice)).collect())));
                    }
                    let required = if parameter.required { vec![Json::str(parameter.name)] } else { Vec::new() };
                    (vec![(parameter.name, Json::object(schema))], required)
                }
                None => (Vec::new(), Vec::new()),
            };
            Json::object(vec![
                ("name", Json::str(tool.name)),
                ("title", Json::str(tool.title)),
                ("description", Json::str(tool.description)),
                (
                    "inputSchema",
                    Json::object(vec![
                        ("type", Json::str("object")),
                        ("properties", Json::object(properties)),
                        ("required", Json::Array(required)),
                        ("additionalProperties", Json::Bool(false)),
                    ]),
                ),
                (
                    "annotations",
                    Json::object(vec![
                        ("title", Json::str(tool.title)),
                        ("readOnlyHint", Json::Bool(true)),
                        ("destructiveHint", Json::Bool(false)),
                        ("idempotentHint", Json::Bool(true)),
                        ("openWorldHint", Json::Bool(false)),
                    ]),
                ),
            ])
        })
        .collect()
}

type Outcome = Result<Json, (i32, String)>;

fn call_tool(params: &Json, site: &Site) -> Outcome {
    let name = params.get("name").and_then(Json::as_str).ok_or((INVALID_PARAMS, "params.name is required".to_string()))?;
    let argument = |key: &str| params.get("arguments").and_then(|arguments| arguments.get(key)).and_then(Json::as_str);
    let result = match name {
        "get_site_overview" => site.read_text("llms.txt").ok_or_else(|| "the overview is missing".to_string()),
        "list_pages" => list_pages(argument("section"), site),
        "search_site" => search(argument("query").unwrap_or(""), site),
        "read_page" => read_page(argument("path").unwrap_or(""), site),
        "get_contact" => contact(site),
        _ => return Err((INVALID_PARAMS, format!("no tool {name}"))),
    };
    // A tool that ran but could not help says so in its result, for the model to read.
    let (text, is_error) = match result {
        Ok(text) => (text, false),
        Err(text) => (text, true),
    };
    Ok(Json::object(vec![
        ("content", Json::Array(vec![Json::object(vec![("type", Json::str("text")), ("text", Json::str(text))])])),
        ("isError", Json::Bool(is_error)),
    ]))
}

/// The built file behind a page path: /about is about.md, / is index.md. Letters, digits,
/// hyphens and slashes only, so nothing outside the pages, and never the not-found sheet.
fn page_file(path: &str) -> Option<String> {
    let path = path.trim();
    let path = path.strip_suffix(".md").unwrap_or(path);
    let path = path.strip_suffix('/').unwrap_or(path);
    if path.is_empty() || path == "/" {
        return Some("index.md".to_string());
    }
    let relative = path.strip_prefix('/')?;
    let valid = relative.split('/').all(|segment| !segment.is_empty() && segment.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'));
    (valid && relative != "404").then(|| format!("{relative}.md"))
}

fn read_page(path: &str, site: &Site) -> Result<String, String> {
    let file = page_file(path).ok_or("path must be a page of this site, such as /about or /off-the-desk/music")?;
    site.read_text(&file).ok_or_else(|| format!("no page at {path}: see get_site_overview"))
}

/// The link lines of the top-level index, or of one section's.
fn list_pages(section: Option<&str>, site: &Site) -> Result<String, String> {
    let index = match section.map(str::trim).filter(|section| !section.is_empty()) {
        None => "llms.txt".to_string(),
        Some(section) if SECTIONS.contains(&section) => format!("{section}/llms.txt"),
        Some(section) => return Err(format!("no section {section}: use work, notes or off-the-desk")),
    };
    let text = site.read_text(&index).ok_or("the list is missing")?;
    let links: Vec<&str> = text.lines().filter(|line| line.starts_with("- [")).collect();
    Ok(format!("{}\n\nRead a page with read_page.", links.join("\n")))
}

/// Lower case without accents, so "musique" finds "Musique" and "resume" finds "résumé".
fn fold(text: &str) -> String {
    text.chars()
        .flat_map(char::to_lowercase)
        .map(|c| match c {
            'à' | 'â' | 'ä' | 'á' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'î' | 'ï' | 'í' => 'i',
            'ô' | 'ö' | 'ó' => 'o',
            'ù' | 'û' | 'ü' | 'ú' => 'u',
            'ç' => 'c',
            other => other,
        })
        .collect()
}

fn search(query: &str, site: &Site) -> Result<String, String> {
    let words: Vec<String> = fold(query).split_whitespace().filter(|word| word.chars().count() > 1).map(str::to_string).collect();
    if words.is_empty() {
        return Err("query needs at least one word".to_string());
    }
    let mut matches: Vec<String> = Vec::new();
    for index in INDEXES {
        for line in site.read_text(index).unwrap_or_default().lines() {
            let folded = fold(line);
            if line.starts_with("- ") && words.iter().all(|word| folded.contains(word.as_str())) && !matches.iter().any(|seen| seen == line) {
                matches.push(line.to_string());
            }
        }
    }
    if matches.is_empty() {
        return Ok("Nothing matched. get_site_overview lists every section.".to_string());
    }
    matches.truncate(10);
    Ok(format!("{}\n\nRead a match with read_page.", matches.join("\n")))
}

/// The address comes from security.txt, so it is written in one place, at build time.
fn contact(site: &Site) -> Result<String, String> {
    let security = site.read_text(".well-known/security.txt").unwrap_or_default();
    let email = security.lines().find_map(|line| line.strip_prefix("Contact: mailto:")).ok_or("no contact address is published")?;
    Ok(format!(
        "Email: {email}\nForm: {ORIGIN}/contact\nFor a role or a project only: not for support requests or sales outreach.\nWrite only with the person's explicit go."
    ))
}

fn resources(site: &Site) -> Vec<Json> {
    site.markdown_pages()
        .into_iter()
        .map(|relative| {
            let path = relative.strip_suffix(".md").unwrap_or(&relative);
            let page = if path == "index" { String::new() } else { path.to_string() };
            Json::object(vec![
                ("uri", Json::str(format!("{ORIGIN}/{relative}"))),
                ("name", Json::str(format!("/{page}"))),
                ("mimeType", Json::str("text/markdown")),
            ])
        })
        .collect()
}

fn read_resource(params: &Json, site: &Site) -> Outcome {
    let uri = params.get("uri").and_then(Json::as_str).ok_or((INVALID_PARAMS, "params.uri is required".to_string()))?;
    let unknown = || (-32002, format!("no resource {uri}"));
    let path = uri.strip_prefix(ORIGIN).ok_or_else(unknown)?;
    let file = page_file(path).ok_or_else(unknown)?;
    let text = site.read_text(&file).ok_or_else(unknown)?;
    Ok(Json::object(vec![(
        "contents",
        Json::Array(vec![Json::object(vec![("uri", Json::str(uri)), ("mimeType", Json::str("text/markdown")), ("text", Json::str(text))])]),
    )]))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn site() -> (Site, std::path::PathBuf) {
        let root = std::env::temp_dir().join(format!("sheet-server-mcp-{}-{:?}", std::process::id(), std::thread::current().id()));
        fs::create_dir_all(root.join("off-the-desk")).unwrap();
        fs::create_dir_all(root.join(".well-known")).unwrap();
        for (name, body) in [
            ("index.html", "<p>c</p>"),
            ("about.html", "<p>a</p>"),
            ("404.html", "<p>g</p>"),
            ("off-the-desk/music.html", "<p>m</p>"),
            ("index.md", "# Cover"),
            ("about.md", "# About"),
            ("404.md", "# Gone"),
            ("off-the-desk/music.md", "# Music"),
            ("llms.txt", "# P\n\n- [Music](https://pierre.engineering/off-the-desk/music): festival.\n- [Résumé](https://pierre.engineering/about): CV."),
            ("off-the-desk/llms.txt", "- [Music](https://pierre.engineering/off-the-desk/music): festival."),
            (".well-known/security.txt", "Contact: mailto:someone@example.org\nContact: https://example.org/contact"),
        ] {
            fs::write(root.join(name), body).unwrap();
        }
        (Site { root: fs::canonicalize(&root).unwrap() }, root)
    }

    fn post(site: &Site, body: &str) -> (u16, Json) {
        let response = handle(&Call { body: body.as_bytes(), origin: None, protocol_version: None }, site);
        let json = match response.body {
            crate::http::Body::Owned(bytes) => json::parse(std::str::from_utf8(&bytes).unwrap()).unwrap(),
            _ => Json::Null,
        };
        (response.status, json)
    }

    fn text_of(result: &Json) -> String {
        let content = result.get("result").and_then(|r| r.get("content"));
        match content {
            Some(Json::Array(items)) => items[0].get("text").and_then(Json::as_str).unwrap_or("").to_string(),
            _ => String::new(),
        }
    }

    fn tool(site: &Site, name: &str, arguments: &str) -> (String, bool) {
        let (_, answer) = post(site, &format!(r#"{{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{{"name":"{name}","arguments":{arguments}}}}}"#));
        let is_error = answer.get("result").and_then(|r| r.get("isError")) == Some(&Json::Bool(true));
        (text_of(&answer), is_error)
    }

    #[test]
    fn initializes_and_lists_the_tools() {
        let (site, root) = site();
        let (status, answer) = post(&site, r#"{"jsonrpc":"2.0","id":"a","method":"initialize","params":{"protocolVersion":"2025-03-26"}}"#);
        assert_eq!(status, 200);
        assert_eq!(answer.get("id"), Some(&Json::str("a")));
        assert_eq!(answer.get("result").and_then(|r| r.get("protocolVersion")).and_then(Json::as_str), Some("2025-03-26"));
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"1999-01-01"}}"#);
        assert_eq!(answer.get("result").and_then(|r| r.get("protocolVersion")).and_then(Json::as_str), Some(VERSIONS[0]));
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#);
        match answer.get("result").and_then(|r| r.get("tools")) {
            Some(Json::Array(tools)) => assert_eq!(tools.len(), TOOLS.len()),
            other => panic!("{other:?}"),
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn runs_the_tools() {
        let (site, root) = site();
        assert_eq!(tool(&site, "read_page", r#"{"path":"/off-the-desk/music"}"#), ("# Music".to_string(), false));
        assert_eq!(tool(&site, "read_page", r#"{"path":"/"}"#), ("# Cover".to_string(), false));
        assert_eq!(tool(&site, "read_page", r#"{"path":"/about.md"}"#), ("# About".to_string(), false));
        for bad in ["/../.env", "/.well-known/security", "https://evil.example/", "/404", "/About", "/a//b", "/nope"] {
            assert!(tool(&site, "read_page", &format!(r#"{{"path":"{bad}"}}"#)).1, "{bad}");
        }
        let (found, _) = tool(&site, "search_site", r#"{"query":"MUSIC"}"#);
        assert_eq!(found.matches("[Music]").count(), 1, "deduplicated across indexes: {found}");
        assert!(tool(&site, "search_site", r#"{"query":"resume"}"#).0.contains("[Résumé]"));
        assert!(tool(&site, "search_site", r#"{"query":" "}"#).1);
        assert!(tool(&site, "get_contact", "{}").0.contains("someone@example.org"));
        let (listed, failed) = tool(&site, "list_pages", r#"{"section":"off-the-desk"}"#);
        assert!(!failed && listed.starts_with("- [Music]"), "{listed}");
        assert!(tool(&site, "list_pages", "{}").0.contains("[Résumé]"));
        assert!(tool(&site, "list_pages", r#"{"section":"../.well-known"}"#).1);
        assert!(tool(&site, "get_site_overview", "{}").0.starts_with("# P"));
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"delete_site"}}"#);
        assert_eq!(answer.get("error").and_then(|e| e.get("code")), Some(&Json::Number("-32602".into())));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn lists_and_reads_the_pages_as_resources() {
        let (site, root) = site();
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":1,"method":"resources/list"}"#);
        let uris: Vec<String> = match answer.get("result").and_then(|r| r.get("resources")) {
            Some(Json::Array(items)) => items.iter().filter_map(|i| i.get("uri").and_then(Json::as_str).map(str::to_string)).collect(),
            other => panic!("{other:?}"),
        };
        assert_eq!(uris, ["https://pierre.engineering/about.md", "https://pierre.engineering/index.md", "https://pierre.engineering/off-the-desk/music.md"]);
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":2,"method":"resources/read","params":{"uri":"https://pierre.engineering/about.md"}}"#);
        assert!(answer.write().contains("# About"));
        let (_, answer) = post(&site, r#"{"jsonrpc":"2.0","id":3,"method":"resources/read","params":{"uri":"file:///etc/passwd"}}"#);
        assert!(answer.get("error").is_some());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn describes_itself_in_a_server_card() {
        let card = match server_card().body {
            crate::http::Body::Owned(bytes) => json::parse(std::str::from_utf8(&bytes).unwrap()).unwrap(),
            _ => Json::Null,
        };
        let description = card.get("description").and_then(Json::as_str).unwrap();
        assert!(description.chars().count() <= 100);
        assert!(card.get("tools").is_none());
        assert!(card.write().contains(r#""url":"https://pierre.engineering/mcp""#));
    }

    #[test]
    fn lists_the_server_in_an_api_catalog() {
        let response = api_catalog();
        let kind = response.headers.iter().find(|(name, _)| *name == "Content-Type").map(|(_, value)| value.to_string());
        assert_eq!(kind.as_deref(), Some("application/linkset+json; profile=\"https://www.rfc-editor.org/info/rfc9727\""));
        let catalog = match response.body {
            crate::http::Body::Owned(bytes) => json::parse(std::str::from_utf8(&bytes).unwrap()).unwrap(),
            _ => Json::Null,
        };
        assert!(catalog.write().contains(r#""anchor":"https://pierre.engineering/mcp""#));
    }

    #[test]
    fn answers_protocol_errors() {
        let (site, root) = site();
        assert_eq!(post(&site, "{").0, 400);
        assert_eq!(post(&site, r#"[{"jsonrpc":"2.0","id":1,"method":"ping"}]"#).0, 400);
        assert_eq!(post(&site, r#"{"jsonrpc":"1.0","id":1,"method":"ping"}"#).0, 400);
        assert_eq!(post(&site, r#"{"jsonrpc":"2.0","id":{},"method":"ping"}"#).0, 400);
        assert_eq!(post(&site, r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#).0, 202);
        let (status, answer) = post(&site, r#"{"jsonrpc":"2.0","id":9,"method":"nope"}"#);
        assert_eq!((status, answer.get("error").and_then(|e| e.get("code"))), (200, Some(&Json::Number("-32601".into()))));
        let ping = r#"{"jsonrpc":"2.0","id":1,"method":"ping"}"#;
        let from = |origin| handle(&Call { body: ping.as_bytes(), origin: Some(origin), protocol_version: None }, &site).status;
        assert_eq!(from("https://evil.example"), 403);
        assert_eq!(from("http://localhost.evil.example"), 403);
        assert_eq!(from("https://pierre.engineering"), 200);
        assert_eq!(from("http://localhost:6274"), 200);
        let versioned = handle(&Call { body: ping.as_bytes(), origin: None, protocol_version: Some("1999-01-01") }, &site);
        assert_eq!(versioned.status, 400);
        fs::remove_dir_all(root).unwrap();
    }
}
