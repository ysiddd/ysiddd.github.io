// One isolated interpreter per open workbench. All files and code stay in the browser.
let runtime
let pendingInput
let active = false
let destination = self
let memory
const MiB = 1024 * 1024
const send = message => destination.postMessage(message)
const blocked = message => send({state: 'error', message})

function attachmentBytes({base64}) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor(base64.length * 3 / 4) - padding
}

function checkRequest({code, tests, files = [], requires = []}) {
  if (typeof code !== 'string' || !code.trim()) return 'Write a program before running it.'
  const lines = code.length <= 32000 && code.split(/\r\n?|\n/)
  if (!lines || lines.length > 1000 || lines.some(line => line.length > 2000)) {
    return 'Use at most 32,000 characters, 1,000 lines and 2,000 characters per line.'
  }
  if (!Array.isArray(tests) || !tests.length || tests.length > 20 ||
      tests.some(test => !test || typeof (test.input ?? '') !== 'string' || test.input?.length > 16000) ||
      !Array.isArray(requires) || requires.length > 30) {
    return 'Check the input. Use up to 16,000 characters per test.'
  }
  if (!Array.isArray(files) || files.length > 4 || files.some(file =>
    !file || typeof file.name !== 'string' || !file.name || file.name.length > 255 ||
    /[\\/\x00-\x1f]/.test(file.name) || ['.', '..'].includes(file.name) ||
    typeof file.base64 !== 'string' || file.base64.length % 4 || attachmentBytes(file) > 2 * MiB) ||
    files.reduce((bytes, file) => bytes + attachmentBytes(file), 0) > 4 * MiB ||
    new Set(files.map(file => file.name)).size !== files.length) {
    return 'Use up to four files with different names, 2 MB each and 4 MB total.'
  }
}

// The pinned Pyodide 0.27.7 loader passes a module configuration to Emscripten.
// Supply a bounded memory before instantiation, and fail closed if that hook changes.
async function startPython() {
  importScripts(new URL('pyodide.js', directory).href, new URL('pyodide.asm.js', directory).href)
  const create = self._createPyodideModule
  memory = new WebAssembly.Memory({initial: 320, maximum: 3072}) // 20 to 192 MiB
  self._createPyodideModule = options => create({...options, wasmMemory: memory})
  try {
    const py = await loadPyodide({indexURL: directory.href, jsglobals: Object.create(null)})
    if (py._module.HEAPU8.buffer !== memory.buffer) throw Error('Python memory limit unavailable.')
    return py
  } finally {
    self._createPyodideModule = create
  }
}

// MEMFS stores file data in JS outside the WebAssembly heap. Limit both sparse
// writes (including seek followed by write) and explicit file resizing.
function boundFiles(fs) {
  let allocated = 0
  let creations = 0
  const saved = {write: fs.write, truncate: fs.truncate, mknod: fs.mknod}
  const quota = (node, size) => {
    if (!node || !fs.isFile(node.mode)) return
    const growth = Math.max(0, size - (node.usedBytes || 0))
    if (!Number.isSafeInteger(size) || size > 4 * MiB || allocated + growth > 12 * MiB) {
      throw new fs.ErrnoError(51) // ENOSPC in WASI
    }
    allocated += growth
  }
  fs.write = function(stream, buffer, offset, length, position, ...rest) {
    quota(stream.node, (position ?? stream.position) + length)
    return saved.write.call(fs, stream, buffer, offset, length, position, ...rest)
  }
  fs.truncate = function(path, size) {
    quota(typeof path === 'string' ? fs.lookupPath(path, {follow:true}).node : path, size)
    return saved.truncate.call(fs, path, size)
  }
  fs.mknod = function(...args) {
    if (++creations > 64) throw new fs.ErrnoError(51)
    return saved.mknod.apply(fs, args)
  }
  return () => Object.assign(fs, saved)
}
const directory = new URL(self.location.pathname.endsWith('/static/python-worker.js') ? 'build/python/' : './', self.location.href)

