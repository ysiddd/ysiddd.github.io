// One isolated interpreter per open workbench. All files and code stay in the browser.
let runtime
let pendingInput
const directory = new URL(self.location.pathname.endsWith('/static/python-worker.js') ? 'build/python/' : './', self.location.href)

function readLine(transcript) {
  return new Promise(resolve => {
    pendingInput = resolve
    self.postMessage({state:'input', transcript})
  })
}

const setup = String.raw`
import ast
import base64
import contextlib
import io
import json
import os
from pathlib import Path
from pyodide.ffi import can_run_sync, run_sync
import sys
import tempfile
import time
import traceback

MAX_ARTIFACT_BYTES = 2 * 1024 * 1024
MAX_OUTPUT = 16000

class Terminal(io.StringIO):
    def __init__(self, interactive):
        super().__init__()
        self.interactive = interactive
        self.last_update = 0

    def write(self, value):
        room = MAX_OUTPUT - self.tell()
        count = super().write(value[:room])
        if count < len(value):
            raise ValueError("Output limit reached (16,000 characters). Check your loop or print less.")
        if self.interactive and time.monotonic() - self.last_update > 0.1:
            self.last_update = time.monotonic()
            send_output(self.getvalue())
        return count

    def input(self, prompt=""):
        self.write(str(prompt))
        line = sys.stdin.readline()
        if line:
            value = line.removesuffix("\n")
        elif self.interactive and can_run_sync():
            value = run_sync(read_line(self.getvalue()))
            if value is None:
                raise EOFError("End of input")
        else:
            raise EOFError("No more input. Supply one line for each input() call.")
        if self.interactive and (prompt or not line):
            self.write(value + "\n")
        return value

def diagnostic(error, source):
    frames = [f for f in traceback.extract_tb(error.__traceback__) if f.filename == "main.py"]
    line = frames[-1].lineno if frames else None
    message = str(error)
    if isinstance(error, SyntaxError):
        line, message = error.lineno, error.msg
    if isinstance(error, ModuleNotFoundError):
        message = f"{error.name} is unavailable here. Use the Python standard library, NumPy or Matplotlib."
    lines = source.splitlines()
    return {
        "line": line,
        "source": lines[line - 1] if line and 0 < line <= len(lines) else "",
        "message": f"{type(error).__name__}: {message[:1000]}",
    }

def structure(nodes, requested):
    loops = (ast.For, ast.While)
    if requested == "Loop":
        return any(isinstance(n, loops) for n in nodes)
    if requested == "Assign":
        return any(isinstance(n, (ast.Assign, ast.AnnAssign, ast.AugAssign)) for n in nodes)
    if requested == "TwoFactors":
        return any(isinstance(n, (ast.BinOp, ast.AugAssign)) and isinstance(n.op, ast.Mult) and
                   len({item.id for item in ast.walk(n) if isinstance(item, ast.Name)}) >= 2 for n in nodes)
    if requested in ("NumPy", "Regex"):
        module = "numpy" if requested == "NumPy" else "re"
        return any((isinstance(n, ast.ImportFrom) and n.module == module)
                   or (isinstance(n, ast.Import) and any(a.name == module for a in n.names))
                   for n in nodes)
    if requested == "AppendMode":
        for call in (node for node in nodes if isinstance(node, ast.Call)):
            if (getattr(call.func, "id", None) or getattr(call.func, "attr", None)) != "open":
                continue
            modes = [kw.value for kw in call.keywords if kw.arg == "mode"] + call.args[1:2]
            named_modes = {node.targets[0].id: node.value for node in nodes if isinstance(node, ast.Assign)
                           and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name)}
            values = [named_modes.get(mode.id) if isinstance(mode, ast.Name) else mode for mode in modes]
            if any(isinstance(mode, ast.Constant) and isinstance(mode.value, str)
                   and "a" in mode.value and set(mode.value) <= set("at+b") for mode in values):
                return True
        return False
    if requested == "LoopElse":
        return any(isinstance(n, loops) and n.orelse for n in nodes)
    if requested == "NestedLoop":
        return any(isinstance(n, loops) and any(isinstance(child, loops) and child is not n
                   for child in ast.walk(n)) for n in nodes)
    if requested == "NestedIf":
        return any(isinstance(n, ast.If) and any(isinstance(s, ast.If) and s.col_offset > n.col_offset
                   for s in n.body + n.orelse) for n in nodes)
    if requested == "IfChain":
        return any(isinstance(n, ast.If) and n.orelse and isinstance(n.orelse[0], ast.If)
                   and n.orelse[0].orelse for n in nodes)
    if requested == "Recursion":
        return any(isinstance(fn, ast.FunctionDef) and any(
            isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id == fn.name
            for call in ast.walk(fn)) for fn in nodes)
    if requested == "VarArgs":
        return any(isinstance(n, ast.arguments) and n.vararg for n in nodes)
    if requested == "KeywordArgs":
        return any(isinstance(n, ast.arguments) and n.kwarg for n in nodes)
    if requested.startswith("Call:"):
        name = requested.split(":", 1)[1]
        return any(isinstance(n, ast.Call) and (getattr(n.func, "id", "") == name
                   or getattr(n.func, "attr", "") == name) for n in nodes)
    return any(type(n).__name__ == requested for n in nodes)

def inspect_program(source, rules):
    try:
        nodes = list(ast.walk(ast.parse(source, "main.py")))
    except SyntaxError:
        return json.dumps({"packages": [], "missing": []})
    imports = {alias.name.split(".")[0] for n in nodes if isinstance(n, ast.Import) for alias in n.names}
    imports.update(n.module.split(".")[0] for n in nodes if isinstance(n, ast.ImportFrom) and n.module)
    packages = sorted(imports.intersection({"numpy", "matplotlib"}))
    if "PIL" in imports:
        packages.append("pillow")
    return json.dumps({
        "packages": packages,
        "missing": [rule for rule in json.loads(rules) if not structure(nodes, rule)],
    })

def collect_files(root, seeded, notices):
    artifacts = []
    for path in sorted(root.rglob("*")):
        if path.is_symlink() or not path.is_file():
            continue
        relative = str(path.relative_to(root))
        if path.stat().st_size > MAX_ARTIFACT_BYTES:
            notices.append(f"{relative} exceeds the 2 MB download limit.")
            continue
        content = path.read_bytes()
        if seeded.get(relative) == content:
            continue
        if len(artifacts) >= 6:
            notices.append("Only the first six generated files are available to download.")
            break
        artifacts.append({"name": relative, "base64": base64.b64encode(content).decode("ascii")})
    return artifacts

def check_figure(spec, figures, root):
    if not figures:
        return ["Create a Matplotlib figure and call plt.show() before closing it."]
    if len(figures) != 1:
        return ["Keep all the requested panels in one figure."]
    figure = next(iter(figures))
    axes = [ax for ax in figure.axes if ax.get_label() != "<colorbar>"]
    if len(axes) != len(spec["panels"]):
        return [f'Use {len(spec["panels"])} plotting area(s) in one figure.']
    if spec.get("horizontal"):
        axes.sort(key=lambda ax: ax.get_position().x0)
        if axes[0].get_position().x1 > axes[1].get_position().x0:
            return ["Place the two panels side by side, with the line on the left."]
    feedback = []
    for index, (axis, panel) in enumerate(zip(axes, spec["panels"]), 1):
        prefix = f"Panel {index}. " if len(axes) > 1 else ""
        if not any(axis.get_title(loc=loc).strip() for loc in ("center", "left", "right")):
            feedback.append(prefix + "Give the plot a title.")
        if panel.get("labels") and not (axis.get_xlabel().strip() and axis.get_ylabel().strip()):
            feedback.append(prefix + "Label both axes.")
        if "lines" in panel:
            data = [(list(line.get_xdata()), list(line.get_ydata())) for line in axis.lines]
            if len(data) != len(panel["lines"]) or any(
                (panel["x"], y) not in data for y in panel["lines"]
            ):
                feedback.append(prefix + "Check the x coordinates and the values of each line.")
        if panel.get("legend"):
            legends = [legend for legend in [axis.get_legend(), *figure.legends] if legend is not None]
            labels = [label.get_text().strip() for legend in legends for label in legend.get_texts()]
            if len(set(filter(bool, labels))) < len(panel["lines"]):
                feedback.append(prefix + "Add a legend with a distinct label for each series.")
        if "bars" in panel:
            heights = [p.get_height() for p in axis.patches if hasattr(p, "get_height")]
            if heights != panel["bars"]:
                feedback.append(prefix + "Check the bar heights and their order.")
            if "categories" in panel and [t.get_text() for t in axis.get_xticklabels()] != panel["categories"]:
                feedback.append(prefix + "Label each bar with the requested category.")
        if "image" in panel:
            if not any(im.get_array().tolist() == panel["image"] for im in axis.images):
                feedback.append(prefix + "Check the heatmap values row by row.")
            if not any(im.colorbar is not None for im in axis.images):
                feedback.append(prefix + "Give the colours a numeric scale with a colorbar.")
    for kind, signature in [("png", b"\x89PNG\r\n\x1a\n"), ("pdf", b"%PDF-")]:
        if kind not in spec:
            continue
        path = root / spec[kind]
        if not path.is_file() or not 100 < path.stat().st_size <= MAX_ARTIFACT_BYTES or not path.read_bytes().startswith(signature):
            feedback.append(f'Save the figure as {path.name} in the current folder (up to 2 MB).')
    return feedback

def check_result(test, namespace, figures, root):
    feedback = []
    for name, expected in test.get("variables", {}).items():
        if namespace.get(name) != expected:
            feedback.append(f"Check the final value stored in {name}.")
    if "plot" in test:
        feedback.extend(check_figure(test["plot"], figures, root))
    if "file" in test:
        file = test["file"]
        path = root / file["name"]
        if not path.is_file() or path.stat().st_size > MAX_ARTIFACT_BYTES:
            feedback.append(f'Create {path.name} in the current folder.')
        elif path.read_text(encoding="utf-8") not in (file["text"], file["text"] + "\n"):
            feedback.append(f'Check the saved lines in {path.name} as well as the printed result.')
    if "call" in test:
        call = test["call"]
        name = call["name"]
        fn = namespace.get(name)
        if not callable(fn):
            feedback.append(f"Define a function named {name}.")
        else:
            # Check a second call independently of any text printed by the script.
            try:
                with contextlib.redirect_stdout(Terminal(False)) as printed:
                    actual = fn(*call["args"], **call.get("kwargs", {}))
                if "prints" in call and printed.getvalue().removesuffix("\n") != call["prints"]:
                    feedback.append(f"Check what {name} prints when called with a different input.")
                expected = tuple(call["expected"]) if call.get("tuple") else call.get("expected")
                if "expected" in call and actual != expected:
                    feedback.append(f"Check what {name} returns when called with new arguments.")
            except Exception as error:
                feedback.append(f"A fresh call to {name} raised {type(error).__name__}. Check its parameters.")
    return feedback

def run_student(source, stdin_text, attachments_json, plots_enabled, interactive, test_json):
    original_stdin = sys.stdin
    original_cwd = os.getcwd()
    output = Terminal(interactive)
    errors = Terminal(False)
    plots = []
    notices = []
    artifacts = []
    captured = set()
    problem = None
    test = json.loads(test_json)
    feedback = []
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
                        if figure in captured:
                            continue
                        if len(plots) >= 4:
                            notices.append("Only the first four plots are shown.")
                            break
                        buffer = io.BytesIO()
                        figure.savefig(buffer, format="png", dpi=100, bbox_inches="tight")
                        image = buffer.getvalue()
                        if len(image) <= MAX_ARTIFACT_BYTES:
                            plots.append(base64.b64encode(image).decode("ascii"))
                        else:
                            notices.append("A plot exceeds 2 MB. Try a smaller figure.")
                        captured.add(figure)
                plt.show = capture
            sys.stdin = io.StringIO(stdin_text, newline=None)
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
                try:
                    namespace = {"__name__": "__main__", "input": output.input}
                    exec(compile(source, "main.py", "exec"), namespace)
                except SystemExit as error:
                    if error.code not in (None, 0):
                        raise RuntimeError(f"Program exited with status {error.code}") from error
                if plots_enabled:
                    capture()
                artifacts = collect_files(root, seeded, notices)
                feedback = check_result(test, namespace, captured, root)
        except BaseException as error:
            problem = diagnostic(error, source)
        finally:
            sys.stdin = original_stdin
            os.chdir(original_cwd)
            if plots_enabled and "old_show" in locals():
                plt.show = old_show
                plt.close("all")
    if errors.getvalue():
        notices.append(errors.getvalue())
    text = output.getvalue()
    return json.dumps({"output": text.removesuffix("\n"), "plots": plots, "files": artifacts,
                       "problem": problem, "notices": notices, "feedback": feedback})
`

