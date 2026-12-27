// Il motore: disegna la scena con WebGL2 (luci vive, ombre, bagliore, polvere). Senza WebGL2 disegna lo stesso con un
// canvas 2D, senza luci. Riceve un elenco di figure già in ordine e non sa niente di agenti.
const VS = `#version 300 es
in vec2 p; uniform vec4 r; uniform vec4 uv; uniform vec2 dim; uniform vec2 piega; out vec2 t; out vec2 w;
void main(){ vec2 q=r.xy+p*r.zw; q+=(1.-p.y)*piega; w=q; t=mix(uv.xy,uv.zw,p); vec2 c=q/dim*2.-1.; gl_Position=vec4(c.x,-c.y,0,1); }`
const FS = `#version 300 es
precision highp float; in vec2 t; in vec2 w; out vec4 o; uniform sampler2D im; uniform vec4 modo; uniform vec3 tono; uniform vec4 bordo;
uniform int nl; uniform vec4 lu[28]; uniform vec4 lc[28]; uniform vec4 tinta;
uniform int nz; uniform vec4 zo[8]; uniform vec4 zi[8]; uniform vec2 sfuma; uniform vec2 perUv; uniform float tempo; uniform vec2 gira;
void main(){ vec2 q0=t;
 // Le parti vive del fondo: fiamme, stoffe, foglie. Si sposta il punto letto, di pochi pixel, dentro un'ellisse sfumata.
 for(int i=0;i<nz;i++){ vec2 d=(w-zo[i].xy)/zo[i].zw; float f=1.-dot(d,d); if(f>0.){ f=min(1.,f*2.2); float a=tempo*zi[i].z, y=w.y*zi[i].w, x=w.x*zi[i].w; q0+=perUv*f*vec2(sin(y+a)+.55*sin(y*2.3+a*1.7), sin(x*.8+a*1.3)+.5*sin(y*1.7+a*2.1))*zi[i].xy; } }
 if(modo.w>.5){ vec2 q=t-.5; q0=vec2(q.x*gira.x-q.y*gira.y,q.x*gira.y+q.y*gira.x)+.5; }
 vec4 c=texture(im,q0); if(modo.w>.5&&(q0.x<0.||q0.y<0.||q0.x>1.||q0.y>1.)) c=vec4(0);
 if(modo.x>1.5){ o=vec4(0,0,0,c.a*modo.y); return; }
 vec3 l=vec3(0); for(int i=0;i<nl;i++){ vec2 d=(w-lu[i].xy)*vec2(1.,1.25); float f=max(0.,1.-length(d)/lu[i].z); l+=lc[i].rgb*lu[i].w*f*f; }
 vec3 b=c.rgb;
 if(modo.x>.5){ b*=tono+l*.3; vec2 q=min(w,bordo.xy-w); vec2 e=smoothstep(vec2(0),bordo.zw,q); b*=e.x*e.y; if(sfuma.y>sfuma.x) c=vec4(1.)*smoothstep(sfuma.x,sfuma.y,w.y); b*=c.a; }
 else { b*=mix(vec3(1),tono*.9+.04+l*.6,modo.z); }
 b=mix(b,tinta.rgb*c.a,tinta.a);
 o=vec4(b,modo.w>.5?0.:c.a)*modo.y; }`
const FP = `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform vec4 col; void main(){ float d=length(t-.5)*2.; float f=max(0.,1.-d); o=vec4(col.rgb*col.a*f*f,0); }`
const FB = `#version 300 es
precision highp float; in vec2 t; out vec4 o; uniform sampler2D im; uniform vec2 passo; uniform float soglia;
void main(){ vec3 c=vec3(0); if(soglia>0.){ for(int i=0;i<4;i++){ vec3 s=texture(im,t+passo*(vec2(i&1,i>>1)*2.-1.)).rgb; float m=max(s.r,max(s.g,s.b)); c+=s*smoothstep(soglia,1.05,m); } o=vec4(c*.25,1); return; }
 float w[5]=float[](.227,.1946,.1216,.054,.0162); c=texture(im,t).rgb*w[0]; for(int i=1;i<5;i++){ c+=(texture(im,t+passo*float(i)).rgb+texture(im,t-passo*float(i)).rgb)*w[i]; } o=vec4(c,1); }`
const FC = `#version 300 es
precision highp float; in vec2 t; in vec2 w; out vec4 o; uniform sampler2D im; uniform sampler2D al; uniform float tempo;
void main(){ vec3 c=texture(im,t).rgb; vec3 b=texture(al,t).rgb; c=c+b*.85*(1.-c*.55); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.08); c=c*c*(3.-2.*c)*.28+c*.72;
 float g=fract(sin(dot(gl_FragCoord.xy+tempo,vec2(12.9898,78.233)))*43758.5453)-.5; o=vec4(c+g*.018,1); }`

export function creaMotore(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  return gl ? new MotoreGL(canvas, gl) : new Motore2D(canvas)
}