function readLine(transcript) {
  return new Promise(resolve => {
    pendingInput = resolve
    send({state:'input', transcript})
  })
}

const setup = String.raw`
import ast
import base64
import builtins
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
from types import SimpleNamespace

MAX_ARTIFACT_BYTES = 2 * 1024 * 1024
MAX_OUTPUT = 16000
sys.dont_write_bytecode = True

# These are teaching guardrails inside a disposable interpreter. The worker,
# its bounded heap and termination from the main thread provide isolation
# and recovery even if a Python program ignores an exception.
STUDY_MODULES = frozenset("""
    math cmath decimal fractions statistics random numbers operator functools
    itertools collections string re array copy csv json datetime calendar time
    pathlib os sys io typing enum dataclasses pprint textwrap bisect heapq
    unicodedata codecs struct colorsys numpy matplotlib PIL
""".split())
DISABLED = frozenset("eval exec compile __import__ globals locals vars breakpoint help".split())

def study_import(name, globals=None, locals=None, fromlist=(), level=0):
    module = name.split(".")[0]
    if level or module not in STUDY_MODULES:
        raise ImportError(f"{name} is not available in this browser lab. Try a course module such as math, csv or numpy.")
    if module == "sys":
        return SimpleNamespace(stdin=sys.stdin, stdout=sys.stdout, stderr=sys.stderr,
                               exit=sys.exit, version=sys.version, getrecursionlimit=sys.getrecursionlimit)
    if module == "os":
        path = SimpleNamespace(**{key: getattr(os.path, key) for key in
                               ("exists", "isfile", "isdir", "getsize", "join", "basename", "splitext")})
        if name == "os.path" and fromlist:
            return path
        return SimpleNamespace(path=path, remove=os.remove, rename=os.rename, listdir=os.listdir,
                               mkdir=os.mkdir, getcwd=os.getcwd, replace=os.replace)
    return builtins.__import__(name, globals, locals, fromlist, level)

def study_builtins():
    allowed = {k: v for k, v in vars(builtins).items() if k not in DISABLED}
    allowed["__import__"] = study_import
    return allowed

workspace = None
tracked_file = None

def check_file(path, write=False):
    if not isinstance(path, (bytes, str)):
        return
    full = os.path.abspath(os.fsdecode(path))
    if full == workspace or full.startswith(workspace + "/"):
        return
    # Libraries can lazily load their own modules, fonts and data files.
    if not write and full.startswith(("/lib/", "/usr/", "/home/pyodide/.cache/matplotlib/")):
        return
    raise PermissionError("Use a filename inside this run’s folder, such as readings.txt.")

def file_policy(event, args):
    if workspace is None:
        return
    if event == "open":
        path, _, flags = args
        check_file(path, flags & (os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC | os.O_APPEND))
        # Only watch the learner's required file during exec. Preview and grading
        # also open that path, and must never count towards the exercise.
        if tracked_file and isinstance(path, (str, bytes)) and os.path.abspath(os.fsdecode(path)) == tracked_file["path"]:
            if flags & os.O_APPEND:
                tracked_file["append"] = True
            if not flags & os.O_WRONLY and (flags & os.O_RDWR or os.path.isfile(path)):
                tracked_file["readBack"] = True
    elif event in ("os.remove", "os.rmdir", "os.mkdir", "os.truncate", "os.chmod", "os.utime"):
        check_file(args[0], True)
    elif event in ("os.rename", "os.replace"):
        for path in args[:2]:
            check_file(path, True)
    elif event in ("os.symlink", "os.link", "os.chdir", "os.system", "subprocess.Popen", "socket.connect"):
        raise PermissionError("This action is unavailable in the browser lab.")

sys.addaudithook(file_policy)

def prepare(source):
    tree = ast.parse(source, "main.py")
    for count, node in enumerate(ast.walk(tree), 1):
        reason = ""
        if count > 8000:
            reason = "Too many operations in one script. Split the program into smaller parts."
        elif isinstance(node, ast.Name) and node.id in DISABLED:
            reason = f"{node.id} is unavailable here. Write the Python instructions directly."
        elif isinstance(node, ast.Attribute) and node.attr.startswith("__") and node.attr != "__name__":
            reason = "Use public attributes in the browser lab."
        elif isinstance(node, (ast.ImportFrom, ast.Import)) and (
            any(part.startswith("_") for n in node.names for part in n.name.split("."))
            or any(part.startswith("_") for part in (getattr(node, "module", "") or "").split("."))
        ):
            reason = "Use public names from a course module."
        if reason:
            line = getattr(node, "lineno", 1)
            raise SyntaxError(reason, ("main.py", line, 1, source.splitlines()[line - 1]))
    return compile(tree, "main.py", "exec")

class Terminal(io.StringIO):
    def __init__(self, interactive):
        super().__init__()
        self.interactive = interactive
        self.last_update = 0

    def seek(self, offset, whence=0):
        if offset > MAX_OUTPUT:
            raise ValueError("Output limit reached (16,000 characters).")
        return super().seek(offset, whence)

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
    if isinstance(error, MemoryError):
        message = "Python reached its memory limit. Try fewer items, smaller arrays or a smaller image."
    elif isinstance(error, RecursionError):
        message = "Too many unfinished calls. Check the base case and use a smaller input."
    elif isinstance(error, ZeroDivisionError):
        message = "You tried to divide by zero. Check the second number before using /, // or %."
    elif isinstance(error, IndexError):
        message = "That position is out of range. Count from 0 and check whether the list or text is empty."
    elif isinstance(error, KeyError):
        message = f"No value for {message[:100]}. Check the key or use get() to handle a missing key."
    elif isinstance(error, NameError) and error.name:
        message = f"Python doesn't know {error.name} here. Check its spelling, capital letters and where you gave it a value."
    elif isinstance(error, ValueError) and message.startswith("invalid literal for int()"):
        message = "int() needs a whole number. For a value like 3.5, use float(). Check the input line too."
    elif isinstance(error, ValueError) and message.startswith("could not convert string to float"):
        message = "float() needs a number. Check for a blank line, a unit like kg or a comma instead of a decimal point."
    elif isinstance(error, OSError) and error.errno == 51:
        message = "File limit reached. Use fewer files and keep writes small. Each file can hold up to 4 MB."
    elif isinstance(error, ModuleNotFoundError):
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
    if requested in ("MakeSet", "MakeList", "MakeTuple"):
        # Accept literals, comprehensions and unpacking expressions too. A
        # tuple/list on the left of an assignment only unpacks the input.
        displays = {"MakeSet": (ast.Set, ast.SetComp), "MakeList": (ast.List, ast.ListComp),
                    "MakeTuple": (ast.Tuple,)}
        if any(isinstance(n, displays[requested]) and (not hasattr(n, "ctx") or isinstance(n.ctx, ast.Load))
               for n in nodes):
            return True
        return structure(nodes, "Call:" + requested[4:].lower())
    if requested in ("NumPy", "Regex"):
        module = "numpy" if requested == "NumPy" else "re"
        names = {a.asname or module for n in nodes if isinstance(n, ast.Import)
                 for a in n.names if a.name.split(".")[0] == module}
        names.update(a.asname or a.name for n in nodes if isinstance(n, ast.ImportFrom)
                     and (n.module or "").split(".")[0] == module for a in n.names)
        return "*" in names or any(isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load)
                                   and n.id in names for n in nodes)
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
                   and n.orelse[0].col_offset == n.col_offset and n.orelse[0].orelse for n in nodes)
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
        aliases = {a.asname for n in nodes if isinstance(n, ast.ImportFrom)
                   for a in n.names if a.name == name and a.asname}
        return any(isinstance(n, ast.Call) and (getattr(n.func, "id", "") in aliases | {name}
                   or getattr(n.func, "attr", "") == name) for n in nodes)
    return any(type(n).__name__ == requested for n in nodes)

def inspect_program(source, rules):
    try:
        nodes = list(ast.walk(ast.parse(source, "main.py")))
    except (SyntaxError, ValueError, RecursionError):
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

def check_panels(spec, figure):
    axes = [ax for ax in figure.axes if ax.get_label() != "<colorbar>"]
    if len(axes) != len(spec["panels"]):
        return ["Use one plot in the figure." if len(spec["panels"]) == 1 else
                f'Put all {len(spec["panels"])} panels in the same figure.']
    if spec.get("horizontal"):
        axes.sort(key=lambda ax: ax.get_position().x0)
        if axes[0].get_position().x1 > axes[1].get_position().x0:
            return ["Place the two panels side by side, with the line on the left."]
    feedback = []
    for index, (axis, panel) in enumerate(zip(axes, spec["panels"]), 1):
        prefix = f"Panel {index}. " if len(axes) > 1 else ""
        # A figure-level caption labels the sole panel just as clearly. When
        # comparing two panels the exercise asks for an individual title on each.
        single = len(axes) == 1
        if not (single and figure.get_suptitle().strip()) and not any(
                axis.get_title(loc=loc).strip() for loc in ("center", "left", "right")):
            feedback.append(prefix + "Give the plot a title.")
        x_label = axis.get_xlabel().strip() or (single and figure.get_supxlabel().strip())
        y_label = axis.get_ylabel().strip() or (single and figure.get_supylabel().strip())
        if panel.get("labels") and not (x_label and y_label):
            feedback.append(prefix + "Label both axes.")
        if "lines" in panel:
            data = [(list(line.get_xdata()), list(line.get_ydata())) for line in axis.lines]
            if sorted(data) != sorted((panel["x"], y) for y in panel["lines"]):
                feedback.append(prefix + "Check the x coordinates and the values of each line.")
        if panel.get("legend"):
            legends = [legend for legend in [axis.get_legend(), *figure.legends] if legend is not None]
            labels = [label.get_text().strip() for legend in legends for label in legend.get_texts()]
            if len(set(filter(bool, labels))) < len(panel["lines"]):
                feedback.append(prefix + "Give each line a different name and show both names in the legend.")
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
    return feedback

def check_figure(spec, shown, saved, root):
    if not shown:
        return ["Create a Matplotlib figure and call plt.show() before closing it."]
    if len(shown) != 1:
        return ["Keep all the requested panels in one figure."]
    feedback = list(next(iter(shown.values())))
    for kind, signature in [("png", b"\x89PNG\r\n\x1a\n"), ("pdf", b"%PDF-")]:
        if kind not in spec:
            continue
        path = root / spec[kind]
        if not path.is_file() or not 100 < path.stat().st_size <= MAX_ARTIFACT_BYTES or not path.read_bytes().startswith(signature):
            feedback.append(f'Save the figure as {path.name} in the current folder (up to 2 MB).')
        elif saved.get(path.name):
            feedback.append(f"Check {path.name} at the point you save it. " + saved[path.name][0])
    return feedback

def check_result(test, namespace, shown, saved, file_activity, root):
    feedback = []
    for name, expected in test.get("variables", {}).items():
        if namespace.get(name) != expected:
            feedback.append(f"Check the final value stored in {name}.")
    if "plot" in test:
        feedback.extend(check_figure(test["plot"], shown, saved, root))
    if "file" in test:
        file = test["file"]
        path = root / file["name"]
        if not path.is_file() or path.stat().st_size > MAX_ARTIFACT_BYTES:
            feedback.append(f'Create {path.name} in the current folder.')
        elif path.read_text(encoding="utf-8") not in (file["text"], file["text"] + "\n"):
            feedback.append(f'Check the saved lines in {path.name} as well as the printed result.')
        elif file.get("append") and not file_activity.get("append"):
            feedback.append(f'Open {path.name} in append mode ("a") to add the second line.')
        elif file.get("readBack") and not file_activity.get("readBack"):
            feedback.append(f'Open {path.name} for reading and use the text you saved.')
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
    global workspace, tracked_file
    original_stdin = sys.stdin
    original_cwd = os.getcwd()
    output = Terminal(interactive)
    errors = Terminal(False)
    plots = []
    notices = []
    artifacts = []
    captured = {}
    saved = {}
    problem = None
    test = json.loads(test_json)
    chart = test.get("plot")
    feedback = []
    original_depth = sys.getrecursionlimit()
    with tempfile.TemporaryDirectory(prefix="devora-") as folder:
        root = Path(folder)
        file_activity = {"path": str(root / test["file"]["name"])} if "file" in test else None
        seeded = {}
        try:
            os.chdir(folder)
            program = prepare(source)
            for item in json.loads(attachments_json):
                name = item["name"]
                if not name or Path(name).name != name or name in (".", ".."):
                    continue
                content = base64.b64decode(item["base64"])
                if len(content) > MAX_ARTIFACT_BYTES:
                    raise ValueError("Choose an input file of 2 MB or less.")
                seeded[name] = content
                (root / name).write_bytes(content)
            if plots_enabled:
                import matplotlib
                matplotlib.use("Agg", force=True)
                import matplotlib.pyplot as plt
                from matplotlib.figure import Figure
                plt.close("all")
                plt.rcdefaults()
                old_show, old_figure_show, old_save = plt.show, Figure.show, Figure.savefig
                # Grade what was actually displayed and saved. Labelling an
                # already exported figure shouldn't fix the earlier download.
                def observe_save(figure, fname, *args, **kwargs):
                    result = old_save(figure, fname, *args, **kwargs)
                    name = getattr(fname, "name", fname)
                    if isinstance(name, (str, os.PathLike)):
                        filename = Path(name).name
                        if not Path(name).suffix and not kwargs.get("format"):
                            filename += "." + matplotlib.rcParams["savefig.format"]
                        if filename in (chart.get("png"), chart.get("pdf")):
                            saved[filename] = check_panels(chart, figure)
                    return result
                if chart and ("png" in chart or "pdf" in chart):
                    Figure.savefig = observe_save
                def capture(*args, **kwargs):
                    for number in plt.get_fignums():
                        figure = plt.figure(number)
                        if figure in captured:
                            continue
                        if len(plots) >= 4:
                            if "Only the first four plots are shown." not in notices:
                                notices.append("Only the first four plots are shown.")
                            break
                        if max(figure.get_size_inches()) > 30:
                            raise ValueError("Use a figure no larger than 30 inches on each side.")
                        buffer = io.BytesIO()
                        figure.savefig(buffer, format="png", dpi=100, bbox_inches="tight")
                        image = buffer.getvalue()
                        if len(image) <= MAX_ARTIFACT_BYTES:
                            plots.append(base64.b64encode(image).decode("ascii"))
                        else:
                            notices.append("A plot exceeds 2 MB. Try a smaller figure.")
                        captured[figure] = check_panels(chart, figure) if chart else []
                plt.show = capture
                Figure.show = capture
            sys.stdin = io.StringIO(stdin_text, newline=None)
            sys.setrecursionlimit(min(original_depth, 450))
            workspace = str(root)
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
                try:
                    namespace = {"__name__": "__main__", "__builtins__": study_builtins(), "input": output.input}
                    tracked_file = file_activity
                    exec(program, namespace)
                except SystemExit as error:
                    if error.code not in (None, 0):
                        raise RuntimeError(f"Program exited with status {error.code}") from error
                finally:
                    tracked_file = None
                if plots_enabled and not chart:
                    capture()
                artifacts = collect_files(root, seeded, notices)
                feedback = check_result(test, namespace, captured, saved, file_activity, root)
        except BaseException as error:
            problem = diagnostic(error, source)
        finally:
            workspace = None
            sys.setrecursionlimit(original_depth)
            sys.stdin = original_stdin
            os.chdir(original_cwd)
            if plots_enabled and "old_show" in locals():
                plt.show, Figure.show, Figure.savefig = old_show, old_figure_show, old_save
                plt.close("all")
    if errors.getvalue():
        notices.append(errors.getvalue())
    text = output.getvalue()
    if text == "\n" and test.get("output") == "":
        feedback.append("Your program printed a blank line. This case expects no text at all, so skip print() here.")
    return json.dumps({"output": text.removesuffix("\n"), "blankLine": text == "\n", "plots": plots, "files": artifacts,
                       "problem": problem, "notices": notices, "feedback": feedback})
`

