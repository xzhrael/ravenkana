const root = document.baseURI;
document.querySelector("base").href = root;
const paths = __ROUTES__;
const route = (id, m) => new URL(`${paths[id]}/${m}/`, root).href;
let navigation = 0;

async function navigate(id, m, replace = false) {
  const request = ++navigation;
  $("loadError").hidden = true;
  if (!library[id]) {
    try {
      const response = await fetch(new URL(`api/v1/collections/${id}.json`, root));
      if (!response.ok) throw Error(response.status);
      const data = await response.json();
      if (request !== navigation) return;
      library[id] = data;
    } catch {
      if (request !== navigation) return;
      if (view === "session") return toast("Couldn’t load that collection. Try again.");
      if (!deck) $("heading").textContent = "Ravenkana";
      $("loadError").hidden = false;
      $("retry").onclick = () => navigate(id, m, replace);
      return;
    }
  }
  if (replace) history.replaceState(null, "", route(id, m));
  $("library").removeAttribute("aria-busy");
  selectSource(id, m);
  app.classList.add("ready");
}

function restoreRoute() {
  const path = location.href.slice(root.length).split(/[?#]/)[0].replace(/index\.html$/, "");
  const parts = location.hash ? location.hash.slice(1).split("/") : path.split("/").filter(Boolean);
  const m = parts.pop() === "practice" ? "practice" : "study";
  const prefix = parts.join("/");
  const id = Object.keys(paths).find(key => paths[key] === prefix || key === prefix);
  navigate(id || "mnn1", m, true);
}

addEventListener("popstate", restoreRoute);
restoreRoute();
