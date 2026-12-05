// Installation help works independently of the decorative WebGL background.
(() => {
  const guide = document.getElementById('install-xiaohongshu');
  if (!guide) return;
  const guideHash = '#install-xiaohongshu';
  const tutorialTabs = [...guide.querySelectorAll('[role="tab"]')];
  function selectTutorial(tab) {
    for (const option of tutorialTabs) {
      const selected = option === tab;
      option.setAttribute('aria-selected', String(selected));
      option.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(option.getAttribute('aria-controls'));
      panel.hidden = !selected;
      if (selected) panel.scrollTop = 0;
    }
  }
  tutorialTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTutorial(tab));
    tab.addEventListener('keydown', event => {
      const targets = {ArrowRight:(index + 1) % tutorialTabs.length, ArrowLeft:(index - 1 + tutorialTabs.length) % tutorialTabs.length, Home:0, End:tutorialTabs.length - 1};
      if (!(event.key in targets)) return;
      event.preventDefault();
      const next = tutorialTabs[targets[event.key]];
      selectTutorial(next);
      next.focus();
    });
  });
  function openGuide() {
    if (guide.open) return;
    selectTutorial(tutorialTabs[0]);
    guide.showModal();
    document.documentElement.classList.add('installation-modal-open');
  }
  function followHash() { if (location.hash === guideHash) openGuide(); }
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link?.getAttribute('href') !== guideHash) return;
    event.preventDefault();
    openGuide();
  });
  guide.addEventListener('close', () => {
    document.documentElement.classList.remove('installation-modal-open');
    if (location.hash === guideHash) history.replaceState(null,'',location.pathname+location.search);
  });
  window.addEventListener('hashchange', followHash);
  followHash();

  const browsers = {
    chrome: {
      address:'chrome://extensions', mode:'开发者模式', load:'加载已解压的扩展程序',
      menu:'也可以点右上角 ⋮ →「扩展程序」→「管理扩展程序」。',
      toggle:'在扩展管理页右上角，打开「开发者模式」开关，就会看到加载本地扩展的按钮。'
    },
    edge: {
      address:'edge://extensions', mode:'开发人员模式', load:'加载解压缩的扩展',
      menu:'也可以点右上角 ⋯ →「扩展」→「管理扩展」。',
      toggle:'在扩展管理页找到并打开「开发人员模式」开关，就会看到加载本地扩展的按钮。'
    }
  };
  for (const button of guide.querySelectorAll('[data-install-browser]')) {
    button.addEventListener('click', () => {
      const browser = browsers[button.dataset.installBrowser];
      if (!browser) return;
      for (const option of guide.querySelectorAll('[data-install-browser]')) option.setAttribute('aria-pressed',String(option === button));
      guide.querySelector('#install-extension-address').textContent = browser.address;
      guide.querySelector('[data-install-menu]').textContent = browser.menu;
      guide.querySelector('[data-install-mode]').textContent = browser.mode;
      guide.querySelector('[data-install-load]').textContent = browser.load;
      guide.querySelector('[data-install-toggle]').textContent = browser.toggle;
      guide.querySelector('#install-extension-address').closest('.install-address').querySelector('.install-copy-feedback').textContent = '';
    });
  }
  for (const button of guide.querySelectorAll('[data-copy-source]')) {
    button.addEventListener('click', async () => {
      const text = document.getElementById(button.dataset.copySource)?.textContent;
      const feedback = button.closest('.install-address').querySelector('.install-copy-feedback');
      if (!text) return;
      button.disabled = true;
      try {
        await navigator.clipboard.writeText(text);
        feedback.textContent = '已复制。粘贴到浏览器地址栏，按回车打开。';
      } catch {
        feedback.textContent = '未能自动复制，请手动选中并复制上方地址。';
      } finally { button.disabled = false; }
    });
  }
})();