async function execute(data) {
  if (!runtime) {
    importScripts(new URL('pyodide.js', directory).href)
    runtime = await loadPyodide({indexURL:directory.href})
    runtime.globals.set('read_line', readLine)
    runtime.globals.set('send_output', transcript => self.postMessage({state:'output', transcript}))
    runtime.runPython(setup)
  }
  const globals = runtime.globals
  globals.set('source_code', data.code)
  globals.set('required_structures', JSON.stringify(data.requires || []))
  const {packages, missing} = JSON.parse(runtime.runPython('inspect_program(source_code, required_structures)'))
  if (packages.length) await runtime.loadPackage(packages)
  globals.set('plots_enabled', packages.includes('matplotlib'))
  globals.set('attachments_json', JSON.stringify(data.files || []))
  globals.set('interactive', Boolean(data.interactive))
  const results = []
  for (const test of data.tests) {
    self.postMessage({state:'running'})
    globals.set('sample_input', test.input || '')
    globals.set('test_json', JSON.stringify(test))
    const result = JSON.parse(await runtime.runPythonAsync(
      'run_student(source_code, sample_input, attachments_json, plots_enabled, interactive, test_json)'
    ))
    result.pass = !result.problem && !result.feedback.length &&
      (test.output === undefined || result.output === test.output)
    results.push(result)
  }
  self.postMessage({state:'done', results, missing})
}

self.onmessage = async ({data}) => {
  if (data.state === 'reply') {
    const resolve = pendingInput
    pendingInput = null
    resolve?.(data.value)
    return
  }
  try {
    await execute(data)
  } catch (error) {
    self.postMessage({state:'error', message:'Python could not run this program. ' + String(error).slice(-450)})
  }
}
