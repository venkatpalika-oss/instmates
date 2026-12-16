/* =========================================================
   InstMates – interactive content registry
   File: /assets/js/interactive/data/index.js

   Maps a data module name to a lazy import. Each module default-exports a
   frozen object { id: item }. Every item has a "type" matching the
   component that renders it, so a wrong pairing fails loudly in tests.
   Content rule: generic field logic only. No invented manufacturer fault
   codes or vendor-specific corrective actions (see docs/26).
========================================================= */

export const MODULES = Object.freeze({
  "signals-4-20ma": () => import("./signals-4-20ma.js?v=2026-12-16c")
});

export async function loadModule(name) {
  const load = MODULES[name];
  if (!load) throw new Error(`unknown data module "${name}"`);
  return (await load()).default;
}

/** "module#id" → item (throws when missing). */
export async function loadItem(ref) {
  const m = /^([a-z0-9-]+)#([a-z0-9-]+)$/.exec(ref || "");
  if (!m) throw new Error(`bad data reference "${ref}"`);
  const data = await loadModule(m[1]);
  const item = data[m[2]];
  if (!item) throw new Error(`no item "${m[2]}" in "${m[1]}"`);
  return item;
}
