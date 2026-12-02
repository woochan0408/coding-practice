// 브라우저 안에서 파이썬을 실행하는 워커.
// 메인 화면이 멈추지 않도록 별도 스레드에서 돌리고, 시간 초과면 메인 쪽에서 워커를 통째로 종료한다.
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");

const HARNESS = `
import json, copy, io, sys, time, traceback

def __clean_tb(limit_lines=6):
    lines = traceback.format_exc().splitlines()
    keep = [l for l in lines if 'in __run' not in l and 'File "<exec>"' not in l and 'pyodide' not in l]
    out = []
    for l in keep:
        out.append(l.replace('File "<solution>"', '내 코드'))
    return "\\n".join(out[-limit_lines:])

def __run(code, cases_json):
    cases = json.loads(cases_json)
    ns = {"__name__": "__solution__"}
    buf = io.StringIO()
    old = sys.stdout
    sys.stdout = buf
    try:
        exec(compile(code, "<solution>", "exec"), ns)
    except BaseException:
        sys.stdout = old
        return json.dumps({"error": __clean_tb(), "stdout": buf.getvalue()[-2000:]})
    sys.stdout = old
    if "solution" not in ns:
        return json.dumps({"error": "solution 함수가 없어요. def solution(...)으로 정의해 주세요.", "stdout": ""})
    results = []
    for case in cases:
        buf = io.StringIO()
        sys.stdout = buf
        t0 = time.perf_counter()
        try:
            got = ns["solution"](*copy.deepcopy(case["args"]))
            ms = (time.perf_counter() - t0) * 1000
            sys.stdout = old
            try:
                got_json = json.loads(json.dumps(got))
            except Exception:
                got_json = repr(got)
            results.append({"ok": got_json == case["expected"], "got": got_json, "ms": round(ms, 1),
                            "stdout": buf.getvalue()[-2000:]})
        except BaseException:
            ms = (time.perf_counter() - t0) * 1000
            sys.stdout = old
            results.append({"ok": False, "error": __clean_tb(), "ms": round(ms, 1),
                            "stdout": buf.getvalue()[-2000:]})
    sys.stdout = old
    return json.dumps({"results": results})
`;

let pyodide = null;
const ready = (async () => {
  pyodide = await loadPyodide();
  pyodide.runPython(HARNESS);
  postMessage({ type: "ready" });
})();

onmessage = async (e) => {
  await ready;
  const { id, code, cases } = e.data;
  try {
    const run = pyodide.globals.get("__run");
    const out = run(code, JSON.stringify(cases));
    run.destroy();
    postMessage({ type: "result", id, data: JSON.parse(out) });
  } catch (err) {
    postMessage({ type: "result", id, data: { error: String(err) } });
  }
};
