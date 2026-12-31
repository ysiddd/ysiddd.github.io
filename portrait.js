'use strict';
// A narrow field of contour lines bends around the print. Only draw while input is changing.
(() => {
  const card = $('.portrait'),
    album = $('.album'),
    canvas = $('#ribbon');
  card.onclick = () => card.setAttribute('aria-pressed', card.getAttribute('aria-pressed') !== 'true');
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
  });
  function prepare() {
    if (!gl) return null;
    const program = gl.createProgram();
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return false;
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
      return true;
    };
    if (
      !compile(
        gl.VERTEX_SHADER,
        `
      attribute vec2 p;
      varying vec2 uv;
      void main(){uv=p; gl_Position=vec4(p,0.,1.);}
    `,
      ) ||
      !compile(
        gl.FRAGMENT_SHADER,
        `
      precision highp float;
      varying vec2 uv;
      uniform vec2 move;
      uniform float width;
      void main(){
        vec2 q=uv-move*.042;
        float a=atan(q.y,q.x);
        float r=length(q);
        float bend=sin(3.*a+.5+move.x*.65);
        float loop=cos(2.*a-1.1+move.y*.8);
        float field=(r-.69-.095*loop-.069*bend-.025*sin(5.*a+move.x))/(.149+.037*cos(4.*a));
        float mask=(1.-smoothstep(.76,1.02,abs(field)))*(1.-smoothstep(.91,1.,r));
        float line=abs(fract(field*6.5)-.5);
        float ink=1.-smoothstep(.038,.104+width,line);
        vec3 lavender=mix(vec3(.60,.39,.92),vec3(.50,.42,1.),.5+.5*cos(a*2.+field*2.));
        gl_FragColor=vec4(lavender,mask*(.048+.51*ink));
      }
    `,
      )
    )
      return null;
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const move = gl.getUniformLocation(program, 'move'),
      width = gl.getUniformLocation(program, 'width');
    return (x, y) => {
      gl.uniform1f(width, 40 / canvas.width);
      gl.uniform2f(move, x, y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  let draw = prepare(),
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    frame = 0;
  // A static version of the same curves for unavailable or paused graphics contexts.
  function staticContours() {
    if ($('.contours', album)) return;
    const lines = Array.from({ length: 12 }, (_, k) => {
      const path = Array.from({ length: 150 }, (_, i) => {
        const a = (i * Math.PI) / 75;
        const r =
          0.69 +
          0.095 * Math.cos(2 * a - 1.1) +
          0.069 * Math.sin(3 * a + 0.5) +
          0.025 * Math.sin(5 * a) +
          ((k - 5.5) / 6.5) * (0.149 + 0.037 * Math.cos(4 * a));
        return (100 + 100 * r * Math.cos(a)).toFixed(2) + ',' + (100 - 100 * r * Math.sin(a)).toFixed(2);
      });
      return '<path d="M' + path.join('L') + 'Z"/>';
    });
    album.insertAdjacentHTML(
      'afterbegin',
      '<svg class="contours" viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true">' +
        lines.join('') +
        '</svg>',
    );
  }
  function update() {
    frame = 0;
    x += (tx - x) * 0.18;
    y += (ty - y) * 0.18;
    if (Math.abs(x - tx) + Math.abs(y - ty) < 0.004) {
      x = tx;
      y = ty;
    } else frame = requestAnimationFrame(update);
    card.style.transform = `perspective(720px) rotateZ(5deg) rotateX(${y * 8}deg) rotateY(${x * 10}deg)`;
    draw?.(x, y);
  }
  function set(u = 0, v = 0) {
    tx = u;
    ty = v;
    if (motion.matches) {
      x = tx = 0;
      y = ty = 0;
    }
    if (!frame) frame = requestAnimationFrame(update);
  }
  function resize() {
    album.classList.toggle('fallback', !draw);
    if (!draw) return staticContours();
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw(x, y);
  }
  new ResizeObserver(resize).observe(album);
  canvas.onwebglcontextlost = (e) => {
    e.preventDefault();
    draw = null;
    resize();
  };
  canvas.onwebglcontextrestored = () => {
    draw = prepare();
    resize();
  };
  album.onpointermove = (e) => {
    if (motion.matches || e.pointerType === 'touch') return;
    const r = album.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - (2 * (e.clientY - r.top)) / r.height);
  };
  album.onpointerleave = album.onpointercancel = () => set();
  motion.addEventListener('change', () => set());
  resize();
})();
