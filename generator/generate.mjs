// Builds public/downloads/*, src/downloads.json and the generated README sections from palette.json.
// Run with `npm run generate`; the .clr and .terminal outputs need macOS and are skipped elsewhere.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const write = (path, text) => writeFileSync(new URL(path, root), text);
const json = (value) => JSON.stringify(value, null, 2) + "\n";

const { black, white, hues } = JSON.parse(read("palette.json"));
const HUES = Object.entries(hues).map(([key, hue]) => ({ key, ...hue, steps: Object.entries(hue.steps) }));
const STEPS = [...new Set(HUES.flatMap((h) => h.steps.map(([s]) => s)))].sort((a, b) => a - b);

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function color(ref) {
  if (ref.startsWith("#")) return ref;
  const [key, step] = ref.split("-");
  const hex = hues[key]?.steps[step];
  if (!hex) throw new Error(`unknown palette colour "${ref}"`);
  return hex;
}

// One block per hue: a comment line, then `line(hue, step, hex)` per step.
const blocks = (comment, line) =>
  HUES.map((h) => [comment(h), ...h.steps.map(([s, hex]) => line(h, s, hex))].join("\n")).join("\n\n");

// --- palette formats -------------------------------------------------------

const css = () => `:root {
${blocks((h) => `  /* ${h.name} */`, (h, s, hex) => `  --pigments-${h.key}-${s}: ${hex};`)}

  /* Base Colors */
  --pigments-black: ${black};
  --pigments-white: ${white};
}
`;

const scss = () => `// Pigments Color Palette SCSS Variables

${blocks((h) => `// ${h.name}`, (h, s, hex) => `$pigments-${h.key}-${s}: ${hex};`)}

// Base Colors
$pigments-black: ${black};
$pigments-white: ${white};

// Color Maps
$pigment-colors: (
${HUES.map((h) => `  "${h.key}": (\n${h.steps.map(([s]) => `    ${s}: $pigments-${h.key}-${s}`).join(",\n")}\n  )`).join(",\n")}
);
`;

const less = () => `// Pigments Color Palette LESS Variables

${blocks((h) => `// ${h.name}`, (h, s, hex) => `@pigments-${h.key}-${s}: ${hex};`)}

// Base Colors
@pigments-black: ${black};
@pigments-white: ${white};
`;

const bootstrap = () => `// Pigments Color System for Bootstrap
// Override Bootstrap's default variables with Pigments color system

// Color system
$white:    ${white};
${[100, 200, 300, 400, 500, 600, 700, 800, 900].map((s) => `$gray-${s}: ${color(`gray-${s}`)};`).join("\n")}
$black:    ${black};

// Pigments Color System
$pigments-colors: (
${HUES.map((h) => `  "${h.key}": (\n${h.steps.map(([s, hex]) => `    "${s}": ${hex}`).join(",\n")}\n  )`).join(",\n")}
);

// Theme Colors - Bootstrap uses these for components
$blue:    map-get(map-get($pigments-colors, "blue"), "700");
$indigo:  map-get(map-get($pigments-colors, "violet"), "800");
$purple:  map-get(map-get($pigments-colors, "violet"), "600");
$pink:    map-get(map-get($pigments-colors, "violet"), "400");
$red:     map-get(map-get($pigments-colors, "red"), "700");
$orange:  map-get(map-get($pigments-colors, "yellow"), "600");
$yellow:  map-get(map-get($pigments-colors, "yellow"), "400");
$green:   map-get(map-get($pigments-colors, "green"), "700");
$teal:    map-get(map-get($pigments-colors, "blue"), "500");
$cyan:    map-get(map-get($pigments-colors, "blue"), "300");

// Theme color default variables
$primary:       $blue;
$secondary:     $gray-600;
$success:       $green;
$info:          $cyan;
$warning:       $yellow;
$danger:        $red;
$light:         $gray-100;
$dark:          $gray-900;

// Functions to easily access pigments colors
@function pigments($color, $variant) {
  @return map-get(map-get($pigments-colors, $color), $variant);
}

