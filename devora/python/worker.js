// Run Python off the UI thread so students can stop a long-running program.
let runtime
const directory = new URL(self.location.pathname.endsWith('/static/python-worker.js') ? 'build/python/' : './', self.location.href)
const setup = `
import ast
import contextlib
import io
import sys

class LimitedOutput(io.StringIO):
    def write(self, value):
        if self.tell() + len(value) > 16000:
            raise ValueError("Output limit reached. Check how much the program prints.")
        return super().write(value)

def structure(source, requested):
    tree = ast.parse(source, "main.py")
    nodes = list(ast.walk(tree))
    # These checks identify syntax practice; the output cases assess behavior.
    if requested == "LoopElse":
        return any(isinstance(n, (ast.For, ast.While)) and n.orelse for n in nodes)
    if requested == "NestedLoop":
        return any(isinstance(n, (ast.For, ast.While)) and
                   any(isinstance(child, (ast.For, ast.While)) for child in ast.walk(n) if child is not n)
                   for n in nodes)
    return any(type(n).__name__ == requested for n in nodes)

def run_student(source, stdin_text):
    original = sys.stdin
    output = LimitedOutput()
    try:
        sys.stdin = io.StringIO(stdin_text)
        with contextlib.redirect_stdout(output):
            exec(compile(source, "main.py", "exec"), {"__name__": "__main__"})
    except SystemExit as error:
        if error.code not in (None, 0):
            raise RuntimeError(f"Program exited with status {error.code}") from error
    finally:
        sys.stdin = original
    return output.getvalue().removesuffix("\\n")
`

self.onmessage = async ({data}) => {
  try {
    if (!runtime) {
      importScripts(new URL('pyodide.js', directory).href)
      runtime = await loadPyodide({indexURL:directory.href})
      runtime.runPython(setup)
    }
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
    const results = []
    for (const test of data.tests) {
      runtime.globals.set('sample_input', test.input || '')
      try {
        const output = await runtime.runPythonAsync('run_student(source_code, sample_input)')
        results.push({pass: test.output === undefined || output === test.output, output: output.slice(0, 3000)})
      } catch (error) {
        results.push({pass:false, output:String(error).slice(-2000)})
      }
    }
    self.postMessage({state:'done',results,missing})
  } catch (error) {
    self.postMessage({state:'error',message:String(error)})
  }
}
