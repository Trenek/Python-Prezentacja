// Bloki ```{.python .live}``` -> edytowalny kod + ▶ uruchamianie przez runner.py (Shift+Enter).
// Bloki ```{.python .live-setup #id}``` -> ukryty kod doklejany przed komórką
// (#prelude przed każdą, pozostałe przez setup="id").
(() => {
  const TOKEN = /(#.*)|([rbfRBF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(\d[\d_.]*|None|True|False)\b|\b(def|class|return|if|elif|else|for|while|in|not|and|or|is|with|as|import|from|try|except|finally|raise|lambda|pass|break|continue|print)\b|\b(\w+)(?=\()/g;
  const KINDS = ["c", "s", "n", "k", "f"]; // komentarz, napis, liczba, słowo kluczowe, wywołanie
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  function highlight(src) {
    let html = "", i = 0;
    for (const m of src.matchAll(TOKEN)) {
      const kind = KINDS[m.slice(1).findIndex(Boolean)];
      html += esc(src.slice(i, m.index)) + `<span class="tok-${kind}">${esc(m[0])}</span>`;
      i = m.index + m[0].length;
    }
    return html + esc(src.slice(i)) + "\n";
  }

  const SETUPS = {};
  for (const pre of document.querySelectorAll("pre.live-setup")) {
    const box = pre.closest("div.sourceCode");
    SETUPS[box.id] = pre.textContent;
    (box.closest(".code-copy-outer-scaffold") || box).remove();
  }

  for (const pre of document.querySelectorAll("pre.live")) {
    const box = pre.closest("div.sourceCode");
    const opt = box.dataset;
    const cell = document.createElement("div");
    cell.className = `live-cell live-${opt.layout || "stack"}`;
    cell.style.cssText = `--live-ratio:${opt.ratio || 70}%; --live-font:${opt.font || 18}px`;
    cell.innerHTML =
      '<div class="live-editor"><div class="live-code"><pre class="live-hl"><code></code></pre>' +
      '<textarea spellcheck="false"></textarea></div></div>' +
      '<div class="live-out"><div class="live-bar"><button>▶ Uruchom</button><span></span></div>' +
      '<pre class="live-output"></pre></div>';
    const [code, input, button, status, output] =
      ["code", "textarea", "button", ".live-bar span", ".live-output"].map((s) => cell.querySelector(s));

    input.value = pre.textContent;
    code.innerHTML = highlight(input.value);
    output.dataset.placeholder = (box.getAttribute("placeholder") || "").replaceAll("\\n", "\n");
    (box.closest(".code-copy-outer-scaffold") || box).replaceWith(cell);

    input.addEventListener("input", () => { code.innerHTML = highlight(input.value); });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation(); // reveal.js nie przełącza slajdów podczas pisania
      if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); run(); }
      if (e.key === "Tab") {
        e.preventDefault();
        input.setRangeText("    ", input.selectionStart, input.selectionEnd, "end");
        code.innerHTML = highlight(input.value);
      }
    });
    button.addEventListener("click", run);

    async function run() {
      if (button.disabled) return;
      button.disabled = true;
      output.textContent = "";
      const t0 = performance.now();
      const tick = () => { status.textContent = ((performance.now() - t0) / 1000).toFixed(1) + " s"; };
      const timer = setInterval(tick, 100);
      try {
        const setup = ["prelude", ...(opt.setup || "").split(" ")].map((id) => SETUPS[id] || "").join("\n");
        const res = await fetch("/run", { method: "POST", body: JSON.stringify({ code: input.value, setup }) });
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        for (let r; !(r = await reader.read()).done;) {
          output.textContent += r.value;
          output.scrollTop = output.scrollHeight;
        }
      } catch {
        output.textContent = "Brak runnera. Uruchom: python runner.py\ni otwórz http://127.0.0.1:8765/concurrency.html";
      }
      clearInterval(timer);
      tick();
      button.disabled = false;
    }
  }
})();

// Autodopasowanie jak w PowerPoincie (normAutofit): gdy treść slajdu nie mieści się w polu
// .body, czcionka maleje co 2,5%, aż się zmieści. Potrzebne, bo zastępcza czcionka jest szersza
// niż Aptos z pptx. Mierzy dopiero widoczny slajd (ukryte mają zerową wysokość).
(() => {
  function fit(slide) {
    for (const body of slide.querySelectorAll(".l2 .body")) {
      if (body.dataset.fitted) continue;
      body.dataset.fitted = "1";
      const base = parseFloat(getComputedStyle(body).fontSize);
      for (let scale = 1; body.scrollHeight > body.clientHeight + 1 && scale > 0.6;) {
        scale -= 0.025;
        body.style.fontSize = base * scale + "px";
      }
    }
  }
  Reveal.on("ready", (e) => fit(e.currentSlide));
  Reveal.on("slidechanged", (e) => fit(e.currentSlide));
})();