async function execute(data) {
  if (!runtime) {
    runtime = await startPython()
    runtime.globals.set('read_line', readLine)
    runtime.globals.set('send_output', transcript => send({state:'output', transcript}))
    runtime.runPython(setup)
  }
  const globals = runtime.globals
  globals.set('source_code', data.code)
  // A tab opened before this release can start a fresh worker on its next
  // lesson. Translate its old file method rules into the same runtime checks.
  let rules = data.requires || []
  if (rules.includes('Call:write') && data.tests.every(test => test.file)) {
    for (const test of data.tests) {
      test.file.readBack = true
      if (rules.includes('AppendMode')) test.file.append = true
    }
    rules = rules.filter(rule => !['AppendMode', 'Call:write', 'Call:read'].includes(rule))
  }
  globals.set('required_structures', JSON.stringify(rules))
  const {packages, missing} = JSON.parse(runtime.runPython('inspect_program(source_code, required_structures)'))
  if (packages.length) await runtime.loadPackage(packages)
  globals.set('plots_enabled', packages.includes('matplotlib'))
  globals.set('attachments_json', JSON.stringify(data.files || []))
  globals.set('interactive', Boolean(data.interactive))
  const results = []
  let encodedBytes = 0
  for (const test of data.tests) {
    send({state:'running'})
    globals.set('sample_input', test.input || '')
    globals.set('test_json', JSON.stringify(test))
    const restore = boundFiles(runtime.FS)
    let result
    try {
      result = JSON.parse(await runtime.runPythonAsync(
        'run_student(source_code, sample_input, attachments_json, plots_enabled, interactive, test_json)'
      ))
    } finally {
      restore()
    }
    result.pass = !result.problem && !result.feedback.length &&
      (test.output === undefined || result.output === test.output)
    // Do not retain a full batch of plots and downloads for every test case.
    // Grading has already inspected the originals in the temporary folder.
    const keep = base64 => {
      if (encodedBytes + base64.length > 28 * MiB) return false
      encodedBytes += base64.length
      return true
    }
    const total = result.plots.length + result.files.length
    result.plots = result.plots.filter(keep)
    result.files = result.files.filter(file => keep(file.base64))
    if (total > result.plots.length + result.files.length) {
      result.notices.push('Some previews were skipped. Run a single example to see its files and plots.')
    }
    results.push(result)
  }
  send({state:'done', results, missing,
    recycle: memory.buffer.byteLength > 128 * MiB || results.some(r => r.problem)})
}

function acceptReply(data) {
  if (!pendingInput || data?.state !== 'reply') return
  const resolve = pendingInput
  pendingInput = null
  const value = data.value
  resolve(typeof value === 'string' && value.length <= 2000 ? value : null)
}

self.onmessage = async ({data, ports}) => {
  if (active) {
    if (destination === self) acceptReply(data)
    return
  }
  active = true
  destination = ports[0] || self
  if (destination !== self) destination.onmessage = event => acceptReply(event.data)
  try {
    const issue = checkRequest(data || {})
    if (issue) return blocked(issue)
    await execute(data)
  } catch {
    blocked('Python stopped before it could finish. Try a smaller program or run again to restart Python.')
  } finally {
    if (destination !== self) destination.close()
    pendingInput = null
    destination = self
    active = false
  }
}