// Usage example:
// .custom-element {
//   background-color: pigments("blue", "700");
//   color: pigments("gray", "100");
// }
`;

const gpl = () => `GIMP Palette
Name: Pigments
#
${HUES.flatMap((h) => h.steps.map(([s, hex]) => `${rgb(hex).join(" ")} pigments-${h.key}-${s}`)).join("\n")}
${rgb(black).join(" ")} pigments-black
${rgb(white).join(" ")} pigments-white
`;

const soc = () => `<?xml version="1.0" encoding="UTF-8"?>
<ooo:color-table xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:svg="http://www.w3.org/2000/svg" xmlns:ooo="http://openoffice.org/2004/office">
${blocks((h) => `  <!-- ${h.name} -->`, (h, s, hex) => `  <draw:color draw:name="pigments-${h.key}-${s}" draw:color="${hex}"/>`)}

  <!-- Base Colors -->
  <draw:color draw:name="pigments-black" draw:color="${black}"/>
  <draw:color draw:name="pigments-white" draw:color="${white}"/>
</ooo:color-table>
`;

const sty = () => `\\usepackage{xcolor}
${HUES.map((h) => [`% ${h.name}`, ...h.steps.map(([s, hex]) => `\\definecolor{${h.key}-${s}}{HTML}{${hex.slice(1)}}`)].join("\n")).join("\n")}
`;

const paletteJson = () =>
  json({ ...Object.fromEntries(HUES.map((h) => [h.key, Object.fromEntries(h.steps)])), black, white });

const material = () =>
  json({
    palettes: HUES.map((h) => ({ name: `pigments-${h.key}`, colors: h.steps.map(([name, value]) => ({ name, value })) })),
    theme: {
      primary: color("blue-700"),
      "primary-variant": color("blue-1000"),
      secondary: color("violet-700"),
      "secondary-variant": color("violet-1000"),
      background: color("gray-100"),
      surface: white,
      error: color("red-700"),
      "on-primary": white,
      "on-secondary": white,
      "on-background": color("gray-1000"),
      "on-surface": color("gray-1000"),
      "on-error": white,
    },
  });

const sketch = () =>
  json({
    compatibleVersion: "2.0",
    pluginVersion: "2.0",
    colors: [
      ...HUES.flatMap((h) => h.steps.map(([s, hex]) => [`pigments-${h.key}-${s}`, hex])),
      ["pigments-black", black],
      ["pigments-white", white],
    ].map(([name, hex]) => {
      const [red, green, blue] = rgb(hex).map((c) => c / 255);
      return { name, red, green, blue, alpha: 1 };
    }),
  });

const tailwind = () => `module.exports = {
  theme: {
    extend: {
      colors: {
${HUES.map((h) => `        'pigments-${h.key}': {\n${h.steps.map(([s, hex]) => `          ${s}: '${hex}',`).join("\n")}\n        },`).join("\n")}
        'pigments-black': '${black}',
        'pigments-white': '${white}',
      },
    },
  },
};
`;

const react = () => `// theme.js - For use with styled-components
import { createGlobalStyle } from 'styled-components';

