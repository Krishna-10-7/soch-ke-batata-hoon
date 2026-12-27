// Each message owns its source and editable translations. A late response must
// never replace typing, dictation, or a different message.
const figures = s => s.replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?%?/g)?.sort().join("|") ?? "";
export const sameFigures = (source, result) => !!result?.trim() && figures(source) === figures(result);

export function draftBook(initial) {
  const pages = Object.fromEntries(Object.entries(initial).map(([key, body]) =>
    [key, { source: "en-IN", current: "en-IN", versions: new Map([["en-IN", body]]) }]));
  let page = Object.values(pages)[0];
  let revision = 0;
  return {
    get text() { return page.versions.get(page.current); },
    get lang() { return page.current; },
    get source() { return page.source; },
    select(name) { revision++; page = pages[name]; },
    invalidate() { revision++; },
    edit(text, lang = page.current) {
      revision++;
      if (lang !== page.current || lang === page.source) {
        page.versions.clear();
        page.source = lang;
      } else {
        for (const key of page.versions.keys()) if (key !== page.source) page.versions.delete(key);
      }
      page.current = lang;
      page.versions.set(lang, text);
    },
    async translate(to, request) {
      const ticket = ++revision;
      if (!page.versions.has(to)) {
        const text = this.text.trim();
        if (!text || text.length > 950) return "length";
        const result = await request({ text, from: page.current, to, mode: "formal" });
        if (ticket !== revision) return "stale";
        if (!sameFigures(text, result)) return "review";
        page.versions.set(to, result);
      }
      page.current = to;
      return "ok";
    },
  };
}
