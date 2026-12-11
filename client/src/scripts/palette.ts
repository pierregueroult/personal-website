// Command palette: ⌘K / Ctrl+K or "/" opens a search over pages, notes and actions.
import { openLegend } from "./legend";
import { toggleMarkup } from "./markup";
import { toggleMode } from "./reading";

interface EntryBase {
  group: string;
  title: string;
  hint: string;
  keys: string;
}

/** An entry either links somewhere or runs an action in place. */
type Entry = EntryBase & ({ href: string } | { run: () => unknown });

interface Score {
  total: number;
  hits: number[];
}

interface Result extends Score {
  entry: Entry;
}

(() => {
  const ROOT = new URL("/", location.href);
  const EMAIL = "hello@noevalmont.dev";

  const ENTRIES: Entry[] = [
    { group: "pages", title: "Cover", hint: "sheet 01", href: "", keys: "home start" },
    { group: "pages", title: "Work, the plan chest", hint: "6 drawers", href: "work", keys: "projects portfolio case studies" },
    { group: "pages", title: "How I work with agents", hint: "sheet 03", href: "#method", keys: "method process ai" },
    { group: "pages", title: "About and résumé", hint: "record", href: "about", keys: "cv resume experience linkedin career" },
    { group: "pages", title: "All notes", hint: "index", href: "notes", keys: "blog articles writing" },
    { group: "pages", title: "Uses, the desk exploded", hint: "assembly", href: "uses", keys: "setup tools hardware keyboard editor stack" },
    { group: "pages", title: "Now", hint: "rev D", href: "now", keys: "current focus reading learning" },
    { group: "pages", title: "Off the desk", hint: "field notes", href: "off-the-desk", keys: "sport hobbies stats" },
    { group: "pages", title: "Strength", hint: "off the desk, chapter 01", href: "off-the-desk/strength", keys: "gym lifting deadlift squat bench" },
    { group: "pages", title: "Driving", hint: "off the desk, chapter 02", href: "off-the-desk/driving", keys: "car diesel odometer trips fuel" },
    { group: "pages", title: "Running", hint: "off the desk, chapter 03", href: "off-the-desk/running", keys: "marathon run pace race" },
    { group: "pages", title: "Contact", hint: "form CR-1", href: "contact", keys: "email hire mail freelance talk form" },
    { group: "pages", title: "Colophon", hint: "sheet 00", href: "colophon", keys: "fonts colours colors contrast grid weight how this site is made" },
    { group: "work", title: "f0rge, build cache for Rust monorepos", hint: "A-01", href: "work/f0rge", keys: "rust ci cache bazel case study" },
    { group: "work", title: "qu1et, alert deduplication", hint: "A-02", href: "work#qu1et", keys: "go alerts oncall" },
    { group: "work", title: "tally, double-entry ledger", hint: "A-03", href: "work#tally", keys: "postgres money payments typescript" },
    { group: "work", title: "relay, webhook delivery", hint: "A-04", href: "work#relay", keys: "rust webhooks retries" },
    { group: "work", title: "ferry, zero-downtime migrations", hint: "A-05", href: "work#ferry", keys: "go postgres schema retired" },
    { group: "work", title: "p1ng, uptime checks", hint: "A-06", href: "work#p1ng", keys: "typescript monitoring archived student" },
    { group: "notes", title: "Idempotency keys are a schema decision", hint: "9 min", href: "notes/idempotency-keys", keys: "postgres apis payments" },
    { group: "notes", title: "Reviewing 40 agent diffs a day without going numb", hint: "12 min", href: "notes#reviewing-agent-diffs", keys: "agents review" },
    { group: "notes", title: "Postgres is a fine queue until it isn't", hint: "7 min", href: "notes#postgres-queue", keys: "postgres queue skip locked" },
    { group: "notes", title: "What 91 % cache hits actually took", hint: "15 min", href: "notes#cache-hits", keys: "rust ci f0rge" },
    { group: "notes", title: "Write the spec, then let the agent argue with it", hint: "6 min", href: "notes#spec-first", keys: "agents spec" },
    { group: "actions", title: "Copy email address", hint: EMAIL, run: () => navigator.clipboard.writeText(EMAIL), keys: "contact mail" },
    { group: "actions", title: "Print résumé", hint: "A4", href: "about#print", keys: "cv pdf resume" },
    { group: "actions", title: "Read the plain-text version", hint: "llms.txt", href: "llms.txt", keys: "agents text" },
    { group: "actions", title: "High contrast", hint: "ink", run: () => toggleMode("ink"), keys: "contrast accessibility a11y ink low vision" },
    { group: "actions", title: "Lettering for dyslexic readers", hint: "lettering", run: () => toggleMode("lettering"), keys: "dyslexia dyslexic font typeface readable accessibility a11y" },
    { group: "actions", title: "Red pen, mark up this sheet", hint: "R", run: () => toggleMarkup(), keys: "annotate draw markup review comment pen feedback" },
    { group: "actions", title: "Legend, keys and modes", hint: "?", run: () => openLegend(), keys: "help keyboard shortcuts keys legend" },
    { group: "actions", title: "Back to top", hint: "home key", run: () => window.scrollTo({ top: 0 }), keys: "scroll up" },
  ];

  // Subsequence match with bonuses for word starts and runs. Returns null when it does not match.
  function score(query: string, text: string): Score | null {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    const hits: number[] = [];
    let total = 0;
    let from = 0;
    for (const char of q) {
      if (char === " ") continue;
      const at = t.indexOf(char, from);
      if (at === -1) return null;
      const wordStart = at === 0 || /[\s,.\-/]/.test(t[at - 1]);
      const run = hits.length && hits.at(-1) === at - 1;
      total += 1 + (wordStart ? 3 : 0) + (run ? 2 : 0) - Math.min(at - from, 6) * 0.1;
      hits.push(at);
      from = at + 1;
    }
    return { total, hits };
  }

  function highlight(text: string, hits: number[]): DocumentFragment {
    const fragment = document.createDocumentFragment();
    const set = new Set(hits);
    let buffer = "";
    [...text].forEach((char, i) => {
      if (set.has(i)) {
        if (buffer) fragment.append(buffer);
        buffer = "";
        const mark = document.createElement("mark");
        mark.textContent = char;
        fragment.append(mark);
      } else {
        buffer += char;
      }
    });
    if (buffer) fragment.append(buffer);
    return fragment;
  }

  function build(): HTMLDialogElement {
    const dialog = document.createElement("dialog");
    dialog.className = "palette";
    dialog.setAttribute("aria-label", "Search the site");
    dialog.innerHTML = `
      <div class="palette__sheet">
        <div class="palette__field">
          <span class="palette__prompt" aria-hidden="true">&gt;</span>
          <input class="palette__input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list"
            aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search pages, notes, actions">
          <kbd>esc</kbd>
        </div>
        <ul class="palette__list" id="palette-list" role="listbox" aria-label="Results"></ul>
        <p class="palette__empty" hidden>Nothing on this mat matches. Try <button type="button" data-try="postgres">postgres</button> or <button type="button" data-try="agents">agents</button>.</p>
        <footer class="palette__foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span class="palette__count"></span></footer>
      </div>`;
    document.body.append(dialog);
    return dialog;
  }

  const dialog = build();
  const input = dialog.querySelector<HTMLInputElement>(".palette__input");
  const list = dialog.querySelector(".palette__list");
  const empty = dialog.querySelector<HTMLElement>(".palette__empty");
  const count = dialog.querySelector(".palette__count");
  if (!input || !list || !empty || !count) return;
  let results: Result[] = [];
  let active = 0;

  const render = (): void => {
    const query = input.value.trim();
    results = ENTRIES
      .map((entry): Result | null => {
        if (!query) return { entry, total: 0, hits: [] };
        // a title match must land on word starts or runs, not on scattered letters
        const scored = score(query, entry.title);
        const onTitle = scored && scored.total >= query.replace(/\s/g, "").length * 1.5 ? scored : null;
        // keywords match by prefix only
        const words = query.toLowerCase().split(/\s+/);
        const keys = entry.keys.split(" ");
        const onKeys = words.every((w) => keys.some((k) => k.startsWith(w)));
        if (!onTitle && !onKeys) return null;
        return onTitle ? { entry, total: onTitle.total + 2, hits: onTitle.hits } : { entry, total: words.join("").length, hits: [] };
      })
      .filter((result) => result !== null);
    if (query) results.sort((a, b) => b.total - a.total);

    list.replaceChildren();
    let lastGroup = "";
    results.forEach((result, i) => {
      if (!query && result.entry.group !== lastGroup) {
        const label = document.createElement("li");
        label.className = "palette__group";
        label.setAttribute("role", "presentation");
        label.textContent = result.entry.group;
        list.append(label);
        lastGroup = result.entry.group;
      }
      const item = document.createElement("li");
      item.id = `palette-${i}`;
      item.className = "palette__item";
      item.setAttribute("role", "option");
      item.dataset.index = String(i);
      const title = document.createElement("span");
      title.className = "palette__title";
      title.append(highlight(result.entry.title, result.hits));
      const hint = document.createElement("span");
      hint.className = "palette__hint";
      hint.textContent = query ? `${result.entry.group}, ${result.entry.hint}` : result.entry.hint;
      item.append(title, hint);
      list.append(item);
    });
    empty.hidden = results.length > 0;
    count.textContent = `${results.length} of ${ENTRIES.length}`;
    select(0, false);
  };

  const select = (index: number, scroll = true): void => {
    const items = list.querySelectorAll(".palette__item");
    if (!items.length) { input.removeAttribute("aria-activedescendant"); return; }
    active = (index + items.length) % items.length;
    items.forEach((item, i) => item.setAttribute("aria-selected", String(i === active)));
    input.setAttribute("aria-activedescendant", items[active].id);
    if (scroll) items[active].scrollIntoView({ block: "nearest" });
  };

  const run = async (index: number): Promise<void> => {
    const result = results[index];
    if (!result) return;
    const { entry } = result;
    if ("run" in entry) {
      try { await entry.run(); } catch { /* clipboard refused: nothing to undo */ }
      close();
      return;
    }
    const target = new URL(entry.href, ROOT);
    close();
    if (target.pathname === location.pathname && target.hash) {
      document.querySelector(target.hash)?.scrollIntoView();
      history.replaceState(null, "", target.hash);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } else {
      location.href = target.href;
    }
  };

  const open = (): void => {
    if (dialog.open) return;
    input.value = "";
    render();
    dialog.showModal();
    input.focus();
  };

  const close = (): void => {
    if (!dialog.open) return;
    dialog.classList.add("is-closing");
    const done = () => { dialog.classList.remove("is-closing"); dialog.close(); };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) done();
    else setTimeout(done, 160);
  };

  input.addEventListener("input", render);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); select(active + 1); }
    if (event.key === "ArrowUp") { event.preventDefault(); select(active - 1); }
    if (event.key === "Enter") { event.preventDefault(); run(active); }
  });
  const closestTo = (target: EventTarget | null, selector: string) =>
    target instanceof Element ? target.closest<HTMLElement>(selector) : null;
  list.addEventListener("pointermove", (event) => {
    const item = closestTo(event.target, ".palette__item");
    if (item && Number(item.dataset.index) !== active) select(Number(item.dataset.index), false);
  });
  list.addEventListener("click", (event) => {
    const item = closestTo(event.target, ".palette__item");
    if (item) run(Number(item.dataset.index));
  });
  empty.addEventListener("click", (event) => {
    const button = closestTo(event.target, "[data-try]");
    if (!button) return;
    input.value = button.dataset.try ?? "";
    render();
    input.focus();
  });
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (dialog.open) close(); else open();
    } else if (event.key === "/" && !typing && !dialog.open) {
      event.preventDefault();
      open();
    }
  });
  document.querySelectorAll("[data-palette]").forEach((button) => button.addEventListener("click", open));
  document.addEventListener("palette:open", open);

  // show the right modifier key
  const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform);
  document.querySelectorAll("[data-palette] kbd").forEach((kbd) => { kbd.textContent = mac ? "⌘K" : "Ctrl K"; });

})();

export {};