class MotoreGL {
  constructor(canvas, gl) {
    this.c = canvas
    this.gl = gl
    this.vive = true
    this.prepara()
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.vive = false })
    canvas.addEventListener('webglcontextrestored', () => { this.prepara(); this.vive = true; this.misura(this.W, this.H, this.k0); this.rinata?.() })
  }
  prepara() {
    const gl = this.gl
    const prog = (fs) => {
      const p = gl.createProgram()
      for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const h = gl.createShader(t)
        gl.shaderSource(h, s); gl.compileShader(h)
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h))
        gl.attachShader(p, h)
      }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
      const u = {}
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) }
      return { p, u }
    }
    this.pf = prog(FS); this.pp = prog(FP); this.pb = prog(FB); this.pc = prog(FC)
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.enable(gl.BLEND)
    this.tele = null
    this.lu = new Float32Array(112); this.lc = new Float32Array(112); this.zo = new Float32Array(32); this.zi = new Float32Array(32)
  }
  carica(img) {
    const gl = this.gl, t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    gl.generateMipmap(gl.TEXTURE_2D)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return { t, w: img.width, h: img.height }
  }
  misura(W, H, dpr) {
    const gl = this.gl
    this.k0 = dpr
    // Al massimo sei milioni di punti: oltre, si disegna un po' meno fitto.
    const k = Math.min(dpr, 2, Math.sqrt(6e6 / (W * H)), 8192 / Math.max(W, H))
    this.W = W; this.H = H
    const w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k))
    if (this.tele && this.c.width === w && this.c.height === h) return
    this.c.width = w; this.c.height = h
    for (const x of this.tele || []) { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t) }
    const tela = (w, h) => {
      const t = gl.createTexture(), f = gl.createFramebuffer()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      return { t, f, w, h }
    }
    const q = (n) => Math.max(2, n >> 2)
    this.tele = [tela(w, h), tela(q(w), q(h)), tela(q(w), q(h))]
  }
  quad(u, x, y, w, h, u0 = 0, v0 = 0, u1 = 1, v1 = 1, px = 0, py = 0) {
    const gl = this.gl
    gl.uniform4f(u.r, x, y, w, h); gl.uniform4f(u.uv, u0, v0, u1, v1); gl.uniform2f(u.piega, px, py)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  /** `fondi`: i pezzi della scena, dal primo all'ultimo; `cerchi`: luci dipinte sul pavimento; `figure`: in ordine di profondità; `luci`; `grani`: la polvere; `vista`: [su, giu] visibile. */
  disegna({ fondi, cerchi, figure, luci, grani, vista, tempo }) {
    if (!this.vive || !this.tele) return
    const gl = this.gl, [T, A, B] = this.tele, k = T.h / this.H
    const su = Math.max(0, vista[0] - 160), giu = Math.min(this.H, vista[1] + 160)
    if (giu <= su) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, T.w, T.h)
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.floor((this.H - giu) * k), T.w, Math.ceil((giu - su) * k))
    gl.clearColor(0.012, 0.01, 0.016, 1); gl.clear(gl.COLOR_BUFFER_BIT)
    const F = this.pf.u
    gl.useProgram(this.pf.p); gl.uniform2f(F.dim, this.W, this.H); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0)
    gl.uniform4f(F.tinta, 0, 0, 0, 0)
    // Solo le luci vicine alla parte visibile, al massimo 28.
    let n = 0
    for (const l of luci) {
      if (n >= 28 || l.y + l.r < su || l.y - l.r > giu) continue
      this.lu.set([l.x, l.y, l.r, l.i], n * 4); this.lc.set([...l.c, 1], n * 4); n++
    }
    gl.uniform1i(F.nl, n)
    if (n) { gl.uniform4fv(F.lu, this.lu.subarray(0, n * 4)); gl.uniform4fv(F.lc, this.lc.subarray(0, n * 4)) }
    gl.uniform1f(F.tempo, tempo); gl.uniform2f(F.gira, 1, 0); gl.uniform4f(F.bordo, this.W, this.H, Math.min(110, this.W * 0.085), 46)
    for (const f of fondi) {
      if (f.y > giu || f.y + f.h < su || !f.tex) continue
      gl.bindTexture(gl.TEXTURE_2D, f.tex.t)
      gl.uniform4f(F.modo, 1, 1, 0, 0); gl.uniform3fv(F.tono, f.tono); gl.uniform2f(F.sfuma, f.da, f.a)
      const m = tempo ? Math.min(8, f.onde?.length || 0) : 0
      for (let i = 0; i < m; i++) { this.zo.set(f.onde[i].dove, i * 4); this.zi.set(f.onde[i].come, i * 4) }
      gl.uniform1i(F.nz, m)
      if (m) { gl.uniform4fv(F.zo, this.zo.subarray(0, m * 4)); gl.uniform4fv(F.zi, this.zi.subarray(0, m * 4)); gl.uniform2f(F.perUv, (f.u1 - f.u0) / this.W, (f.v1 - f.v0) / f.h) }
      this.quad(F, 0, f.y, this.W, f.h, f.u0, f.v0, f.u1, f.v1)
    }
    gl.uniform1i(F.nz, 0); gl.uniform2f(F.sfuma, 0, 0)
    // I cerchi di luce sul pavimento: si sommano a quello che c'è sotto, e girano piano.
    for (const c of cerchi) if (c.tex && c.y < giu && c.y + c.h > su) {
      gl.bindTexture(gl.TEXTURE_2D, c.tex.t); gl.uniform4f(F.modo, 0, c.alfa, 0, 1); gl.uniform2f(F.gira, Math.cos(c.gira), Math.sin(c.gira)); gl.uniform4f(F.tinta, c.c[0], c.c[1], c.c[2], 0.75)
      this.quad(F, c.x, c.y, c.w, c.h)
    }
    gl.uniform4f(F.tinta, 0, 0, 0, 0)
    let tono = null
    const usa = (f) => { gl.bindTexture(gl.TEXTURE_2D, f.tex.t); if (tono !== f.tono) gl.uniform3fv(F.tono, (tono = f.tono)) }
    for (const f of figure) if (f.ombra && f.tex && f.y < giu && f.y + f.h * 1.5 > su) {
      usa(f); gl.uniform4f(F.modo, 2, 0.34 * f.alfa, 0, 0)
      const h = f.h * 0.42 * (f.ombra === true ? 1 : f.ombra), b = f.base
      // L'ombra è la figura stessa, stesa sul pavimento verso chi guarda.
      this.quad(F, f.x, b, f.w, h, f.u0, f.v1, f.u1, f.v0)
    }
    for (const f of figure) if (f.tex && f.y < giu && f.y + f.h > su) {
      usa(f); gl.uniform4f(F.modo, 0, f.alfa, f.piana ? 0 : 1, 0)
      if (f.tinta) gl.uniform4fv(F.tinta, f.tinta)
      this.quad(F, f.x, f.y, f.w, f.h, f.u0, f.v0, f.u1, f.v1)
      if (f.tinta) gl.uniform4f(F.tinta, 0, 0, 0, 0)
    }
    gl.useProgram(this.pp.p); gl.uniform2f(this.pp.u.dim, this.W, this.H); gl.blendFunc(gl.ONE, gl.ONE)
    for (const g of grani) if (g.y < giu && g.y > su && g.a > 0.01) { gl.uniform4f(this.pp.u.col, g.c[0], g.c[1], g.c[2], g.a); this.quad(this.pp.u, g.x - g.r, g.y - g.r, g.r * 2, g.r * 2) }
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND)
    const P = this.pb.u
    gl.useProgram(this.pb.p); gl.uniform2f(P.dim, 1, 1); gl.viewport(0, 0, A.w, A.h)
    const passa = (da, a, x, y, s) => { gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.bindTexture(gl.TEXTURE_2D, da.t); gl.uniform2f(P.passo, x, y); gl.uniform1f(P.soglia, s); this.quad(P, 0, 0, 1, 1, 0, 1, 1, 0) }
    passa(T, A, 1 / T.w, 1 / T.h, 0.62)
    for (const m of [1.2, 2.6]) { passa(A, B, m / A.w, 0, 0); passa(B, A, 0, m / A.h, 0) }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.c.width, this.c.height)
    gl.useProgram(this.pc.p); gl.uniform2f(this.pc.u.dim, 1, 1); gl.uniform1i(this.pc.u.im, 0); gl.uniform1i(this.pc.u.al, 1); gl.uniform1f(this.pc.u.tempo, tempo % 7)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t)
    this.quad(this.pc.u, 0, 0, 1, 1, 0, 1, 1, 0)
    gl.enable(gl.BLEND)
  }
  butta() { this.vive = false; this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}