// Original real-time light field, shaded as a soft moving surface. No remote assets.
(function startLightField() {
  const background = document.querySelector('.ambient-background');
  const canvas = background?.querySelector('canvas');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return;

  const vertexSource = `
    attribute vec2 a_position;
    void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
  `;
  const fragmentSource = `
    precision highp float;
    uniform vec2 u_resolution;
    uniform vec2 u_pointer;
    uniform float u_time;
    uniform float u_strength;

    float surface(vec2 p, float t) {
      vec2 drift = vec2(sin(p.y*2.7-t*0.26), cos(p.x*2.4+t*0.22));
      p += drift*0.24;
      float broad = sin(p.x*2.35+p.y*1.65-t*0.38);
      float fold = sin(p.y*4.1-p.x*1.3+sin(p.x*2.0+t*0.23)*0.8+t*0.31);
      float detail = sin(p.x*4.7+p.y*4.0-t*0.28+fold*0.7);
      return broad*0.82 + fold*0.50 + detail*0.16;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy/u_resolution;
      uv.y = 1.0-uv.y;
      float aspect = u_resolution.x/u_resolution.y;
      vec2 p = (uv-0.5)*vec2(aspect,1.0);
      p += u_pointer*vec2(0.065,0.040);
      float t = u_time;
      float h = surface(p,t);
      float dx = (surface(p+vec2(0.015,0.0),t)-h)/0.015;
      float dy = (surface(p+vec2(0.0,0.015),t)-h)/0.015;
      vec3 normal = normalize(vec3(-dx*0.28,-dy*0.28,1.0));
      vec3 light = normalize(vec3(-0.55,-0.45,1.0));
      float diffuse = max(dot(normal,light),0.0);
      float sheen = pow(max(dot(normal,normalize(light+vec3(0.0,0.0,1.0))),0.0),14.0);

      vec2 left = (uv-vec2(-0.04+0.05*sin(t*0.13),0.16))*vec2(1.35,0.95);
      vec2 right = (uv-vec2(1.02,0.78+0.06*cos(t*0.17)))*vec2(1.45,0.95);
      float composition = clamp(exp(-dot(left,left)*2.2)*0.95+exp(-dot(right,right)*2.4)*0.72,0.0,1.0);
      float reading = exp(-pow((uv.x-0.5)*3.6,4.0)-pow((uv.y-0.43)*2.6,4.0));
      composition *= 1.0-reading*0.72;

      float depth = smoothstep(-1.20,1.10,h);
      float blueFlow = 0.5+0.5*sin(h*1.8+p.x*0.75-t*0.14);
      vec3 tint = mix(vec3(0.49,0.73,1.0),vec3(0.27,0.52,0.95),blueFlow);
      vec3 paper = vec3(0.966,0.981,1.0);
      float reflection = smoothstep(-0.85,0.80,sin(h*3.15+p.y*0.7+t*0.12));
      vec3 silk = mix(tint*(0.82+diffuse*0.18),vec3(0.975,0.992,1.0),reflection*0.88);
      silk = mix(silk,vec3(0.98,0.995,1.0),sheen*0.34);
      float material = composition*(0.52+depth*0.46)*u_strength;
      vec3 color = mix(paper,silk,material);
      // A broad secondary light provides depth without outlines or separate bands.
      float lightVeil = smoothstep(0.05,0.95,sin(h*2.0+p.y*1.4-t*0.19)*0.5+0.5);
      color = mix(color,vec3(0.91,0.97,1.0),lightVeil*composition*0.18);
      gl_FragColor = vec4(clamp(color,0.0,1.0),1.0);
    }
  `;

  function shader(type, source) {
    const compiled = gl.createShader(type);
    gl.shaderSource(compiled, source);
    gl.compileShader(compiled);
    if (!gl.getShaderParameter(compiled, gl.COMPILE_STATUS)) {
      gl.deleteShader(compiled);
      return null;
    }
    return compiled;
  }
  const vertex = shader(gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) { if (vertex) gl.deleteShader(vertex); if (fragment) gl.deleteShader(fragment); return; }
  const program = gl.createProgram();
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  gl.deleteShader(vertex); gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return; }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(['resolution','pointer','time','strength'].map(key => [key, gl.getUniformLocation(program, 'u_'+key)]));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const target = [0,0], current = [0,0];
  let frame = 0, last = 0, elapsed = 0, previous = 0, lost = false;

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.5, 1800 / innerWidth);
    canvas.width = Math.max(1, Math.round(innerWidth * ratio));
    canvas.height = Math.max(1, Math.round(innerHeight * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.strength, innerWidth < 600 ? 0.85 : 1.0);
    draw();
  }
  function draw() {
    if (lost) return;
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform2f(uniforms.pointer, current[0], current[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  function tick(now) {
    frame = 0;
    if (document.hidden || motion.matches || lost) return;
    if (now - last >= 1000/30) {
      const delta = previous ? Math.min((now-previous)/1000,0.1) : 0;
      elapsed += delta; previous = now; last = now;
      const ease = 1-Math.exp(-delta*4.0);
      current[0] += (target[0]-current[0])*ease;
      current[1] += (target[1]-current[1])*ease;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    cancelAnimationFrame(frame); frame = 0; previous = 0;
    if (!document.hidden && !motion.matches && !lost) frame = requestAnimationFrame(tick);
    else if (motion.matches) { current.fill(0); draw(); }
  }
  const lifetime = new AbortController();
  const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, {...options, signal:lifetime.signal});
  listen(window, 'resize', resize, {passive:true});
  listen(window, 'pointermove', event => {
    if (!pointer.matches || motion.matches) return;
    target[0] = event.clientX / innerWidth - 0.5;
    target[1] = event.clientY / innerHeight - 0.5;
  }, {passive:true});
  listen(document, 'pointerleave', () => target.fill(0));
  listen(document, 'visibilitychange', syncMotion);
  listen(motion, 'change', syncMotion);
  listen(pointer, 'change', () => target.fill(0));
  listen(canvas, 'webglcontextlost', event => {
    event.preventDefault(); lost = true; cancelAnimationFrame(frame);
    delete background.dataset.renderer;
    lifetime.abort();
    canvas.addEventListener('webglcontextrestored', startLightField, {once:true});
  });
  resize();
  background.dataset.renderer = 'webgl';
  syncMotion();
})();

