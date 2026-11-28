import { createKernel, checkSupport } from "./vendor/unkernel/web.mjs";
import { Terminal } from "./vendor/xterm/xterm.mjs";
import { FitAddon } from "./vendor/xterm/addon-fit.mjs";

const bootBtn = document.getElementById("boot");
const hint = document.getElementById("hint");
const intro = document.getElementById("intro");
const view = document.getElementById("terminal-view");
const statusEl = document.getElementById("status");
const chipsEl = document.getElementById("chips");

const STAGE_HE = {
  memory: "מקצה זיכרון למכונה…",
  compile: "מוריד ומרכיב את הקרנל (11MB, פעם אחת)…",
  instantiate: "מפעיל את הקרנל…",
  start: "מאתחל את מערכת ההפעלה…",
};

let vm = null;

function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = cls || "";
}

async function boot() {
  bootBtn.disabled = true;

  let support;
  try {
    support = await checkSupport();
  } catch (e) {
    support = { ok: false, problems: [String(e && e.message || e)] };
  }
  if (!support.ok) {
    hint.textContent = "הדפדפן הזה עוד לא תומך (צריך Chrome 137 ומעלה): " + support.problems.join("; ");
    bootBtn.disabled = false;
    return;
  }

  intro.hidden = true;
  view.hidden = false;
  setStatus("מתחיל…");

  const term = new Terminal({
    fontSize: 13,
    fontFamily: 'ui-monospace, "Cascadia Mono", Menlo, monospace',
    cursorBlink: true,
    convertEol: true,
    theme: { background: "#0d1117" },
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(document.getElementById("terminal"));
  fit.fit();

  try {
    vm = await createKernel({
      memoryMiB: 128,
      onProgress: (p) => setStatus(STAGE_HE[p.stage] || p.stage),
    });
  } catch (e) {
    setStatus("ההפעלה נכשלה: " + (e && e.message || e), "err");
    intro.hidden = false;
    view.hidden = true;
    bootBtn.disabled = false;
    return;
  }

  vm.onOutput((bytes) => term.write(bytes));
  term.onData((d) => vm.write(d));

  const syncSize = () => {
    fit.fit();
    if (vm && term.cols && term.rows) vm.resize(term.cols, term.rows);
  };
  window.addEventListener("resize", syncSize);
  syncSize();

  setStatus("רץ — לינוקס שלך, בתוך הטאב הזה", "ok");

  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-cmd]");
    if (b && vm) {
      vm.write(b.dataset.cmd + "\n");
      term.focus();
    }
  });

  vm.exited.then(({ kind }) => {
    setStatus("המכונה נכבתה (" + kind + "). רעננו את הדף כדי להפעיל מחדש.", "err");
    vm = null;
  });
}

bootBtn.addEventListener("click", boot);