export const theme = {
  pigments: {
${HUES.map((h) => `    ${h.key}: {\n${h.steps.map(([s, hex]) => `      ${s}: '${hex}',`).join("\n")}\n    },`).join("\n")}
    black: '${black}',
    white: '${white}',
  },
  // Semantic theme colors based on the pigments palette
  colors: {
${[
  ["primary", "blue-700"], ["secondary", "violet-700"], ["success", "green-700"], ["warning", "yellow-600"],
  ["danger", "red-700"], ["info", "blue-500"], ["light", "gray-100"], ["dark", "gray-1000"],
  ["background", "gray-100"], ["text", "gray-1000"], ["muted", "gray-500"], ["border", "gray-200"],
].map(([k, ref]) => `    ${k}: '${color(ref)}', // ${ref}`).join("\n")}
  },
  typography: {
    fontFamily: {
      sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      serif: 'Georgia, "Times New Roman", serif',
      mono: 'SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    },
    fontWeight: {
      light: 300,
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    fontSize: {
      xs: '0.75rem',
      sm: '0.875rem',
      md: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
      '5xl': '3rem',
    },
  },
  spacing: {
    xs: '0.25rem',
    sm: '0.5rem',
    md: '1rem',
    lg: '1.5rem',
    xl: '2rem',
    '2xl': '3rem',
    '3xl': '4rem',
    '4xl': '6rem',
  },
  borderRadius: {
    none: '0',
    sm: '0.125rem',
    md: '0.25rem',
    lg: '0.5rem',
    full: '9999px',
  },
  shadows: {
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
  breakpoints: {
    xs: '0px',
    sm: '576px',
    md: '768px',
    lg: '992px',
    xl: '1200px',
    '2xl': '1400px',
  },
};

// Example of how to create CSS custom properties from the theme
export const GlobalStyle = createGlobalStyle\`
  :root {
${blocks((h) => `    /* ${h.name} */`, (h, s) => `    --pigments-${h.key}-${s}: \${props => props.theme.pigments.${h.key}[${s}]};`)}

    /* Base Colors */
    --pigments-black: \${props => props.theme.pigments.black};
    --pigments-white: \${props => props.theme.pigments.white};
  }
\`;
`;

function svg() {
  const rows = Math.max(...HUES.map((h) => h.steps.length));
  const group = (h, i) => `  <g id="${h.key}-swatches" transform="translate(${30 + 100 * i}, 80)">
    <text x="0" y="15" class="color-label">${cap(h.key)}</text>
${h.steps.map(([, hex], j) => `    <rect x="0" y="${25 + 30 * j}" width="70" height="30" fill="${hex}" stroke="#ccc" />`).join("\n")}
${h.steps.map(([s], j) => `    <text x="35" y="${40 + 30 * j}" class="label${s > 500 ? " dark-text" : ""}">${s}</text>`).join("\n")}
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${60 + 100 * HUES.length} ${130 + 30 * rows}">
  <style>
    text {
      font-family: Arial, sans-serif;
      font-size: 10px;
      fill: #333;
    }
    .label {
      font-size: 9px;
      text-anchor: middle;
      dominant-baseline: middle;
    }
    .color-label {
      font-size: 12px;
      font-weight: bold;
      text-anchor: start;
    }
    .dark-text {
      fill: #fff;
    }
  </style>

${HUES.map(group).join("\n\n")}
</svg>
`;
}

// --- editor and terminal themes ---------------------------------------------
// themes/template.json values are `$role` or `$role/aa` (hex alpha); themes/<variant>.json maps roles to palette colours.

const template = JSON.parse(read("generator/themes/template.json"));
const ANSI = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"];

// Composites a `#rrggbbaa` over `base`, for targets without alpha.
function flatten(hex, base) {
  if (hex.length === 7) return hex;
  const a = parseInt(hex.slice(7), 16) / 255;
  const [fg, bg] = [rgb(hex), rgb(base)];
  return "#" + fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)).toString(16).padStart(2, "0")).join("");
}

const VARIANTS = ["dark", "light"].map((variant) => {
  const { name, type, roles } = JSON.parse(read(`generator/themes/${variant}.json`));
  const resolve = (v) => {
    if (Array.isArray(v)) return v.map(resolve);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)]));
    if (typeof v !== "string" || !v.startsWith("$")) return v;
    const [role, alpha = ""] = v.slice(1).split("/");
    if (!(role in roles)) throw new Error(`${variant}: unknown role "${role}"`);
    return color(roles[role]) + alpha;
  };
  const theme = { name, type, ...resolve(template) };
  const bg = resolve("$bg");
  return { variant, name, theme, role: (r) => resolve(`$${r}`), solid: (ref) => flatten(resolve(ref), bg) };
});

// Terminal colours shared by the iTerm2, Windows Terminal and Terminal.app outputs.
function terminal({ theme, solid }) {
  const c = theme.colors;
  return {
    background: c["terminal.background"],
    foreground: c["terminal.foreground"],
    cursor: c["terminalCursor.foreground"],
    selection: solid("$selection/aa"),
    ansi: [...ANSI.map((h) => c[`terminal.ansi${h}`]), ...ANSI.map((h) => c[`terminal.ansiBright${h}`])],
  };
}

const vscode = ({ theme }) => json(theme);

