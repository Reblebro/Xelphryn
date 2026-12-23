"use strict";
class Runtime {
  #active = new Map();
  async enable(plugin, api) {
    if (!plugin || typeof plugin.id !== "string" || !/^[a-z0-9-]+$/.test(plugin.id) || typeof plugin.start !== "function") throw new Error("Invalid plugin");
    if (this.#active.has(plugin.id)) throw new Error("Already enabled");
    this.#active.set(plugin.id, null);
    try {
      const stop = await plugin.start(Object.freeze({...api}));
      if (typeof stop !== "function") throw new Error("Plugin must return cleanup");
      this.#active.set(plugin.id, stop);
    } catch (error) { this.#active.delete(plugin.id); throw error; }
  }
  async disable(id) {
    const stop = this.#active.get(id);
    if (typeof stop !== "function") return false;
    await stop();
    this.#active.delete(id);
    return true;
  }
}
function applyTheme(document, css) {
  if (typeof css !== "string" || css.length > 262144) throw new Error("Invalid theme");
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
  return () => style.remove();
}
module.exports = {Runtime, applyTheme};
