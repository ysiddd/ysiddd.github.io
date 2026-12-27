// The interpreter and all learner files stay inside this browser worker.
let runtime
const directory = new URL(self.location.pathname.endsWith('/static/python-worker.js') ? 'build/python/' : './', self.location.href)
const setup = `
import ast
import base64
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile

class LimitedOutput(io.StringIO):
    def write(self, value):
        if self.tell() + len(value) > 16000:
            raise ValueError("Output limit reached. Check how much the program prints.")
        return super().write(value)

def structure(source, requested):
    tree = ast.parse(source, "main.py")
    nodes = list(ast.walk(tree))
    if requested == "LoopElse":
        return any(isinstance(n, (ast.For, ast.While)) and n.orelse for n in nodes)
    if requested == "NestedLoop":
        return any(isinstance(n, (ast.For, ast.While)) and
                   any(isinstance(child, (ast.For, ast.While)) for child in ast.walk(n) if child is not n)
                   for n in nodes)
    if requested == "Recursion":
        return any(isinstance(fn, ast.FunctionDef) and any(
            isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id == fn.name
            for call in ast.walk(fn)) for fn in nodes)
    return any(type(n).__name__ == requested for n in nodes)

MAX_ARTIFACT_BYTES = 2 * 1024 * 1024

def run_student(source, stdin_text, attachments_json, plots_enabled):
    original_stdin = sys.stdin
    original_cwd = os.getcwd()
    output = LimitedOutput()
    plots = []
    artifacts = []
    captured = set()
    with tempfile.TemporaryDirectory(prefix="devora-") as folder:
        root = Path(folder)
        seeded = {}
        try:
            os.chdir(folder)
            for item in json.loads(attachments_json):
                name = item["name"]
                if not name or Path(name).name != name or name in (".", ".."):
                    continue
                content = base64.b64decode(item["base64"])
                seeded[name] = content
                (root / name).write_bytes(content)
            if plots_enabled:
                import matplotlib
                matplotlib.use("Agg", force=True)
                import matplotlib.pyplot as plt
                plt.close("all")
                plt.rcdefaults()
                old_show = plt.show
                def capture(*args, **kwargs):
                    for number in plt.get_fignums():
                        figure = plt.figure(number)
                        if id(figure) in captured or len(plots) >= 4:
                            continue
                        buffer = io.BytesIO()
                        figure.savefig(buffer, format="png", dpi=100, bbox_inches="tight")
                        image = buffer.getvalue()
                        if len(image) <= MAX_ARTIFACT_BYTES:
                            plots.append(base64.b64encode(image).decode("ascii"))
                            captured.add(id(figure))
                plt.show = capture
            sys.stdin = io.StringIO(stdin_text)
            with contextlib.redirect_stdout(output):
                try:
                    exec(compile(source, "main.py", "exec"), {"__name__": "__main__"})
                except SystemExit as error:
                    if error.code not in (None, 0):
                        raise RuntimeError(f"Program exited with status {error.code}") from error
            if plots_enabled:
                capture()
            for path in sorted(root.rglob("*")):
                if len(artifacts) >= 6:
                    break
                if path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_ARTIFACT_BYTES:
                    continue
                relative = str(path.relative_to(root))
                content = path.read_bytes()
                if seeded.get(relative) == content:
                    continue
                artifacts.append({"name": relative, "base64": base64.b64encode(content).decode("ascii")})
        finally:
            sys.stdin = original_stdin
            os.chdir(original_cwd)
            if plots_enabled and 'old_show' in locals():
                plt.show = old_show
                plt.close("all")
    return json.dumps({"output": output.getvalue().removesuffix("\\n"), "plots": plots, "files": artifacts})
`

self.onmessage = async ({data}) => {
  try {
    if (!runtime) {
      importScripts(new URL('pyodide.js', directory).href)
      runtime = await loadPyodide({indexURL:directory.href})
      runtime.runPython(setup)
    }
    // Only the explicitly bundled scientific packages are needed by the course.
    // Loading is timed separately from learner execution.
    runtime.globals.set('source_code', data.code)
    let validSyntax = true
    try { runtime.runPython('ast.parse(source_code); None') } catch { validSyntax = false }
    if (validSyntax) await runtime.loadPackagesFromImports(data.code)
    const plotsEnabled = Object.hasOwn(runtime.loadedPackages, 'matplotlib')
    self.postMessage({state:'running'})
    runtime.globals.set('source_code', data.code)
    let missing = []
    try {
      missing = (data.requires || []).filter(rule => {
        runtime.globals.set('required_structure', rule)
        return !runtime.runPython('structure(source_code, required_structure)')
      })
    } catch {
      // A syntax error is reported by the execution below.
    }
    runtime.globals.set('attachments_json', JSON.stringify(data.files || []))
    runtime.globals.set('plots_enabled', plotsEnabled)
    const results = []
    for (const test of data.tests) {
      runtime.globals.set('sample_input', test.input || '')
      try {
        const result = JSON.parse(await runtime.runPythonAsync('run_student(source_code, sample_input, attachments_json, plots_enabled)'))
        results.push({...result, pass: test.output === undefined || result.output === test.output, output: result.output.slice(0, 3000)})
      } catch (error) {
        results.push({pass:false, output:String(error).slice(-2000)})
      }
    }
    self.postMessage({state:'done',results,missing})
  } catch (error) {
    self.postMessage({state:'error',message:String(error).slice(-1500)})
  }
}