const tmux = ({ variant, role: r }) => `# Pigments ${variant} for tmux, generated from palette.json
# Hex colours need RGB support in the outer terminal; drop this if yours lacks it.
set -as terminal-features ",xterm-256color:RGB"

set -g status-style "bg=${r("bg")},fg=${r("fg-soft")}"
set -g status-left "#[bg=${r("accent")},fg=${r("bg")},bold] #S #[default] "
set -g status-left-length 30
set -g status-right "#[fg=${r("fg-muted")}]#{?client_prefix,#[fg=${r("constant")}]prefix ,}%Y-%m-%d %H:%M "
set -g window-status-format " #I #W "
set -g window-status-style "fg=${r("fg-muted")}"
set -g window-status-current-format " #[fg=${r("accent")}]#I#[fg=${r("fg")}] #W "
set -g window-status-current-style "bg=${r("surface")},fg=${r("fg")},bold"
set -g window-status-activity-style "fg=${r("warning")}"
set -g window-status-bell-style "fg=${r("error")},bold"
set -g window-status-separator ""

set -g pane-border-style "fg=${r("surface")}"
set -g pane-active-border-style "fg=${r("accent")}"
set -g display-panes-colour "${r("fg-muted")}"
set -g display-panes-active-colour "${r("accent")}"

set -g message-style "bg=${r("surface")},fg=${r("fg")}"
set -g message-command-style "bg=${r("surface")},fg=${r("accent")}"
set -g mode-style "bg=${r("selection")},fg=${r("fg")}"
set -g copy-mode-match-style "bg=${r("find")},fg=${r("fg")}"
set -g copy-mode-current-match-style "bg=${r("constant")},fg=${r("bg")}"
set -g popup-border-style "fg=${r("accent")}"
set -g menu-style "bg=${r("surface")},fg=${r("fg")}"
set -g menu-selected-style "bg=${r("selection")},fg=${r("fg")}"
set -g menu-border-style "fg=${r("surface")}"
set -g clock-mode-colour "${r("accent")}"
`;

