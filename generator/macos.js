// Writes the Apple-specific outputs that generate.mjs describes in argv[0]: an NSColorList (.clr)
// and Terminal.app profiles, both of which store NSKeyedArchiver-encoded NSColor.
ObjC.import("AppKit");

const ANSI = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"];

function nscolor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return $.NSColor.colorWithSRGBRedGreenBlueAlpha(r, g, b, 1);
}

const archive = (hex) => $.NSKeyedArchiver.archivedDataWithRootObjectRequiringSecureCodingError(nscolor(hex), true, null);

function clr({ path, name, colors }) {
  const list = $.NSColorList.alloc.initWithName(name);
  colors.forEach(([key, hex], i) => list.insertColorKeyAtIndex(nscolor(hex), key, i));
  if (!list.writeToURLError($.NSURL.fileURLWithPath(path), null)) throw new Error(`could not write ${path}`);
}

function terminal({ path, name, background, foreground, cursor, selection, ansi }) {
  const profile = $.NSMutableDictionary.alloc.init;
  const set = (key, value) => profile.setObjectForKey(value, key);
  set("name", $(name));
  set("type", $("Window Settings"));
  set("ProfileCurrentVersion", $(2.07));
  set("BackgroundColor", archive(background));
  set("TextColor", archive(foreground));
  set("TextBoldColor", archive(foreground));
  set("CursorColor", archive(cursor));
  set("SelectionColor", archive(selection));
  ANSI.forEach((hue, i) => {
    set(`ANSI${hue}Color`, archive(ansi[i]));
    set(`ANSIBright${hue}Color`, archive(ansi[i + 8]));
  });
  if (!profile.writeToFileAtomically(path, true)) throw new Error(`could not write ${path}`);
}

function run(argv) {
  for (const job of JSON.parse(argv[0])) ({ clr, terminal })[job.kind](job);
}
