import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Guard for the "no hardcoded user-facing text" rule: every string a user can read must come
 * from messages/<locale>/*.json. Parses each src/**\/*.tsx with the TypeScript compiler and flags
 *   - JSX text with letters (`<p>Hello</p>`), and
 *   - string literals in user-facing attributes (`placeholder="Search"`, `aria-label={"Close"}`).
 * Expressions (`{t("x")}`, `{fmt.cop(n)}`) are never flagged: only literal text is.
 */

const ROOT = path.join(process.cwd(), "src");
const USER_FACING_ATTRS = new Set(["placeholder", "title", "aria-label", "alt", "label"]);
const HAS_WORD = /\p{L}{2,}/u;
/** Brand names and format acronyms that read the same in every language. */
const ALLOWED = new Set(["Business Management", "Nequi", "Daviplata", "COP", "WhatsApp", "Whatsapp", "SMS", "PDF", "CSV"]);

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return tsxFiles(full);
    return e.isFile() && e.name.endsWith(".tsx") ? [full] : [];
  });
}

/** True when the text needs translating: it has a word that isn't an allowed brand name. */
function isUserText(raw: string): boolean {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text || ALLOWED.has(text)) return false;
  let rest = text;
  for (const name of ALLOWED) rest = rest.replaceAll(name, " ");
  return HAS_WORD.test(rest);
}

type Violation = { file: string; line: number; text: string };

function scan(file: string, code = readFileSync(file, "utf8")): Violation[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Violation[] = [];
  const report = (node: ts.Node, text: string) =>
    out.push({ file: path.relative(process.cwd(), file), line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: text.trim().slice(0, 80) });

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && isUserText(node.text)) report(node, node.text);
    if (ts.isJsxAttribute(node) && node.initializer && USER_FACING_ATTRS.has(node.name.getText(source))) {
      const init = node.initializer;
      const literal = ts.isStringLiteral(init)
        ? init
        : ts.isJsxExpression(init) && init.expression && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression))
          ? init.expression
          : null;
      if (literal && isUserText(literal.text)) report(node, `${node.name.getText(source)}="${literal.text}"`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

describe("no hardcoded user-facing text", () => {
  it("every JSX text and user-facing attribute in src/**/*.tsx comes from the message catalogs", () => {
    const violations = tsxFiles(ROOT).flatMap((f) => scan(f));
    const list = violations.map((v) => `  ${v.file}:${v.line}  ${JSON.stringify(v.text)}`).join("\n");
    expect(violations.length, `Hardcoded text found (move it to messages/<locale>/*.json):\n${list}`).toBe(0);
  });

  it("detects the patterns it guards against", () => {
    const sample = `export const A = () => (<div title="Hello there" aria-label={"Close"} placeholder="0"><p>Plain text</p><span>{t("ok")} · $ % #</span><b>Nequi</b><i>{"literal in braces"}</i></div>);`;
    const found = scan(path.join(ROOT, "sample.tsx"), sample).map((v) => v.text);
    expect(found).toEqual(['title="Hello there"', 'aria-label="Close"', "Plain text"]);
  });
});