function iterm(v) {
  const t = terminal(v);
  const entry = (key, hex) => {
    const [red, green, blue] = rgb(hex).map((c) => c / 255);
    return `\t<key>${key}</key>
\t<dict>
\t\t<key>Alpha Component</key>
\t\t<real>1</real>
\t\t<key>Blue Component</key>
\t\t<real>${blue}</real>
\t\t<key>Color Space</key>
\t\t<string>sRGB</string>
\t\t<key>Green Component</key>
\t\t<real>${green}</real>
\t\t<key>Red Component</key>
\t\t<real>${red}</real>
\t</dict>`;
  };
  const colors = [
    ...t.ansi.map((hex, i) => [`Ansi ${i} Color`, hex]),
    ["Background Color", t.background],
    ["Badge Color", v.role("error-text")],
    ["Bold Color", t.foreground],
    ["Cursor Color", t.cursor],
    ["Cursor Guide Color", v.solid("$surface/80")],
    ["Cursor Text Color", t.background],
    ["Foreground Color", t.foreground],
    ["Link Color", v.role("accent")],
    ["Match Background Color", v.solid("$find/aa")],
    ["Selected Text Color", t.foreground],
    ["Selection Color", t.selection],
    ["Tab Color", t.background],
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${colors.map(([k, hex]) => entry(k, hex)).join("\n")}
</dict>
</plist>
`;
}

function winterm(v) {
  const t = terminal(v);
  const names = ["black", "red", "green", "yellow", "blue", "purple", "cyan", "white"];
  return json({
    name: v.name,
    background: t.background,
    foreground: t.foreground,
    ...Object.fromEntries(names.map((n, i) => [n, t.ansi[i]])),
    ...Object.fromEntries(names.map((n, i) => [`bright${cap(n)}`, t.ansi[i + 8]])),
    selectionBackground: t.selection,
    cursorColor: t.cursor,
  });
}

// [group, fg, bg, attr, sp]; colours are role refs as in template.json, "" for NONE.
const VIM = [
  ["Normal", "$fg", "$bg"],
  ["Comment", "$fg-muted", "", "italic"],
  ["Constant", "$constant"],
  ["String", "$string"],
  ["Character", "$string"],
  ["Identifier", "$fg"],
  ["Function", "$function"],
  ["Statement", "$keyword"],
  ["Operator", "$operator"],
  ["PreProc", "$meta"],
  ["Include", "$keyword"],
  ["Type", "$type"],
  ["Special", "$escape"],
  ["Tag", "$error-text"],
  ["Delimiter", "$operator"],
  ["Underlined", "$accent", "", "underline"],
  ["Error", "$error", "", "underline"],
  ["Todo", "$constant", "", "bold"],
  ["Title", "$function", "", "bold"],
  ["Directory", "$accent"],
  ["LineNr", "$fg-faint"],
  ["CursorLineNr", "$fg-soft", "$surface/80"],
  ["CursorLine", "", "$surface/80"],
  ["CursorColumn", "", "$surface/80"],
  ["ColorColumn", "", "$surface/80"],
  ["SignColumn", "$fg-faint", "$bg"],
  ["FoldColumn", "$fg-faint", "$bg"],
  ["Folded", "$fg-muted", "$surface"],
  ["NonText", "$whitespace"],
  ["SpecialKey", "$whitespace"],
  ["EndOfBuffer", "$whitespace"],
  ["Conceal", "$fg-muted"],
  ["Visual", "", "$selection/aa"],
  ["Search", "", "$find/55"],
  ["IncSearch", "$fg", "$find/aa"],
  ["CurSearch", "$fg", "$find/aa"],
  ["MatchParen", "$accent", "$selection/66", "bold"],
  ["StatusLine", "$fg", "$surface"],
  ["StatusLineNC", "$fg-muted", "$bg"],
  ["StatusLineTerm", "$fg", "$surface"],
  ["StatusLineTermNC", "$fg-muted", "$bg"],
  ["VertSplit", "$surface", "$bg"],
  ["TabLine", "$fg-muted", "$bg"],
  ["TabLineSel", "$fg", "$surface"],
  ["TabLineFill", "", "$bg"],
  ["Pmenu", "$fg", "$surface"],
  ["PmenuSel", "$fg", "$selection"],
  ["PmenuMatch", "$accent", "$surface"],
  ["PmenuMatchSel", "$accent", "$selection"],
  ["PmenuSbar", "", "$surface"],
  ["PmenuThumb", "", "$guide"],
  ["WildMenu", "$fg", "$selection"],
  ["QuickFixLine", "", "$selection/55"],
  ["ModeMsg", "$fg", "", "bold"],
  ["MoreMsg", "$success"],
  ["Question", "$success"],
  ["ErrorMsg", "$error-text"],
  ["WarningMsg", "$warning"],
  ["DiffAdd", "", "$diff-inserted/66"],
  ["DiffDelete", "$fg-faint", "$diff-removed/66"],
  ["DiffChange", "", "$selection/44"],
  ["DiffText", "", "$selection/aa"],
  ["SpellBad", "", "", "undercurl", "$error"],
  ["SpellCap", "", "", "undercurl", "$warning"],
  ["SpellLocal", "", "", "undercurl", "$accent"],
  ["SpellRare", "", "", "undercurl", "$meta"],
  ["Cursor", "$bg", "$constant"],
  ["diffAdded", "$inserted"],
  ["diffRemoved", "$error-text"],
  ["diffChanged", "$constant"],
];

function vim() {
  const block = (v) => {
    const hi = ([group, fg = "", bg = "", attr = "NONE", sp = ""]) =>
      `  hi ${group} guifg=${fg ? v.solid(fg) : "NONE"} guibg=${bg ? v.solid(bg) : "NONE"} guisp=${sp ? v.solid(sp) : "NONE"} gui=${attr} cterm=${attr}`;
    return [...VIM.map(hi), `  let g:terminal_ansi_colors = [${terminal(v).ansi.map((hex) => `'${hex}'`).join(", ")}]`].join("\n");
  };
  const [dark, light] = VARIANTS;
  return `" Pigments, generated from palette.json; picks the variant from 'background'.
hi clear
if exists('syntax_on')
  syntax reset
endif
let g:colors_name = 'pigments'

if &background ==# 'dark'
${block(dark)}
else
${block(light)}
endif
`;
}

// --- outputs ----------------------------------------------------------------

const perVariant = (id, label, file, build) =>
  VARIANTS.map((v) => ({ id: `${id}-${v.variant}`, name: `${label} (${cap(v.variant)})`, file: file(v.variant), build: () => build(v) }));

const FORMATS = [
  { id: "apple", name: "Apple Color List", file: "pigments.clr", macos: "clr" },
  { id: "scss", name: "SCSS Variables", file: "_pigments.scss", build: scss },
  { id: "bootstrap", name: "Bootstrap SCSS", file: "pigments.bootstrap.scss", build: bootstrap },
  { id: "css", name: "CSS Variables", file: "pigments.css", build: css },
  { id: "gimp", name: "GIMP Palette", file: "pigments.gpl", build: gpl },
  ...perVariant("iterm", "iTerm2 Colors", (v) => `pigments-${v}.itermcolors`, iterm),
  { id: "json", name: "JSON", file: "pigments.json", build: paletteJson },
  { id: "less", name: "LESS Variables", file: "pigments.less", build: less },
  { id: "libreoffice", name: "LibreOffice Palette", file: "pigments.soc", build: soc },
  { id: "material", name: "Material Design", file: "pigments.material.json", build: material },
  { id: "react", name: "React Theme", file: "pigments.react.theme.js", build: react },
  { id: "sketch", name: "Sketch Palette", file: "pigments.sketchpalette", build: sketch },
  { id: "svg", name: "SVG Swatches", file: "pigments.svg", build: svg },
  { id: "tailwind", name: "Tailwind Config", file: "pigments.tailwind.config.js", build: tailwind },
  ...VARIANTS.map((v) => ({ id: `terminal-${v.variant}`, name: `Terminal.app Profile (${cap(v.variant)})`, file: `pigments-${v.variant}.terminal`, macos: "terminal", variant: v })),
  { id: "tex", name: "TeX", file: "pigments.sty", build: sty },
  ...perVariant("tmux", "tmux Theme", (v) => `pigments-${v}.tmux.conf`, tmux),
  { id: "vim", name: "Vim Colorscheme", file: "pigments.vim", build: vim },
  ...perVariant("vscode", "VS Code Theme", (v) => `pigments-${v}.vscode.json`, vscode),
  ...perVariant("winterm", "Windows Terminal Theme", (v) => `pigments-${v}.winterm.json`, winterm),
];

// Files earlier versions published under other names.
for (const old of ["pigments.itermcolors", "pigments.vscode.json", "pigments.winterm.json"]) {
  rmSync(new URL(`public/downloads/${old}`, root), { force: true });
}

const downloads = (file) => fileURLToPath(new URL(`public/downloads/${file}`, root));
const macos = [];
for (const f of FORMATS) {
  if (f.build) write(`public/downloads/${f.file}`, f.build());
  else if (f.macos === "clr") {
    const colors = HUES.flatMap((h) => h.steps.map(([s, hex]) => [`pigments-${h.key}-${s}`, hex]));
    macos.push({ kind: "clr", path: downloads(f.file), name: "Pigments", colors: [...colors, ["pigments-black", black], ["pigments-white", white]] });
  } else if (f.macos === "terminal") {
    const t = terminal(f.variant);
    macos.push({ kind: "terminal", path: downloads(f.file), name: f.variant.name, ...t });
  }
}
if (process.platform === "darwin") {
  execFileSync("osascript", ["-l", "JavaScript", fileURLToPath(new URL("macos.js", import.meta.url)), JSON.stringify(macos)]);
} else {
  console.warn(`skipped (needs macOS): ${macos.map((m) => m.path).join(", ")}`);
}

write("src/downloads.json", json(FORMATS.map(({ id, name, file }) => ({ id, name, filePath: `/downloads/${file}`, fileName: file }))));

// README: replace the text between <!-- generated:NAME --> and <!-- /generated:NAME -->.
const swatch = (hex) => `![${hex}](https://placehold.co/100x100/${hex.slice(1)}/${hex.slice(1)}.png) \`${hex}\``;
const sections = {
  palette: [
    `| Color | ${STEPS.join(" | ")} |`,
    `|:--|${STEPS.map(() => ":--").join("|")}|`,
    ...HUES.map((h) => `| ${h.name} | ${STEPS.map((s) => (hues[h.key].steps[s] ? swatch(hues[h.key].steps[s]) : "")).join(" | ")} |`),
  ].join("\n"),
  formats: [
    "| Format | Filename |",
    "|:--|:--|",
    ...FORMATS.map((f) => `| ${f.name} | [\`${f.file}\`](public/downloads/${f.file}) |`),
  ].join("\n"),
};
let readme = read("README.md");
for (const [name, body] of Object.entries(sections)) {
  const re = new RegExp(`(<!-- generated:${name} -->\\n)[\\s\\S]*?(\\n<!-- /generated:${name} -->)`);
  if (!re.test(readme)) throw new Error(`README.md lacks the generated:${name} markers`);
  readme = readme.replace(re, (_, open, close) => open + body + close);
}
write("README.md", readme);
