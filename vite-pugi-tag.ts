/**
 * Where every element is written, for Pugi's visual edit. In the dev server
 * only, each lower-case JSX element of `src/` gets
 * `data-pugi-loc="src/App.tsx:12:6"` (file, line, column), so a click on the
 * preview finds the exact place in the code instead of guessing by its text.
 *
 * Adapted from Dyad's component tagger
 * (github.com/dyad-sh/dyad, `@dyad-sh/react-vite-component-tagger`,
 * Apache-2.0) and Onlook's `data-oid` (github.com/onlook-dev/onlook,
 * Apache-2.0). Here it is a Babel step handed to `@vitejs/plugin-react`
 * through its `reactBabel` hook, so it needs no dependency of its own.
 *
 * NEVER IN A BUILD: `apply: "serve"`. `vite build` (the published site) does
 * not load this plugin, so no tag, no path and no line number ever reaches a
 * visitor. Keep the name and the attribute: the Pugi console reads them.
 */
import path from "node:path"
import type { Plugin } from "vite"

const ATTRIBUTE = "data-pugi-loc"

interface Position { line: number; column: number }
interface JsxNode {
  name: { type: string; name?: string }
  attributes: Array<{ type: string; name?: { name?: string } }>
  loc?: { start: Position } | null
}
interface BabelTypes {
  jsxAttribute: (name: unknown, value: unknown) => unknown
  jsxIdentifier: (name: string) => unknown
  stringLiteral: (value: string) => unknown
}

/** The Babel step: one attribute on each host element (`<h1>`, `<a>`), never on a component or a fragment. */
function tagElements(root: string) {
  return ({ types: t }: { types: BabelTypes }) => ({
    name: "pugi-tag",
    visitor: {
      JSXOpeningElement(nodePath: { node: JsxNode }, state: { filename?: string }) {
        const node = nodePath.node
        if (node.name.type !== "JSXIdentifier" || !node.name.name || !/^[a-z]/.test(node.name.name)) return
        if (!node.loc || !state.filename) return
        if (node.attributes.some((a) => a.type === "JSXAttribute" && a.name?.name === ATTRIBUTE)) return
        // The module id may carry a query (`./A.tsx?v=1`): the file is the part before it.
        const file = path.relative(root, state.filename.split("?")[0] ?? "").split(path.sep).join("/")
        if (!file.startsWith("src/")) return
        const where = `${file}:${node.loc.start.line}:${node.loc.start.column + 1}`
        node.attributes.push(t.jsxAttribute(t.jsxIdentifier(ATTRIBUTE), t.stringLiteral(where)) as JsxNode["attributes"][number])
      },
    },
  })
}

export function pugiTag(): Plugin {
  let root = process.cwd()
  return {
    name: "pugi-tag",
    apply: "serve",
    configResolved(config) {
      root = config.root
    },
    api: {
      reactBabel(babelConfig: { plugins: unknown[] }, context: { id: string }) {
        if (!/\.[jt]sx$/.test(context.id.split("?")[0] ?? "") || context.id.includes("/node_modules/")) return
        babelConfig.plugins.push(tagElements(root))
      },
    },
  }
}