class Motore2D {
  constructor(c) { this.c = c; this.x = c.getContext('2d') }
  carica(img) { return { i: img, w: img.width, h: img.height } }
  misura(W, H, dpr) { const k = Math.min(dpr, 2, Math.sqrt(5e6 / (W * H))); this.W = W; this.H = H; this.k = k; this.c.width = W * k; this.c.height = H * k }
  disegna({ fondi, figure }) {
    const x = this.x
    x.setTransform(this.k, 0, 0, this.k, 0, 0); x.fillStyle = '#030204'; x.fillRect(0, 0, this.W, this.H)
    const metti = (f, X, w) => {
      const t = f.tex, sx = Math.min(f.u0, f.u1) * t.w
      x.save(); x.globalAlpha = f.alfa ?? 1
      if (f.u1 < f.u0) { x.translate(X * 2 + w, 0); x.scale(-1, 1) }
      x.drawImage(t.i, sx, f.v0 * t.h, Math.abs(f.u1 - f.u0) * t.w, (f.v1 - f.v0) * t.h, X, f.y, w, f.h); x.restore()
    }
    for (const f of fondi) if (f.tex) { const via = Math.max(0, (f.da + f.a) / 2 - f.y); metti({ ...f, y: f.y + via, h: f.h - via, v0: f.v0 + ((f.v1 - f.v0) * via) / f.h }, 0, this.W) }
    for (const f of figure) if (f.tex) metti(f, f.x, f.w)
  }
  butta() {}
}
