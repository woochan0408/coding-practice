// 코테 연습장: 문제 목록 / 문제 풀기 / 채점 / 기록 (브라우저 저장소)
(() => {
  const app = document.getElementById("app");
  const pyStatus = document.getElementById("py-status");
  const STORE_KEY = "cp:v1";
  const RUN_TIMEOUT_MS = 10000;
  const SUBMIT_TIMEOUT_MS = 30000;

  // ---------- 저장소 ----------
  function loadStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { problems: {} }; }
    catch (e) { return { problems: {} }; }
  }
  let store = loadStore();
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {} }
  function rec(id) {
    if (!store.problems[id]) store.problems[id] = { draft: null, submissions: [], timer: { elapsed: 0, startedAt: 0, running: false } };
    return store.problems[id];
  }
  function statusOf(id) {
    const r = store.problems[id];
    if (!r || !r.submissions.length) return "new";
    if (!r.submissions.some(s => s.passed === s.total)) return "tried";
    return r.helped ? "helped" : "solved";
  }
  function bestTime(id) {
    const r = store.problems[id];
    if (!r) return null;
    const ok = r.submissions.filter(s => s.passed === s.total && s.elapsed != null).map(s => s.elapsed);
    return ok.length ? Math.min(...ok) : null;
  }

  // ---------- 유틸 ----------
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fmtClock = sec => {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = String(m).padStart(2, "0"), ss = String(s).padStart(2, "0");
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };
  const fmtDate = t => {
    const d = new Date(t);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  function pyRepr(v) {
    if (v === null) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "string") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(pyRepr).join(", ") + "]";
    if (typeof v === "object") return "{" + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyRepr(x)}`).join(", ") + "}";
    return String(v);
  }
  const short = (s, n = 160) => (s.length > n ? s.slice(0, n) + ` … (${s.length.toLocaleString()}자)` : s);

  // ---------- 파이썬 워커 ----------
  let worker = null, workerReady = false, pending = null, seq = 0;
  function setPy(state, text) { pyStatus.dataset.state = state; pyStatus.textContent = text; }
  function startWorker() {
    workerReady = false;
    setPy("loading", "파이썬 준비 중…");
    worker = new Worker("worker.js");
    worker.onmessage = e => {
      const msg = e.data;
      if (msg.type === "ready") { workerReady = true; setPy("ready", "파이썬 준비됨"); }
      if (msg.type === "result" && pending && pending.id === msg.id) {
        clearTimeout(pending.timer);
        const p = pending; pending = null;
        setPy("ready", "파이썬 준비됨");
        p.resolve(msg.data);
      }
    };
    worker.onerror = () => setPy("loading", "파이썬을 불러오지 못했어요. 새로고침해 주세요.");
  }
  function runPython(code, cases, timeoutMs) {
    return new Promise(resolve => {
      const id = ++seq;
      const timer = setTimeout(() => {
        if (!pending || pending.id !== id) return;
        pending = null;
        worker.terminate();
        startWorker();
        resolve({ timeout: true });
      }, timeoutMs + (workerReady ? 0 : 20000));
      pending = { id, resolve, timer };
      setPy("running", "실행 중…");
      worker.postMessage({ id, code, cases });
    });
  }
  startWorker();

  // ---------- 데이터 ----------
  let index = [];
  const cache = {};
  async function loadIndex() {
    const r = await fetch("problems/index.json", { cache: "no-cache" });
    index = await r.json();
  }
  async function loadProblem(id) {
    if (!cache[id]) cache[id] = await (await fetch(`problems/${id}.json`, { cache: "no-cache" })).json();
    return cache[id];
  }

  // ---------- 라우팅 ----------
  let cleanup = null;
  async function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    const m = location.hash.match(/^#\/p\/([\w-]+)/);
    if (!index.length) await loadIndex();
    if (m) await renderProblem(m[1]); else renderList();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  // ---------- 목록 ----------
  let listFilter = "all";
  function renderList() {
    document.title = "코테 연습장";
    const solved = index.filter(p => ["solved", "helped"].includes(statusOf(p.id))).length;
    const helped = index.filter(p => statusOf(p.id) === "helped").length;
    const tried = index.filter(p => statusOf(p.id) === "tried").length;
    const types = [...new Set(index.map(p => p.type))];
    const filters = [["all", "전체"], ["tried", "틀린 문제"], ["new", "안 푼 문제"], ["solved", "푼 문제"], ["helped", "도움 받은 문제"], ...types.map(t => ["type:" + t, t])];
    const shown = index.filter(p => {
      if (listFilter === "all") return true;
      if (listFilter.startsWith("type:")) return p.type === listFilter.slice(5);
      return statusOf(p.id) === listFilter;
    });
    const label = { solved: "해결", helped: "도움", tried: "다시 풀기", new: "안 품" };
    app.innerHTML = `
      <section class="list">
        <h1>문제 목록</h1>
        <div class="summary"><span>전체 <b>${index.length}</b></span><span>해결 <b>${solved}</b></span><span>도움 <b>${helped}</b></span><span>다시 풀 문제 <b>${tried}</b></span></div>
        <div class="filters">${filters.map(([k, t]) => `<button class="chip" data-f="${esc(k)}" aria-pressed="${k === listFilter}">${esc(t)}</button>`).join("")}</div>
        <div class="table-wrap">
          <table class="problems">
            <thead><tr><th>상태</th><th>문제</th><th>유형</th><th>난이도</th><th>최단 해결</th><th>제출</th><th>마지막 시도</th></tr></thead>
            <tbody>
              ${shown.map(p => {
                const st = statusOf(p.id), r = store.problems[p.id], b = bestTime(p.id);
                const last = r && r.submissions.length ? fmtDate(r.submissions[r.submissions.length - 1].at) : "-";
                return `<tr class="row" data-id="${esc(p.id)}">
                  <td><span class="status ${st}">${label[st]}</span></td>
                  <td class="title"><a href="#/p/${esc(p.id)}">${esc(p.title)}</a></td>
                  <td>${esc(p.type)}</td><td>${esc(p.level)}</td>
                  <td class="num">${b === null ? "-" : fmtClock(b)}</td>
                  <td class="num">${r ? r.submissions.length : 0}</td>
                  <td class="num">${last}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
          ${shown.length ? "" : `<p class="empty">해당하는 문제가 없어요.</p>`}
        </div>
      </section>`;
    app.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => { listFilter = b.dataset.f; renderList(); }));
    app.querySelectorAll("tr.row").forEach(tr => tr.addEventListener("click", e => {
      if (e.target.closest("a")) return;
      location.hash = `#/p/${tr.dataset.id}`;
    }));
  }

  // ---------- 문제 화면 ----------
  async function renderProblem(id) {
    let p;
    try { p = await loadProblem(id); }
    catch (e) { app.innerHTML = `<section class="list"><p class="empty">문제를 찾을 수 없어요. <a href="#/">목록으로</a></p></section>`; return; }
    document.title = `${p.title} · 코테 연습장`;
    const r = rec(id);
    const ioRows = p.examples.map(ex => `<tr>${ex.args.map(a => `<td>${esc(pyRepr(a))}</td>`).join("")}<td>${esc(pyRepr(ex.expected))}</td></tr>`).join("");

    app.innerHTML = `
      <div class="solve">
        <article class="desc"><div class="desc-inner">
          <a class="back" href="#/">← 문제 목록</a>
          <div class="p-meta"><span class="lv">${esc(p.level)}</span><span>${esc(p.type)}</span></div>
          <h1 class="p-title">${esc(p.title)}</h1>
          ${p.description.replace(/<h3>입출력 예 설명<\/h3>/, `<h3>입출력 예</h3><div style="overflow-x:auto"><table class="io-table"><tr>${p.params.map(x => `<th>${esc(x)}</th>`).join("")}<th>result</th></tr>${ioRows}</table></div><h3>입출력 예 설명</h3>`)}
        </div></article>
        <section class="work">
          <div class="toolbar">
            <div class="stopwatch">
              <span class="clock" id="clock">00:00</span>
              <button class="btn" id="sw-toggle" type="button">시작</button>
              <button class="btn" id="sw-reset" type="button">리셋</button>
            </div>
            <div class="actions">
              <button class="btn" id="helped" type="button" aria-pressed="${r.helped ? "true" : "false"}" title="힌트나 도움을 받고 푼 문제로 표시">도움 받음</button>
              <button class="btn" id="reset-code" type="button">초기화</button>
              <button class="btn" id="run" type="button" title="⌘/Ctrl + Enter">예제 실행</button>
              <button class="btn primary" id="submit" type="button">제출</button>
            </div>
          </div>
          <div class="editor" id="editor"></div>
          <div class="bottom">
            <div class="tabs" role="tablist">
              <button class="tab" id="tab-result" role="tab" aria-selected="true" type="button">실행 결과</button>
              <button class="tab" id="tab-history" role="tab" aria-selected="false" type="button">제출 기록 (${r.submissions.length})</button>
            </div>
            <div class="panel" id="panel"><p class="hint">예제 실행은 입출력 예만, 제출은 숨은 테스트까지 채점해요. 타이머는 코드를 치기 시작하면 자동으로 켜져요.</p></div>
          </div>
        </section>
      </div>`;

    // 에디터
    const cm = CodeMirror(document.getElementById("editor"), {
      value: r.draft ?? p.template,
      mode: "python", theme: "practice", lineNumbers: true, indentUnit: 4, tabSize: 4,
      indentWithTabs: false, matchBrackets: true, autoCloseBrackets: true, styleActiveLine: true,
      extraKeys: {
        Tab: c => c.somethingSelected() ? c.indentSelection("add") : c.replaceSelection("    ", "end"),
        "Shift-Tab": c => c.indentSelection("subtract"),
        // 줄 앞 공백에서 지우기를 누르면 들여쓰기 한 칸(4칸)씩 지운다
        Backspace: c => {
          if (c.somethingSelected()) return CodeMirror.Pass;
          const cur = c.getCursor(), before = c.getLine(cur.line).slice(0, cur.ch);
          if (cur.ch === 0 || /[^ ]/.test(before)) return CodeMirror.Pass;
          const n = cur.ch % 4 || 4;
          c.replaceRange("", { line: cur.line, ch: cur.ch - n }, cur);
        },
        "Cmd-Enter": () => doRun(), "Ctrl-Enter": () => doRun(),
        "Cmd-/": "toggleComment", "Ctrl-/": "toggleComment",
      },
    });
    cm.on("change", () => {
      r.draft = cm.getValue(); save();
      if (!r.timer.running && r.timer.elapsed === 0) toggleTimer();
    });
    setTimeout(() => cm.refresh(), 0);

    // 타이머
    const clockEl = document.getElementById("clock"), swBtn = document.getElementById("sw-toggle");
    const elapsed = () => r.timer.elapsed + (r.timer.running ? (Date.now() - r.timer.startedAt) / 1000 : 0);
    function tick() {
      clockEl.textContent = fmtClock(elapsed());
      swBtn.textContent = r.timer.running ? "일시정지" : (r.timer.elapsed > 0 ? "계속" : "시작");
    }
    function toggleTimer() {
      if (r.timer.running) { r.timer.elapsed = elapsed(); r.timer.running = false; }
      else { r.timer.startedAt = Date.now(); r.timer.running = true; }
      save(); tick();
    }
    swBtn.addEventListener("click", toggleTimer);
    armTwice(document.getElementById("sw-reset"), "리셋", "한 번 더", () => { r.timer = { elapsed: 0, startedAt: 0, running: false }; save(); tick(); });
    const iv = setInterval(tick, 250); tick();

    const helpedBtn = document.getElementById("helped");
    helpedBtn.addEventListener("click", () => { r.helped = !r.helped; helpedBtn.setAttribute("aria-pressed", r.helped ? "true" : "false"); save(); });
    armTwice(document.getElementById("reset-code"), "초기화", "한 번 더 누르면 초기화", () => { cm.setValue(p.template); r.draft = null; save(); });

    // 결과 패널
    const panel = document.getElementById("panel");
    const tabRes = document.getElementById("tab-result"), tabHist = document.getElementById("tab-history");
    function showTab(which) {
      tabRes.setAttribute("aria-selected", String(which === "result"));
      tabHist.setAttribute("aria-selected", String(which === "history"));
      if (which === "history") renderHistory();
    }
    tabRes.addEventListener("click", () => { showTab("result"); panel.innerHTML = lastResultHtml || ""; });
    tabHist.addEventListener("click", () => showTab("history"));
    let lastResultHtml = panel.innerHTML;
    function setResult(html) { lastResultHtml = html; showTab("result"); panel.innerHTML = html; }

    function renderHistory() {
      tabHist.textContent = `제출 기록 (${r.submissions.length})`;
      if (!r.submissions.length) { panel.innerHTML = `<p class="hint">아직 제출하지 않았어요.</p>`; return; }
      panel.innerHTML = `<div class="history">${r.submissions.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => `
        <div class="hist-row">
          <span class="when">${fmtDate(s.at)}</span>
          <span class="status ${s.passed === s.total ? "solved" : "tried"}">${s.passed === s.total ? "정답" : "오답"} ${s.passed}/${s.total}</span>
          <span class="when">풀이 시간 ${s.elapsed == null ? "기록 없음" : fmtClock(s.elapsed)}</span>
          <span class="grow"></span>
          <button class="btn" data-load="${i}" type="button">코드 불러오기</button>
        </div>`).join("")}</div>`;
      panel.querySelectorAll("[data-load]").forEach(b => b.addEventListener("click", () => {
        const s = r.submissions[Number(b.dataset.load)];
        cm.setValue(s.code); r.draft = s.code; save();
        b.textContent = "불러왔어요";
      }));
    }

    function caseHtml(ex, res, i) {
      const ok = res.ok;
      const inputs = p.params.map((name, k) => `${name} = ${pyRepr(ex.args[k])}`).join("\n");
      return `<div class="case ${ok ? "ok" : "bad"}">
        <div class="case-head"><span>${ok ? "✅" : "❌"} 예제 ${i + 1}</span><span class="ms">${res.ms ?? "-"}ms</span></div>
        <div class="kv">
          <span>입력</span><span class="mono">${esc(short(inputs, 300))}</span>
          <span>기대값</span><span class="mono">${esc(short(pyRepr(ex.expected)))}</span>
          ${res.error ? "" : `<span>내 결과</span><span class="mono">${esc(short(typeof res.got === "string" && res.got.startsWith("<") ? res.got : pyRepr(res.got)))}</span>`}
        </div>
        ${res.error ? `<pre class="err">${esc(res.error)}</pre>` : ""}
        ${res.stdout ? `<pre class="out">${esc(res.stdout)}</pre>` : ""}
      </div>`;
    }

    let busy = false;
    async function doRun() {
      if (busy) return; busy = true; setButtons(true);
      setResult(`<p class="hint">${workerReady ? "실행 중…" : "파이썬을 불러오는 중이에요. 처음 한 번만 몇 초 걸려요…"}</p>`);
      const out = await runPython(cm.getValue(), p.examples, RUN_TIMEOUT_MS);
      busy = false; setButtons(false);
      if (out.timeout) return setResult(`<div class="verdict bad">시간 초과</div><p>${RUN_TIMEOUT_MS / 1000}초 안에 끝나지 않았어요. 무한 루프가 없는지 확인해 보세요.</p>`);
      if (out.error) return setResult(`<div class="verdict bad">실행 에러</div><pre class="err">${esc(out.error)}</pre>${out.stdout ? `<pre class="out">${esc(out.stdout)}</pre>` : ""}`);
      const passed = out.results.filter(x => x.ok).length;
      setResult(`<div class="verdict ${passed === out.results.length ? "ok" : "bad"}">예제 ${passed} / ${out.results.length} 통과</div>` +
        out.results.map((res, i) => caseHtml(p.examples[i], res, i)).join(""));
    }

    async function doSubmit() {
      if (busy) return; busy = true; setButtons(true);
      setResult(`<p class="hint">${workerReady ? "채점 중…" : "파이썬을 불러오는 중이에요. 처음 한 번만 몇 초 걸려요…"}</p>`);
      const code = cm.getValue();
      const cases = [...p.examples, ...p.hidden];
      const out = await runPython(code, cases, SUBMIT_TIMEOUT_MS);
      busy = false; setButtons(false);
      const total = cases.length;
      let passed = 0, body = "";
      if (out.timeout) {
        body = `<div class="verdict bad">시간 초과</div><p>전체 채점이 ${SUBMIT_TIMEOUT_MS / 1000}초 안에 끝나지 않았어요. 큰 입력에서 느린 부분이 있는지 확인해 보세요.</p>`;
      } else if (out.error) {
        body = `<div class="verdict bad">실행 에러</div><pre class="err">${esc(out.error)}</pre>`;
      } else {
        passed = out.results.filter(x => x.ok).length;
        const exN = p.examples.length;
        const firstBadEx = out.results.slice(0, exN).findIndex(x => !x.ok);
        const hiddenRes = out.results.slice(exN);
        const firstHiddenErr = hiddenRes.find(x => x.error);
        body = `<div class="verdict ${passed === total ? "ok" : "bad"}">${passed === total ? "정답입니다!" : "틀렸어요"} ${passed} / ${total}</div>`;
        if (passed === total) body += `<p>풀이 시간 <b>${fmtClock(elapsed())}</b></p>`;
        if (firstBadEx >= 0) body += caseHtml(p.examples[firstBadEx], out.results[firstBadEx], firstBadEx);
        body += `<div class="hidden-grid">${hiddenRes.map((x, i) => `<span class="${x.ok ? "ok" : "bad"}">테스트 ${i + 1} 〉 ${x.ok ? "통과" : (x.error ? "에러" : "실패")} (${x.ms}ms)</span>`).join("")}</div>`;
        if (firstHiddenErr) body += `<p class="hint" style="margin-top:8px">숨은 테스트 에러 메시지</p><pre class="err">${esc(firstHiddenErr.error)}</pre>`;
      }
      if (passed === total && r.timer.running) { r.timer.elapsed = elapsed(); r.timer.running = false; }
      r.submissions.push({ at: Date.now(), code, passed, total, elapsed: Math.round(elapsed()) });
      save(); tick();
      tabHist.textContent = `제출 기록 (${r.submissions.length})`;
      setResult(body);
    }
    function setButtons(dis) { ["run", "submit"].forEach(i => document.getElementById(i).disabled = dis); }
    document.getElementById("run").addEventListener("click", doRun);
    document.getElementById("submit").addEventListener("click", doSubmit);

    cleanup = () => clearInterval(iv);
  }

  function armTwice(btn, label, confirmLabel, action) {
    let armed = false, t;
    btn.addEventListener("click", () => {
      if (!armed) { armed = true; btn.textContent = confirmLabel; t = setTimeout(() => { armed = false; btn.textContent = label; }, 2500); return; }
      clearTimeout(t); armed = false; btn.textContent = label; action();
    });
  }

  route();
})();
