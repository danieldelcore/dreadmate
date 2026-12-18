'use strict';

const DreadRender = (() => {
  const subtract = (a, b) => a.map((n, i) => n - b[i]);
  const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const normalize = vector => {
    const length = Math.hypot(...vector);
    return vector.map(n => n / (length || 1));
  };
  const tint = (rgb, value) => rgb.map(channel => channel * value);
  const palette = {
    light: [.82, .77, .67],
    dark: [.42, .405, .38],
    tileLight: [.50, .46, .38],
    tileDark: [.20, .19, .16],
    slate: [.20, .185, .16],
    bevel: [.36, .315, .24],
    trim: [.48, .40, .30],
  };

  class Model {
    data = [];

    triangle(a, b, c, rgb, finish = 0) {
      const normal = normalize(cross(subtract(b, a), subtract(c, a)));
      for (const vertex of [a, b, c]) this.data.push(...vertex, ...normal, ...rgb, finish);
    }

    quad(a, b, c, d, rgb, finish = 0) {
      this.triangle(a, b, c, rgb, finish);
      this.triangle(a, c, d, rgb, finish);
    }

    fan(points, rgb, finish = 0, center) {
      const middle = center || [0, 1, 2].map(axis =>
        points.reduce((sum, point) => sum + point[axis], 0) / points.length);
      points.forEach((point, index) => this.triangle(middle, point, points[(index + 1) % points.length], rgb, finish));
    }

    loft(rings, rgb, finish = 0, capped = true) {
      for (let j = 1; j < rings.length; j++) {
        const low = rings[j - 1];
        const high = rings[j];
        for (let i = 0; i < low.length; i++) {
          const next = (i + 1) % low.length;
          const stone = 1 + ((((i * 17 + j * 19) % 13) / 13) - .5) * .22;
          this.quad(low[i], high[i], high[next], low[next], tint(rgb, stone), finish);
        }
      }
      if (capped) {
        this.fan(rings[0], rgb, finish);
        this.fan([...rings.at(-1)].reverse(), rgb, finish);
      }
    }

    lathe(profile, rgb, vertices = 10, offset = [0, 0, 0], ratio = 1, finish = 0) {
      const rings = profile.map(([radius, height]) => Array.from({ length: vertices }, (_, i) => {
        const angle = 2 * Math.PI * i / vertices;
        return [offset[0] + Math.cos(angle) * radius, offset[1] + height, offset[2] + Math.sin(angle) * radius * ratio];
      }));
      this.loft(rings, rgb, finish);
    }

    box(x, y, z, w, h, d, rgb, finish = 0) {
      const loop = height => [
        [x - w / 2, height, z - d / 2], [x + w / 2, height, z - d / 2],
        [x + w / 2, height, z + d / 2], [x - w / 2, height, z + d / 2],
      ];
      this.loft([loop(y - h / 2), loop(y + h / 2)], rgb, finish);
    }

    append(model, x, y, z) {
      for (let i = 0; i < model.data.length; i += 10) {
        const [px, py, pz, nx, ny, nz, r, g, b, finish] = model.data.slice(i, i + 10);
        this.data.push(px + x, py + y, pz + z, nx, ny, nz, r, g, b, finish);
      }
    }
  }

  function camera(eye, center, width, height, perspective) {
    const back = normalize(subtract(eye, center));
    const right = normalize(cross([0, 1, 0], back));
    const up = cross(back, right);
    return {
      matrix: [
        2 * right[0] / width, 2 * up[0] / height, -back[0] / 40, -back[0] * perspective,
        2 * right[1] / width, 2 * up[1] / height, -back[1] / 40, -back[1] * perspective,
        2 * right[2] / width, 2 * up[2] / height, -back[2] / 40, -back[2] * perspective,
        -2 * dot(right, center) / width, -2 * dot(up, center) / height, dot(back, center) / 40,
        1 + dot(back, center) * perspective,
      ],
      project(point) {
        const local = subtract(point, center);
        const depth = 1 - dot(back, local) * perspective;
        return [(.5 + dot(right, local) / (width * depth)) * 100, (.5 - dot(up, local) / (height * depth)) * 100];
      },
    };
  }

  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute float aFinish;
    uniform mat4 uCamera;
    uniform vec4 uPose;
    uniform vec3 uOffset;
    uniform vec2 uResolution;
    uniform vec2 uOutlineShift;
    uniform float uNod;
    uniform float uWarp;
    uniform mediump float uTime;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vFinish;
    void main() {
      float c = cos(uPose.x);
      float s = sin(uPose.x);
      mat2 rotation = mat2(c, -s, s, c);
      mat2 tilt = mat2(cos(uPose.w), -sin(uPose.w), sin(uPose.w), cos(uPose.w));
      mat2 nod = mat2(cos(uNod), -sin(uNod), sin(uNod), cos(uNod));
      vec3 p = aPosition;
      p.yz = nod * p.yz;
      p.xz = rotation * p.xz;
      p.xy = tilt * p.xy;
      p.y += uPose.y;
      p.z += uPose.z;
      p += uOffset;
      vec3 n = aNormal;
      n.yz = nod * n.yz;
      n.xz = rotation * n.xz;
      n.xy = tilt * n.xy;
      vec4 clip = uCamera * vec4(p, 1.0);
      // Continue the chamber haze above the floor's vanishing point.
      if (aFinish == 6.0) clip = vec4(p.xy, .9999, 1.);
      clip.xy += 2.0 * uOutlineShift / uResolution * clip.w;
      // A recessed stroke separates overlapping pieces while hiding interior edges.
      if (dot(uOutlineShift, uOutlineShift) > 0.0) clip.z += .0125 * clip.w;
      vec2 grid = uResolution * 0.88;
      float wobble = sin(uTime * 0.86 + aPosition.y * .7) * .18;
      if (uWarp > 0.0 && clip.w > .01) {
        vec2 screen = clip.xy / clip.w * grid;
        vec2 snapped = floor(screen + 0.5 + vec2(wobble, -wobble));
        clip.xy = mix(screen, snapped, uWarp) / grid * clip.w;
      }
      gl_Position = clip;
      vNormal = n;
      vPosition = aPosition;
      vColor = aColor;
      vFinish = aFinish;
    }`;

  const fragmentSource = `
    precision mediump float;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vFinish;
    uniform float uMood;
    uniform bool uInk;
    uniform float uFade;
    uniform vec3 uLighting;
    uniform float uGrain;
    uniform float uDither;
    uniform vec3 uLight;
    uniform vec3 uHalo;
    uniform vec3 uHaze;
    uniform mediump float uTime;
    void main() {
      vec2 grid = mod(floor(gl_FragCoord.xy), 4.0);
      vec2 lo = mod(grid, 2.0);
      vec2 hi = floor(grid / 2.0);
      float dither = (mod(lo.x + lo.y, 2.0) * 2.0 + lo.y) * 4.0
                   + mod(hi.x + hi.y, 2.0) * 2.0 + hi.y;
      // Dissolve the fill and all outline passes at the same screen pixels.
      if (dither + .5 < uFade * 16.0) discard;
      if (uInk) {
        gl_FragColor = vec4(.041, .029, .021, 1.0);
        return;
      }
      vec3 n = normalize(vNormal);
      float light = max(dot(n, uLight), 0.0);
      float rim = max(dot(n, vec3(0.68, 0.18, -0.71)), 0.0);
      vec3 color = vColor * (uLighting.x + light * uLighting.y + rim * uLighting.z);
      vec3 texel = floor(vPosition * 22.0);
      float grit = fract(dot(texel, vec3(0.433, 0.714, 0.618)) + sin(uTime * 1.1) * .08);
      color += (grit - 0.5) * 0.030 * uGrain;
      if (vFinish > 7.5) {
        vec2 plane = floor(vPosition.xz * 17.0);
        float ripples = sin(plane.y * .28 + sin(plane.x * .039) - uTime * .92);
        float broken = sin(plane.x * .16 + ripples + uTime * .13);
        color += vec3(.063, .10, .073) * max(ripples * broken, 0.0);
      } else if (vFinish > 6.5) {
        // Thin patches in the lower veil reveal the chamber behind it.
        vec2 pixel = mod(floor(gl_FragCoord.xy), 3.0);
        float veil = sin(vPosition.x * 28.0 + vPosition.y * 2.6) + grit;
        if (veil > .56 && pixel.x == pixel.y && vPosition.y < 7.7) discard;
        color = mix(color, vColor, .24);
      } else if (vFinish > 5.5) {
        color = vec3(.025, .019, .017);
      } else if (vFinish > 4.5) {
        color = mix(color, vColor, .29);
      } else if (vFinish > 3.5) {
        vec2 tile = fract(vPosition.xz);
        vec2 edge = min(tile, 1.0 - tile);
        color *= mix(.72, 1.0, smoothstep(.005, .030, min(edge.x, edge.y)));
      } else if (vFinish > 2.5) {
        vec2 plane = vPosition.xz;
        vec2 tile = abs(fract(plane * .29 + .5) - .5);
        float seam = smoothstep(.481, .499, max(tile.x, tile.y));
        float falloff = exp(-dot(plane * vec2(.14, .125), plane * vec2(.14, .125)));
        float shadow = 1.0 - smoothstep(3.0, 6.0, max(abs(plane.x) * .97, abs(plane.y) * 1.08));
        color = vec3(.067, .048, .039) * falloff * (1.0 - shadow * .70) + vec3(.025, .019, .017);
        color -= seam * .022 * falloff;
        color += (grit - .5) * .014 * uGrain;
      } else if (vFinish > 1.5) {
        color = mix(vec3(.025, .016, .012), vColor, uMood);
      } else if (vFinish > 0.5) {
        color = mix(color, vColor, 0.78);
      }
      bool chamber = (vFinish > 2.5 && vFinish < 3.5) || (vFinish > 5.5 && vFinish < 6.5);
      if (chamber) {
        vec2 d = (gl_FragCoord.xy - uHalo.xy) / uHalo.z;
        d.y *= .89;
        float halo = exp(-dot(d, d) * .024);
        vec2 dust = fract(floor(gl_FragCoord.xy) * vec2(.1031, .1477));
        float patina = fract((dust.x + dust.y) * (dust.x * dust.y + 1.0) * 41.51);
        color += uHaze * halo * (1.0 + .28 * (patina - .5) * uGrain);
      }
      float grain = chamber ? .77 : 1.0;
      vec3 quantized = floor(color * 19.0 + grain * (dither / 13.0 + sin(uTime * 1.3) * .17)) / 19.0;
      gl_FragColor = vec4(mix(color, quantized, uDither), 1.0);
    }`;

  const defaults = {
    pixels: 1, outline: 1, dither: 1, grain: 1, wobble: 1, scanlines: 1, vignette: 1,
    ambient: 1, key: 1, rim: 1, haze: 1, azimuth: 0, elevation: 0,
  };

  function renderer(canvas, settings) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return null;
    function shader(type, source) {
      const result = gl.createShader(type);
      gl.shaderSource(result, source);
      gl.compileShader(result);
      if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
      return result;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const uniforms = Object.fromEntries(['Camera', 'Pose', 'Offset', 'Resolution', 'OutlineShift', 'Nod', 'Warp', 'Ink', 'Mood', 'Light', 'Time',
      'Halo', 'Haze', 'Lighting', 'Grain', 'Dither', 'Fade']
      .map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
    const attributes = [['Position', 3, 0], ['Normal', 3, 3], ['Color', 3, 6], ['Finish', 1, 9]]
      .map(([name, size, offset]) => [gl.getAttribLocation(program, 'a' + name), size, offset]);
    function direction(light) {
      if (!settings.azimuth && !settings.elevation) return normalize(light);
      const [x, y, z] = normalize(light);
      const angle = Math.atan2(x, z) + settings.azimuth * Math.PI / 180;
      const height = Math.min(Math.PI / 2, Math.asin(y) + settings.elevation * Math.PI / 180);
      return [Math.sin(angle) * Math.cos(height), Math.sin(height), Math.cos(angle) * Math.cos(height)];
    }
    return {
      mesh(dynamic = false) {
        const buffer = gl.createBuffer();
        let size = 0;
        return {
          upload(model) {
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(model.data), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
            size = model.data.length / 10;
          },
          draw({ pose = [0, 0, 0, 0], offset = [0, 0, 0], warp = 0, nod = 0,
            mood = 0, light = [-.45, .82, .34], outline = [0, 0], ink = false } = {}) {
            gl.uniform4fv(uniforms.Pose, pose);
            gl.uniform3fv(uniforms.Offset, offset);
            gl.uniform1f(uniforms.Warp, warp * settings.wobble);
            gl.uniform1f(uniforms.Nod, nod);
            gl.uniform2fv(uniforms.OutlineShift, outline);
            gl.uniform1i(uniforms.Ink, ink);
            gl.uniform1f(uniforms.Mood, mood);
            gl.uniform3fv(uniforms.Light, direction(light));
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            for (const [index, count, byteOffset] of attributes) {
              gl.enableVertexAttribArray(index);
              gl.vertexAttribPointer(index, count, gl.FLOAT, false, 40, byteOffset * 4);
            }
            gl.drawArrays(gl.TRIANGLES, 0, size);
          },
        };
      },
      drawPieces(figures, moving = [], fade = 0) {
        if (fade === 1) return;
        gl.uniform1f(uniforms.Fade, fade);
        function paint(outline, ink) {
          figures.draw({ outline, ink });
          for (const { mesh, offset } of moving) mesh.draw({ offset, outline, ink });
        }
        const r = settings.outline;
        if (!r) return paint([0, 0], false);
        const stroke = () => {
          for (const shift of [[r, 0], [-r, 0], [0, r], [0, -r]]) paint(shift, true);
        };
        // Lay ink under the whole silhouette so the board can't cut off its
        // base. Then depth-test the recessed stroke between overlapping ranks.
        gl.disable(gl.DEPTH_TEST);
        stroke();
        gl.enable(gl.DEPTH_TEST);
        paint([0, 0], false);
        stroke();
      },
      frame(view, time, haze) {
        const { width, height } = canvas;
        gl.uniform1f(uniforms.Fade, 0);
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(uniforms.Camera, false, view.matrix);
        gl.uniform2f(uniforms.Resolution, width, height);
        gl.uniform1f(uniforms.Time, time);
        gl.uniform3fv(uniforms.Haze, tint(haze, settings.haze));
        gl.uniform3f(uniforms.Lighting, .43 * settings.ambient, .67 * settings.key, .24 * settings.rim);
        gl.uniform1f(uniforms.Grain, settings.grain);
        gl.uniform1f(uniforms.Dither, settings.dither);
        const [x, y] = view.project(skeleton.halo);
        const [, haloY, z] = skeleton.halo;
        const [edge] = view.project([1, haloY, z]);
        gl.uniform3f(uniforms.Halo, x * width / 100, (1 - y / 100) * height, Math.abs(edge - x) * width / 100);
      },
    };
  }

  function horseHead(model, rgb, facing) {
    const point = (width, height, forward) => [
      forward * .88 + width * .475 * facing, height, forward * .475 * facing - width * .88,
    ];
    const profile = [
      [-.23, .22, .16], [-.285, .48, .152], [-.248, .80, .146], [-.134, 1.064, .122],
      [.024, 1.107, .120], [.153, 1.036, .135], [.292, .880, .119], [.455, .790, .105],
      [.436, .671, .111], [.227, .624, .136], [.070, .744, .144], [.135, .479, .158], [.21, .22, .16],
    ];
    const sides = [-1, 1].map(side => profile.map(([z, y, width]) => point(side * width, y, z)));
    const faces = [[0, 1, 2, 10, 11, 12], [2, 3, 4, 5, 6, 9, 10], [6, 7, 8, 9]];
    sides.forEach((edge, side) => faces.forEach((face, index) => {
      const boundary = face.map(i => edge[i]);
      model.fan(side === 1 ? boundary : boundary.reverse(), tint(rgb, 1 - index * .055), 5);
    }));
    sides[0].forEach((a, i) => {
      const next = (i + 1) % profile.length;
      const rim = [a, sides[1][i], sides[1][next], sides[0][next]];
      model.quad(...rim.reverse(), tint(rgb, i < 3 ? .66 : .88));
    });
    for (const side of [-1, 1]) {
      const back = point(side * .095, 1.025, -.109);
      const inner = point(side * .042, 1.050, -.031);
      const front = point(side * .129, 1.033, .046);
      const tip = point(side * .116, 1.325 - side * .018, -.034);
      model.triangle(back, tip, inner, tint(rgb, .78));
      model.triangle(inner, tip, front, rgb);
      model.triangle(front, tip, back, tint(rgb, .90));
      const cheek = [[.117, .930, .113], [.150, .867, .047], [.149, .758, .110],
        [.143, .705, .210], [.128, .828, .282]].map(([width, y, z]) => point(side * width, y, z));
      model.fan(side > 0 ? cheek : [...cheek].reverse(), tint(rgb, .91), 5);
      model.box(...point(side * .145, .967, .135), .055, .042, .042, tint(rgb, .27), 1);
      model.box(...point(side * .117, .749, .385), .044, .035, .042, tint(rgb, .37), 1);
    }
  }

  function piece(type, rgb, facing) {
    const model = new Model();
    const profile = [[.23, 0], [.32, .025], [.32, .09], [.28, .15], [.23, .17]];
    if (type === 'N') {
      model.lathe([...profile, [.255, .21], [.255, .245]], rgb);
      horseHead(model, rgb, facing);
      return model;
    }
    const height = { P: .68, N: .94, B: 1.08, R: .95, Q: 1.22, K: 1.30 }[type];
    const neck = type === 'R' ? .20 : .13;
    model.lathe([...profile, [.20, .24], [neck, height * .65], [.20, height * .70], [.20, height * .76]], rgb);
    const top = height * .74;
    if (type === 'P') {
      model.lathe([[.10, top], [.16, top + .07], [.155, top + .18], [.08, top + .25]], rgb, 9);
    }
    if (type === 'R') {
      model.lathe([[.20, top], [.27, top + .07], [.27, top + .18]], rgb, 8);
      for (const [x, z] of [[.19, .11], [0, .21], [-.19, .11], [-.19, -.11], [0, -.21], [.19, -.11]]) {
        model.box(x, top + .205, z, .108, .10, .10, rgb);
      }
    }
    if (type === 'B') {
      model.lathe([[.12, top], [.19, top + .13], [.15, top + .25], [.03, top + .36]], rgb, 8);
      model.quad([-.12, top + .245, .118], [-.09, top + .28, .109], [.10, top + .14, .167],
        [.085, top + .095, .16], tint(rgb, .34), 1);
      model.lathe([[.043, top + .35], [.055, top + .39], [.025, top + .43]], rgb, 7);
    }
    if (type === 'Q') {
      model.lathe([[.15, top], [.23, top + .21], [.235, top + .26]], rgb, 10);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        model.lathe([[.044, 0], [.055, .055], [.016, .12]], rgb, 5,
          [Math.cos(angle) * .189, top + .25, Math.sin(angle) * .189]);
      }
      model.lathe([[.076, top + .25], [.087, top + .34], [.022, top + .41]], rgb, 8);
    }
    if (type === 'K') {
      model.lathe([[.14, top], [.245, top + .16], [.23, top + .28], [.12, top + .36]], rgb, 8);
      model.box(0, top + .44, 0, .092, .25, .086, rgb);
      model.box(0, top + .48, 0, .255, .080, .086, rgb);
    }
    return model;
  }

  const pieces = Object.fromEntries([...('KQRBNPkqrbnp')].map(code => [
    code, piece(code.toUpperCase(), Chess.color(code) === 'w' ? palette.light : palette.dark, Chess.color(code) === 'w' ? -1 : 1),
  ]));

  // Share one temporary drawing buffer and keep the finished icons in the menu.
  function promotionIcons() {
    const source = document.createElement('canvas');
    source.width = 32;
    source.height = 44;
    const engine = renderer(source, defaults);
    if (!engine) return {};
    const mesh = engine.mesh();
    const view = camera([-.28, 1.45, 3], [0, .68, 0], 1.28, 1.76, 0);
    const icons = {};
    for (const code of 'QRBN') {
      mesh.upload(pieces[code]);
      engine.frame(view, 0, [0, 0, 0]);
      engine.drawPieces(mesh);
      const icon = document.createElement('canvas');
      icon.width = source.width;
      icon.height = source.height;
      icon.getContext('2d').drawImage(source, 0, 0);
      icons[code] = icon;
    }
    return icons;
  }

  const world = index => [index % 8 - 3.5, 0, 3.5 - (index >> 3)];

  // Cut each silhouette and its engraved details once at sprite resolution.
  function overheadIcons() {
    const shapes = {
      P: ['M6 20V18Q9 15 9.5 12A4.5 4.5 0 1 1 14.5 12Q15 15 18 18V20Z',
        'M9 12H15M7 17.5H17'],
      R: ['M4 4H7.5V7H10V4H14V7H16.5V4H20V9L17 11V16L19 18V21H5V18L7 16V11L4 9Z',
        'M6 10H18M7 16H17M5 18.5H19'],
      N: ['M5 21V18Q11 14 11 10L6 13L3 11L4 8L8 5L8 2L12 4L15 3L18 6L20 11L19 17L20 21Z',
        'M8 7L9 6.5M4 10H5M12 4Q17 8 16 16M6 17.5H19'],
      B: ['M4 21L5 18L9 16V14Q3 10 11 5A1.8 1.8 0 1 1 13 5Q21 10 15 14V16L19 18L20 21Z',
        'M15.5 6.5L12 10.5M8 14H16M8 16H16M5 18.5H19'],
      Q: ['M6 21V18L7 16L3 6L9 11L12 3L15 11L21 6L17 16L18 18V21Z',
        'M6 14H18M7 16H17M6 18.5H18'],
      K: ['M5 21V18L7 16L4 10L6 8L10.5 9V6H8V3.5H10.5V1.5H13.5V3.5H16V6H13.5V9L18 8L20 10L17 16L19 18V21Z',
        'M12 9V13M6 14H18M7 16H17M5 18.5H19'],
    };
    const icons = {};
    for (const code of Object.keys(pieces)) {
      const white = Chess.color(code) === 'w';
      const [body, engraving] = shapes[code.toUpperCase()].map(path => new Path2D(path));
      const icon = document.createElement('canvas');
      icon.width = icon.height = 32;
      const ctx = icon.getContext('2d');
      ctx.scale(32 / 24, 32 / 24);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = '#100c0a';
      ctx.lineWidth = 3;
      ctx.stroke(body);
      if (!white) {
        ctx.strokeStyle = '#e2cba5';
        ctx.lineWidth = 1.7;
        ctx.stroke(body);
      }
      const patina = ctx.createLinearGradient(6, 8, 18, 16);
      patina.addColorStop(0, white ? '#fff5d9' : '#373132');
      patina.addColorStop(1, white ? '#dbc49d' : '#100e10');
      ctx.fillStyle = patina;
      ctx.fill(body);
      ctx.lineWidth = 1.25;
      ctx.stroke(engraving);
      icons[code] = icon;
    }
    return icons;
  }

  function overheadLayer(canvas) {
    const layer = document.createElement('canvas');
    layer.id = 'overhead-art';
    layer.setAttribute('aria-hidden', 'true');
    layer.hidden = true;
    canvas.after(layer);
    const ctx = layer.getContext('2d');
    const icons = overheadIcons();
    return function draw(project, still, moving, fade) {
      layer.hidden = !fade;
      if (!fade) return;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (layer.width !== w || layer.height !== h) {
        layer.width = w;
        layer.height = h;
        ctx.imageSmoothingEnabled = false;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = fade;
      // Project centers and local tile sizes only. Keep every sprite upright.
      function stamp({ code, offset: [x, , z], scale = 1 }) {
        const [u, v] = project([x, 0, z]);
        const [a, b] = project([x + 1, 0, z]);
        const tile = Math.hypot((a - u) * w, (b - v) * h) / 100;
        const size = Math.round(tile * .91 * scale);
        ctx.drawImage(icons[code], Math.round(u * w / 100 - size / 2), Math.round(v * h / 100 - size / 2), size, size);
      }
      still.forEach(stamp);
      moving.forEach(stamp);
    };
  }

  function pieceShadow(model, x, z, color, radius = .32) {
    const shadow = Array.from({ length: 12 }, (_, i) => {
      const angle = -i * Math.PI / 6;
      return [x + .045 + Math.cos(angle) * radius, .008, z + .063 + Math.sin(angle) * radius];
    });
    model.fan(shadow, tint(color, .55), 1);
  }

  function boardModel({ board, selected, targets, last, checked }, moving = []) {
    const model = new Model();
    const figures = new Model();
    const still = [];
    const ring = (a, y) => [
      [-a + .20, y, -a], [a - .20, y, -a], [a, y, -a + .20], [a, y, a - .20],
      [a - .20, y, a], [-a + .20, y, a], [-a, y, a - .20], [-a, y, -a + .20],
    ];
    const profile = [
      [4.16, -.76, palette.slate], [4.42, -.60, palette.slate],
      [4.42, -.50, palette.bevel], [4.42, -.46, palette.slate],
      [4.42, -.20, palette.slate], [4.22, 0, palette.bevel],
    ];
    let lower = ring(profile[0][0], profile[0][1]);
    model.fan(lower, palette.slate);
    for (const [radius, height, color] of profile.slice(1)) {
      const upper = ring(radius, height);
      model.loft([lower, upper], color, 0, false);
      lower = upper;
    }
    // Close the frame against the square grid without layering a cap below it.
    const corners = [[-4, 0, -4], [4, 0, -4], [4, 0, 4], [-4, 0, 4]];
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % corners.length];
      model.quad(lower[i * 2], corner, next, lower[i * 2 + 1], palette.trim);
      model.triangle(lower[i * 2 + 1], next, lower[(i * 2 + 2) % 8], palette.trim);
    });
    for (let index = 0; index < 64; index++) {
      const [x, , z] = world(index);
      const odd = (index % 8 + (index >> 3)) % 2;
      let rgb = odd ? palette.tileLight : palette.tileDark;
      if (last && (last.from === index || last.to === index)) rgb = odd ? [.54, .46, .34] : [.32, .26, .17];
      if (selected === index) rgb = [.64, .55, .36];
      if (checked === index) rgb = [.55, .22, .17];
      model.quad([x - .5, 0, z - .5], [x - .5, 0, z + .5],
        [x + .5, 0, z + .5], [x + .5, 0, z - .5], rgb, 4);
      if (targets.has(index)) {
        const r = board[index] ? .43 : .13;
        const ring = radius => Array.from({ length: 12 }, (_, i) => [
          x + Math.cos(i * Math.PI / 6) * radius, .012, z + Math.sin(i * Math.PI / 6) * radius,
        ]);
        const outer = ring(r);
        if (board[index]) {
          const inner = ring(r - .055);
          outer.forEach((point, i) => model.quad(point, inner[i], inner[(i + 1) % 12], outer[(i + 1) % 12], [.79, .66, .44], 1));
        } else {
          model.fan([...outer].reverse(), [.79, .66, .44], 1);
        }
      }
      if (board[index] && !moving.some(piece => piece.to === index)) {
        pieceShadow(model, x, z, rgb);
        figures.append(pieces[board[index]], x, .011, z);
        still.push({ code: board[index], offset: [x, 0, z] });
      }
    }
    return { model, figures, still };
  }

  // Chess.play has already committed the position. Temporarily draw only the
  // pieces involved in the move separately from the stationary batch.
  function moveAnimation({ from, to, castle, enPassant }, before, meshes) {
    const tracks = [];
    function add(start, end, lift) {
      const mesh = meshes[tracks.length];
      const model = pieces[before[start]];
      mesh.upload(model);
      const [x, , z] = world(start);
      const [targetX, , targetZ] = world(end);
      tracks.push({ mesh, model, code: before[start], x, z, dx: targetX - x, dz: targetZ - z, lift, to: end });
    }
    const knight = before[from].toUpperCase() === 'N';
    add(from, to, knight ? 1.58 : .19);
    const taken = enPassant ? from - from % 8 + to % 8 : to;
    if (before[taken]) add(taken, taken, 0);
    if (castle) {
      const kingSide = castle === 'king';
      // Give the king a head start so the rook clears its crown.
      add(from + (kingSide ? 3 : -4), from + (kingSide ? 1 : -1), 2.1);
    }
    const distance = Math.hypot(tracks[0].dx, tracks[0].dz);
    const duration = castle ? 540 : knight ? 455 : Math.min(460, 245 + 40 * distance);
    return { tracks, duration, stagger: castle ? .26 : 0, start: performance.now() };
  }

  function drawMovingPieces(animation, progress, shadowMesh) {
    const moving = [];
    const shadows = new Model();
    const ease = t => t * t * (3 - 2 * t);
    const { tracks, stagger } = animation;
    for (const [i, { mesh, model, code, x, z, dx, dz, lift }] of tracks.entries()) {
      let scale = 1;
      if (lift === 0) {
        // The captured piece contracts into its square ahead of the landing.
        if (progress >= .55) continue;
        scale = 1 - ease(progress / .55);
        mesh.upload({ data: model.data.map((value, i) => i % 10 < 3 ? value * scale : value) });
      }
      const t = Math.min(1, Math.max(0, (progress - i * stagger) / (1 - stagger)));
      const glide = ease(t);
      const px = x + dx * glide;
      const pz = z + dz * glide;
      const height = 4 * lift * t * (1 - t);
      moving.push({ mesh, code, offset: [px, .011 + height, pz], scale });
      const lightSquare = (Math.floor(px + 4) + Math.floor(4 - pz)) % 2;
      pieceShadow(shadows, px, pz, lightSquare ? palette.tileLight : palette.tileDark, .32 * scale / (1 + height * .32));
    }
    shadowMesh.upload(shadows);
    shadowMesh.draw();
    return moving;
  }

  const chamberFloor = -3.62;
  const skeleton = {
    root: [0, chamberFloor, -8.42],
    head: [0, 8.88, 1.63],
    halo: [0, 4.47, -8.73],
    bone: [.78, .68, .54],
    shadow: [.028, .019, .016],
    wool: [.105, .084, .080],
    hem: [.313, .239, .186],
    light: [-.48, .72, .58],
  };

  // Sweep a polygonal section perpendicular to the path through each joint.
  function tube(model, profile, color, sides, reference) {
    const rings = profile.map(([center, width, depth], i) => {
      const prev = profile[Math.max(0, i - 1)][0];
      const next = profile[Math.min(i + 1, profile.length - 1)][0];
      const tangent = normalize(subtract(next, prev));
      const across = normalize(cross(reference, tangent));
      const up = cross(across, tangent);
      return Array.from({ length: sides }, (_, section) => {
        const angle = section * 2 * Math.PI / sides;
        return center.map((value, axis) =>
          value + across[axis] * Math.cos(angle) * width + up[axis] * Math.sin(angle) * depth);
      });
    });
    model.loft(rings, color);
  }

  function crown(model) {
    const iron = [.098, .073, .059];
    const edge = [.425, .318, .201];
    const point = (angle, radius, y) => [
      Math.sin(angle) * radius, y - .14 + .365 * Math.cos(angle), Math.cos(angle) * radius * .93 - .035,
    ];
    const ring = (r, y) => Array.from({ length: 24 }, (_, i) => point(-i * Math.PI / 12, r, y));
    // The circlet dips at the back, leaving the brow visible from above the board.
    const profile = [[1.24, .755], [1.44, .755], [1.465, .80], [1.428, .84],
      [1.438, 1.01], [1.48, 1.04], [1.46, 1.09], [1.26, 1.09], [1.24, .755]];
    const bands = profile.map(([radius, y]) => ring(radius, y));
    for (let i = 1; i < bands.length; i++) {
      model.loft([bands[i - 1], bands[i]], i === 3 || i === 6 ? edge : iron, 0, false);
    }
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const front = Math.cos(angle);
      const height = i === 0 ? 1.11 : .36 + .59 * Math.max(0, front);
      const barb = [[angle - .154, 1.45], [angle, 1.57], [angle + .154, 1.45], [angle, 1.30]]
        .map(([a, r]) => point(a, r, 1.085));
      const tip = point(angle, 1.47, 1.08 + height);
      const spur = point(angle, 1.49, .54 - .07 * front);
      barb.forEach((p, j) => {
        const next = barb[(j + 1) % barb.length];
        model.triangle(p, next, tip, j === 0 ? tint(edge, .66) : iron);
        model.triangle(p, spur, next, iron);
      });
    }
    // Short horn tips sweep up beside the black iron.
    for (const side of [-1, 1]) {
      const horn = [[1.06, .57, .01, .215], [1.42, .65, -.02, .185],
        [1.63, .89, -.06, .128], [1.69, 1.23, -.02, .067], [1.60, 1.58, .05, .008]];
      tube(model, horn.map(([x, y, z, r]) => [[side * x, y, z], r, r]), tint(iron, 1.6), 6, [0, 0, 1]);
    }
  }

  function skullModel({ crowned = true, veiled = true, bone = skeleton.bone } = {}) {
    const model = new Model();
    const { shadow, wool } = skeleton;
    // The top of the veil turns with the face and overlaps the mantle.
    const veil = [[1.35, -.91], [1.27, .29], [1.19, .66], [.81, .98], [.39, 1.049]];
    if (veiled) model.loft(veil.map(([r, y]) => Array.from({ length: 16 }, (_, i) => {
      const a = i * Math.PI / 8;
      const z = r * .85 * Math.sin(a);
      return [r * Math.cos(a), y + .32 * z, z - .29];
    })), wool);

    for (const side of [-1, 1]) {
      const mirror = ([x, y, z]) => [side * x, y, z];
      const face = (points, color, finish = 0) => {
        const path = points.map(mirror);
        if (side < 0) path.reverse();
        if (path.length === 3) model.triangle(...path, color, finish);
        else if (path.length === 4) model.quad(...path, color, finish);
        else model.fan(path, color, finish);
      };

      // Model the orbital rims as openings with deep, angled inner walls.
      const socket = [[.075, -.019, 1.097], [.267, .148, 1.079], [.646, .231, .966],
        [.858, .106, .78], [.943, -.098, .708], [.792, -.363, .857],
        [.592, -.49, .98], [.286, -.41, 1.01], [.116, -.226, 1.023]];
      const inner = socket.map(([x, y, z]) => [.49 + (x - .49) * .81, -.12 + (y + .12) * .79, z - .056]);
      const recess = inner.map(([x, y, z]) => [x, y, z - .214]);
      const temple = [[0, .125, 1.05], [.22, .48, 1.06], [.65, .54, .91],
        [.927, .368, .56], [1.019, -.12, .42], [.974, -.438, .645],
        [.655, -.607, .89], [.373, -.574, .993], [.214, -.407, 1.053]];
      for (let i = 0; i < socket.length; i++) {
        const j = (i + 1) % socket.length;
        face([socket[i], inner[i], inner[j], socket[j]], tint(bone, i < 3 ? .51 : .79));
        face([inner[i], recess[i], recess[j], inner[j]], tint(shadow, 2.7), 1);
        if (j) face([socket[i], socket[j], temple[j], temple[i]], tint(bone, i === 5 ? 1.06 : .94));
      }
      face([...recess].reverse(), shadow, 1);
      face([[.352, -.138, .863], [.46, -.17, .852], [.545, -.136, .831],
        [.454, -.081, .852]], [.98, .276, .07], 2);

      const scalp = [[0, 1.19, .969], [.327, 1.17, .91], [.718, .953, .733], [.925, .818, .332]];
      for (let i = 0; i < 3; i++) face([temple[i], temple[i + 1], scalp[i + 1], scalp[i]], bone);
      face([temple[3], temple[4], [1.017, .015, -.14], scalp[3]], tint(bone, .54));
      face([scalp[0], scalp[1], scalp[2], scalp[3], [0, 1.058, .02]], tint(bone, .62));

      const bridge = [0, -.242, 1.20];
      const nose = [[0, -.266, 1.19], [.095, -.347, 1.15], [.216, -.671, 1.126],
        [.139, -.756, 1.171], [0, -.692, 1.196]];
      face([temple[0], bridge, socket[8], socket[0]], bone);
      face([bridge, nose[0], nose[1], socket[8]], tint(bone, .83));
      face([socket[8], nose[1], nose[2], temple[8]], bone);
      face([socket[0], socket[8], temple[8]], tint(bone, .71));
      face([...nose].reverse(), shadow, 1);
      const gum = [[0, -.902, 1.145], [.269, -.917, 1.102], [.48, -.884, .95], [.52, -.751, .82]];
      face([gum[0], gum[1], nose[2], nose[3], nose[4]], tint(bone, .78));
      face([gum[1], gum[2], gum[3], temple[7], temple[8], nose[2]], tint(bone, .83));
      face([temple[7], gum[3], temple[6]], tint(bone, .57));
      face([temple[6], gum[3], [.68, -.637, .33], temple[5]], tint(bone, .37));
      face([gum[2], [.49, -.97, .56], gum[3]], tint(bone, .47));
      for (let i = 0; i < 4; i++) {
        const x = .073 + i * .138;
        const z = 1.056 - x * x * .93;
        const end = [-1.22, -1.142, -1.292, -1.107][i] + side * .046 * (i % 2 ? 1 : -1);
        model.lathe([[.043, end], [.068, -1.03], [.079, -.836]],
          tint(bone, .87 - i * .066), 5, [x * side, 0, z], 1.30);
      }
    }
    if (crowned) {
      // A forked fracture cut into the lit plane of the forehead.
      const crack = [.105, .069, .046];
      const fork = [-.034, .536, 1.096];
      model.quad([-.119, 1.079, 1.045], [-.086, .516, 1.094], [.015, .53, 1.093],
        [-.048, 1.082, 1.049], crack, 1);
      model.triangle([-.095, .596, 1.097], [-.351, .107, 1.096], fork, crack, 1);
      model.triangle([-.064, .515, 1.097], [.274, .083, 1.112], [.006, .629, 1.089], crack, 1);
      model.triangle([.322, .745, 1.057], [.647, .699, .965], [.712, .759, .944], crack, 1);
      crown(model);
    }
    return model;
  }

  function robeModel() {
    const model = new Model();
    const { wool, shadow, hem } = skeleton;
    // Gather the cloth into pleats from the pooled hem up to the hood.
    const levels = [
      [.025, 4.91, 2.49, -.17], [.61, 4.29, 2.18, -.15], [3.46, 3.45, 1.63, .03],
      [5.92, 3.82, 1.63, .32], [7.16, 3.09, 1.50, .57], [7.76, 2.25, 1.32, .75],
      [8.19, 1.65, 1.10, 1.03], [9.14, 1.26, 1.02, 1.21], [9.65, 1.08, .98, 1.35],
    ];
    const rings = levels.map(([y, width, depth, z], level) =>
      Array.from({ length: 32 }, (_, i) => {
        const angle = -i * Math.PI / 16;
        const pleat = i % 2 ? .89 + .035 * Math.sin(i * 7) : 1.015;
        return [width * Math.sin(angle) * pleat, y + (level ? Math.sin(i * 8.4) * .07 : 0),
          z + depth * Math.cos(angle) * pleat];
      }));
    model.loft(rings, wool);

    for (const side of [-1, 1]) {
      // Each folded panel has a narrow lit ridge, a return and a deep shadow.
      function fold(path, tone) {
        const lines = path.map(([x, y, z, w]) => [
          [(x - w) * side, y, z - .28], [x * side, y, z],
          [(x + .064) * side, y, z - .016], [(x + w) * side, y, z - .32],
        ]);
        const colors = [tint(wool, .78), tint(hem, tone), tint(wool, 1.42)];
        for (let i = 1; i < lines.length; i++) {
          for (let j = 0; j < 3; j++) {
            const points = [lines[i - 1][j], lines[i][j], lines[i][j + 1], lines[i - 1][j + 1]];
            if (side < 0) points.reverse();
            model.quad(...points, colors[j], j === 1 ? 1 : 0);
          }
        }
      }
      fold([[.89, 9.57, 2.12, .21], [1.12, 8.97, 2.17, .28], [1.22, 7.73, 2.20, .45],
        [1.35, 6.55, 2.14, .48], [1.22, 5.04, 2.09, .48], [.41, 2.52, 1.96, .39],
        [.06, .08, 2.51, .26]], .80);
      fold([[1.06, 9.37, 1.78, .25], [1.37, 8.37, 1.75, .34], [1.89, 7.39, 1.79, .58],
        [2.18, 6.85, 1.85, .45], [1.24, 5.04, 2.14, .38], [.23, 3.56, 1.94, .22]], .69);
      fold([[2.17, 7.76, .94, .31], [2.92, 7.37, 1.59, .66], [2.28, 6.71, 1.96, .60],
        [1.55, 5.49, 2.22, .36], [.65, 4.35, 2.15, .12]], .94);
      fold([[1.51, 5.84, 1.91, .39], [1.89, 4.59, 1.70, .53], [1.54, 1.93, 1.87, .4],
        [1.78, .07, 2.24, .47]], .54);

      // Deep bell sleeves hanging from a sloped shoulder. The cuff is hollow.
      const high = side < 0;
      const wristX = high ? 4.19 : 5.08;
      const wristY = high ? 6.02 : 4.39;
      const sections = [
        [2.24, 7.47, 2.12, .85, -.63], [2.79, 7.72, 1.27, 1.17, .38],
        [3.57, 7.03, .68, 1.35, 1.34], [4.04, high ? 6.71 : 5.95, 1.60, 1.43, 2.24],
        [wristX, wristY + .73, wristY - 2.14, 1.22, 2.76],
        [wristX, wristY + .52, wristY - 1.62, 1.11, 3.16],
      ];
      const sleeve = sections.map(([x, top, low, width, z], j) =>
        Array.from({ length: 16 }, (_, i) => {
          const angle = i * Math.PI / 8;
          const t = .5 + Math.cos(angle) / 2;
          const pleat = i % 2 ? .86 : 1;
          return [x * side + Math.sin(angle) * width * pleat, low + (top - low) * t - (i % 2) * .12,
            z - (1 - t) * (j > 2 ? .67 : 0) + .17 * Math.sin(i * 3.53)];
        }));
      model.loft(sleeve, tint(wool, 1.22), 0, false);
      model.fan(sleeve[0], wool);
      const cuff = sleeve.at(-1);
      const opening = cuff.map(([x, y, z]) => [x * .94 + .06 * wristX * side,
        y * .915 + (wristY - .49) * .085, z + .044]);
      model.loft([cuff, opening], hem, 0, false);
      model.fan([...opening].reverse(), shadow, 1, [side * wristX, wristY - .38, 2.49]);
      for (const i of [0, 2, 6, 10, 14]) {
        tube(model, sleeve.slice(1).map(ring => [ring[i], .047, .04]), tint(hem, .93), 4, [1, 0, 0]);
      }
    }
    // The front of the cowl hangs in loose nested arcs below the teeth.
    for (const drop of [0, .42]) {
      const arc = [[-.97, 8.36, 2.26], [-.89, 7.19, 2.38], [-.66, 6.37, 2.26], [-.32, 5.92, 2.18],
        [.04, 5.77, 2.21], [.38, 5.95, 2.24], [.69, 6.41, 2.33], [.89, 7.19, 2.40], [.99, 8.36, 2.26]];
      const ridge = arc.map(([x, y, z]) => [x * (1 + drop * .22), y - drop, z - .12 * drop]);
      const lining = ridge.map(([x, y, z]) => [x * .85, y + .32, z - .34]);
      for (let i = 1; i < ridge.length; i++) {
        model.quad(ridge[i - 1], ridge[i], lining[i], lining[i - 1], tint(wool, .57));
      }
      tube(model, ridge.map(point => [point, .032, .042]), tint(hem, .94), 5, [0, 0, 1]);
    }
    return model;
  }

  function skeletonArms(time, anger, lean) {
    const model = new Model();
    const { bone } = skeleton;
    const phalanx = [[-.04, .66], [.095, 1.14], [.31, .72], [.74, .68], [.91, 1.05], [1.03, .63]];
    const fingertip = [[0, .74], [.22, 1.05], [.77, .56], [1, .23]];
    function boneSegment(start, end, radius, tone = 1, tip = false) {
      const delta = subtract(end, start);
      // All fingers reach forward, so the same axis keeps facets stable as they curl.
      const shape = tip ? fingertip : phalanx;
      tube(model, shape.map(([t, width]) => [start.map((v, i) => v + t * delta[i]),
        radius * width, radius * width * .92]), tint(bone, tone), 5, [1, 0, 0]);
    }

    // Raised right hand, with an arched row of knuckles over the b-file.
    const sway = time ? Math.sin(time * 1.62) : 0;
    const lift = sway * .074 + anger * .39 + lean * .21;
    const wrist = [-4.24, 6.01 + lift * .38, 3.18];
    boneSegment([-4.47, 5.73, 2.65], wrist, .245, .68);
    boneSegment([-4.13, 5.87, 2.66], [-4.06, wrist[1], 3.21], .18, .62);
    boneSegment(wrist, [-3.95, wrist[1] + .13, 3.44], .234, .8);
    for (let i = 0; i < 4; i++) {
      const x = [-4.03, -3.68, -3.31, -2.96][i] + lean * .24;
      const y = [6.24, 6.42, 6.59, 6.66][i] + lift;
      const z = 4.07 - .117 * i + lean * .14;
      const curl = anger * .30 + (time ? Math.sin(time * 2.15 - i * .83) * .047 : 0);
      const base = [-4.24 + i * .125, wrist[1] + .052 * i, 3.32 - .06 * i];
      const knuckle = [x, y, z];
      const joint = [x + .39 + i * .04, y - .34 - .025 * i - curl * .35, z + .38];
      const last = [joint[0] + .24 - i * .061 - curl, joint[1] - .32 - .036 * i - curl * .39, z + .66];
      // Even at the bottom of the idle sway, clear a king on any back rank square.
      const tip = [last[0] + .12 - i * .088 - curl, [5.42, 5.35, 5.36, 5.45][i] + .70 * lift - curl * .21, z + .86];
      boneSegment(base, knuckle, .137, .85);
      boneSegment(knuckle, joint, .135, .99);
      boneSegment(joint, last, .105, .84);
      boneSegment(last, tip, .086, .64, true);
    }
    const thumb = [-3.27 + .23 * lean, 5.94 + lift, 3.21];
    boneSegment([-4.07, wrist[1], 3.11], thumb, .164, .67);
    boneSegment(thumb, [-2.85, 5.45 + lift, 3.76], .116, .61, true);

    // Keep the other fingertips fixed against the bevel as the palm flexes.
    const press = anger * .19 - .034 * sway;
    const heel = [5.16, 4.32 + press, 3.20];
    boneSegment([4.93, 4.37, 2.58], heel, .24, .7);
    boneSegment([5.28, 4.37, 2.58], [5.37, heel[1], 3.32], .18, .67);
    boneSegment(heel, [5.08, 4.42 + press, 3.51], .275, .75);
    const tips = [[3.74, 3.676, 4.26], [4.135, 3.675, 4.76], [4.51, 3.44, 5.01], [4.95, 3.44, 5.09]];
    tips.forEach((tip, i) => {
      const base = [4.94 + .161 * i, 4.34 + press, 3.32];
      const knuckle = [4.48 + .376 * i, [4.38, 4.55, 4.51, 4.32][i] + press, 3.76 + .10 * i];
      const joint = [tip[0] + .365, knuckle[1] - .28 - i * .029, tip[2] - .47];
      const last = [tip[0] + .12, tip[1] + .28, tip[2] - .19];
      boneSegment(base, knuckle, .142, .87);
      boneSegment(knuckle, joint, .134);
      boneSegment(joint, last, .105, .85);
      boneSegment(last, tip, .086, .66, true);
    });
    const base = [4.20, 4.04 + press, 3.52];
    boneSegment(heel, base, .169, .72);
    boneSegment(base, [3.65, 3.74, 3.85], .115, .6, true);
    return model;
  }

  function haloModel() {
    const model = new Model();
    const ink = [.079, .053, .036];
    // Slightly eccentric rings and broken offsets give the halo an etched edge.
    function arc(radius, width, start, end, phase) {
      const steps = Math.ceil((end - start) * 12);
      const pair = i => {
        const t = start + (end - start) * i / steps;
        const r = radius + .031 * Math.cos(t * 5 + phase) + .018 * Math.sin(t * 9);
        return [r, r + width * (1 + .31 * Math.cos(t * 11 + phase))].map(s =>
          [s * Math.cos(t), s * Math.sin(t) * .967, -.25 * s * Math.sin(t)]);
      };
      let prev = pair(0);
      for (let i = 1; i <= steps; i++) {
        const next = pair(i);
        model.quad(...prev, next[1], next[0], ink, 1);
        prev = next;
      }
    }
    arc(3.12, .066, -.94, 4.10, 0);
    arc(3.21, .036, .24, 3.56, 1);
    arc(2.47, .091, -.97, 4.14, 2);
    arc(2.62, .045, -.52, 3.82, 3);
    arc(2.39, .04, .28, 2.92, 0);
    for (const s of [-1, 1]) {
      model.triangle([1.84 * s, 0, 0], [3.01 * s, .057, -.014], [3.91 * s, 0, 0], ink, 1);
      model.triangle([1.84 * s, 0, 0], [2.64 * s, -.064, .016], [3.91 * s, 0, 0], ink, 1);
    }
    model.triangle([-.052, 2.48, -.62], [0, 2.26, -.565], [.029, 3.29, -.823], ink, 1);
    return model;
  }

  function chamberModel() {
    const model = new Model();
    model.triangle([-1, -1, 0], [3, -1, 0], [-1, 3, 0], [0, 0, 0], 6);
    model.quad([-128, chamberFloor, 128], [128, chamberFloor, 128],
      [128, chamberFloor, -128], [-128, chamberFloor, -128], [0, 0, 0], 3);
    const stone = [.106, .082, .068];
    for (const side of [-1, 1]) {
      for (let index = 0; index < 3; index++) {
        const x = side * (7.32 + index * 3.75);
        const z = -10.85 + index * 1.8;
        model.box(x, chamberFloor + .25, z, 1.49, .44, 1.49, stone);
        model.lathe([[.70, -1], [.76, -.77], [.53, -.40], [.51, .2], [.52, 5.1], [.71, 5.35], [.72, 7.2]],
          stone, 8, [x, chamberFloor + 1.34, z]);
      }
    }
    return model;
  }

  function encounterScenery(id) {
    const model = new Model();
    if (id === 'gatekeeper') {
      const iron = [.091,.078,.062];
      const z = -12.90;
      for (let x = -5; x <= 5; x++) {
        const top = 7.56 - .069 * x * x;
        model.box(x, chamberFloor + top / 2 + .62, z, .14, top, .20, iron);
        model.triangle([x-.072,chamberFloor+.63,z+.103],[x+.072,chamberFloor+.63,z+.103],
          [x,chamberFloor+.22,z+.103], iron);
      }
      for (const height of [2.2,4.28,6.4]) {
        model.box(0,chamberFloor+height,z,10.16,.17,.22,iron);
      }
    } else if (id === 'bishop') {
      const water = [.046,.072,.057];
      const y = chamberFloor + .05;
      model.fan([[-12,y,-20],[12,y,-20],[12,y,-7],[8,y,-5.7],[2,y,-6.6],
        [-4,y,-6],[-12,y,-8]], water,8);
    }
    return model;
  }

  const presets = {
    table: [0, .49],
    side: [.98, .60],
    overhead: [0, 1.26],
  };

  function boardView(canvas, stage, onProject) {
    const settings = { ...defaults };
    const engine = renderer(canvas, settings);
    if (!engine) return null;
    const board = engine.mesh();
    const figures = engine.mesh();
    const drawOverhead = overheadLayer(canvas);
    const movingMeshes = [engine.mesh(), engine.mesh(true)];
    const movingShadows = engine.mesh(true);
    const skull = engine.mesh();
    const robe = engine.mesh();
    const halo = engine.mesh();
    const arms = engine.mesh(true);
    const room = engine.mesh();
    const enemyBody = engine.mesh();
    const enemyHead = engine.mesh();
    const scenery = engine.mesh();
    skull.upload(skullModel());
    robe.upload(robeModel());
    halo.upload(haloModel());
    room.upload(chamberModel());
    const haze = {
      warden: [.455,.336,.279],
      frail: [.225,.237,.165],
      red: [.218,.125,.125],
      gatekeeper: [.38,.24,.153],
      bishop: [.136,.232,.20],
      widow: [.15,.19,.26],
      fool: [.31,.19,.225],
    };
    let enemy = 'warden';
    let headAt;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let view;
    let yaw = presets.table[0];
    let pitch = presets.table[1];
    let targetYaw = yaw;
    let targetPitch = pitch;
    let lastWidth, lastHeight;
    let mood = 'idle';
    let lean = 0;
    let started = performance.now();
    let lastFrame = 0;
    let boardState;
    let animation;
    let still;
    let overheadMix = 0;
    let redrawIcons = false;

    function uploadBoard() {
      const meshes = boardModel(boardState, animation?.tracks);
      board.upload(meshes.model);
      figures.upload(meshes.figures);
      still = meshes.still;
      redrawIcons = true;
    }

    function updateCamera() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const sizeChanged = w !== lastWidth || h !== lastHeight;
      const moving = yaw !== targetYaw || pitch !== targetPitch;
      if (!sizeChanged && !moving && view) return;
      if (sizeChanged) {
        lastWidth = w;
        lastHeight = h;
        const scale = 1 + ((w > 700 ? 3.75 : 2.55) - 1) * settings.pixels;
        canvas.width = Math.max(1, Math.round(w / scale));
        canvas.height = Math.max(1, Math.round(h / scale));
      }
      const ease = reduced.matches ? 1 : .32;
      yaw += (targetYaw - yaw) * ease;
      pitch += (targetPitch - pitch) * ease;
      if (Math.abs(yaw - targetYaw) < .002) yaw = targetYaw;
      if (Math.abs(pitch - targetPitch) < .002) pitch = targetPitch;
      const aspect = w / Math.max(1, h);
      const overhead = Math.max(0, Math.min(1, (pitch - .49) / .77));
      const sideView = Math.abs(yaw);
      const roomHeight = 14.7 + 2.6 * overhead + .82 * sideView;
      const span = Math.max(11.90, aspect * roomHeight);
      // Pan toward the far rank as the camera rises to keep the crown in frame.
      const center = [0, 2.85 - overhead * 1.51 + .24 * sideView, -1.24 * overhead * Math.cos(yaw) ** 2];
      const radius = 20;
      const eye = [Math.sin(yaw) * Math.cos(pitch) * radius, center[1] + Math.sin(pitch) * radius,
        center[2] + Math.cos(yaw) * Math.cos(pitch) * radius];
      const perspective = .036 * (1 - overhead * .86) * (1 - Math.abs(yaw) * .32);
      view = camera(eye, center, span, span / aspect, perspective);
      redrawIcons = true;
      onProject(view.project);
    }

    function frame(now) {
      requestAnimationFrame(frame);
      const targetMix = targetPitch >= 1.1 ? 1 : 0;
      const interval = animation || overheadMix !== targetMix ? 16 : 30;
      if (!boardState || document.hidden || now - lastFrame < interval) return;
      if (overheadMix !== targetMix) {
        const step = reduced.matches ? 1 : (now - lastFrame) / 250;
        overheadMix = targetMix ? Math.min(1, overheadMix + step) : Math.max(0, overheadMix - step);
        redrawIcons = true;
      }
      lastFrame = now;
      updateCamera();
      const time = reduced.matches ? 0 : now / 1000;
      engine.frame(view, time, haze[enemy]);
      room.draw();
      if (enemy === 'gatekeeper' || enemy === 'bishop') scenery.draw();
      drawOpponent(now, time);
      const progress = animation ? Math.max(0, (now - animation.start) / animation.duration) : 1;
      if (animation && (progress >= 1 || reduced.matches)) {
        const complete = animation.complete;
        animation = null;
        uploadBoard();
        complete?.();
      }
      board.draw();
      const moving = animation ? drawMovingPieces(animation, progress, movingShadows) : [];
      const fade = overheadMix * overheadMix * (3 - 2 * overheadMix);
      engine.drawPieces(figures, moving, fade);
      if (redrawIcons || animation) {
        drawOverhead(view.project, still, moving, fade);
        redrawIcons = false;
      }
    }

    function drawOpponent(now, time) {
      const elapsed = Math.max(0, (now - started) / 1000);
      const eyes = { idle: 0, thinking: .23, anger: 1, threat: .78, defeat: 0, victory: 1 }[mood];
      const recoil = time && mood === 'anger' ? Math.sin(elapsed * 16) * Math.exp(-elapsed * 3.2) * .24 : 0;
      const anger = mood === 'anger' ? .57 + recoil : mood === 'threat' || mood === 'victory' ? .40 : 0;
      const targetLean = { idle: 0, thinking: .35, anger: .38, threat: .29, defeat: -.24, victory: .48 }[mood];
      lean += (targetLean - lean) * (reduced.matches ? 1 : .17);
      const rest = (time ? Math.sin(time * 1.25) * .062 : 0) - (mood === 'defeat' ? .24 : 0);
      const turn = (time ? Math.sin(time * .79) * .065 : 0) + recoil + (mood === 'thinking' ? -.14 : 0);
      const [x, y, z] = skeleton.root;
      const tilt = recoil * .35 + (mood === 'defeat' ? -.09 : 0);
      const nod = .045 - lean * .23 - (mood === 'defeat' ? .31 : 0);
      if (enemy !== 'warden') {
        const hover = enemy === 'widow' && time ? .18 * Math.sin(time * 1.32) : 0;
        const light = enemy === 'bishop' ? [-.57,.68,.41] : skeleton.light;
        enemyBody.draw({ offset: [x, y + hover, z], warp: .36, light });
        enemyHead.draw({
          offset: [x + headAt[0], y + headAt[1] + rest + hover, z + headAt[2] + lean * .23],
          pose: [turn, 0, 0, tilt + (enemy === 'fool' ? -.135 : 0)], nod, warp: .42, light, mood: enemy === 'red' ? Math.max(.54, eyes) : eyes,
        });
        return;
      }
      const head = [x + skeleton.head[0], y + skeleton.head[1] + rest, z + skeleton.head[2] + lean * .61];
      halo.draw({ offset: skeleton.halo });
      robe.draw({ offset: skeleton.root, warp: .32, light: skeleton.light });
      arms.upload(skeletonArms(time, anger, lean));
      arms.draw({ offset: skeleton.root, warp: .48, light: skeleton.light });
      skull.draw({ pose: [turn, 0, 0, tilt], offset: head, nod, warp: .54, mood: eyes, light: skeleton.light });
    }
    requestAnimationFrame(frame);
    return {
      get overhead() { return overheadMix >= .5; },
      tune(key, value) {
        settings[key] = value;
        if (key === 'pixels') lastWidth = undefined;
        if (key === 'scanlines' || key === 'vignette') stage.style.setProperty('--' + key, value);
      },
      opponent(id) {
        if (id === enemy) return;
        enemy = id;
        if (id === 'warden') return;
        const model = buildDescentOpponent(id, { Model, tube, tint, skullModel, skeleton });
        enemyBody.upload(model.body);
        enemyHead.upload(model.head);
        headAt = model.headAt;
        if (id === 'gatekeeper' || id === 'bishop') scenery.upload(encounterScenery(id));
      },
      update(state, previousBoard) {
        // Selection can change during the opponent's move. A different board
        // (undo, restart or setup) cancels any pending motion and completion.
        if (boardState?.board !== state.board) {
          animation = previousBoard && !reduced.matches ? moveAnimation(state.last, previousBoard, movingMeshes) : null;
        }
        boardState = state;
        uploadBoard();
      },
      afterMove(callback) {
        if (animation) animation.complete = callback;
        else callback();
      },
      mood(next) {
        mood = next;
        started = performance.now();
        stage.dataset.mood = next;
      },
      preset(name) {
        [targetYaw, targetPitch] = presets[name];
      },
      orbit(dx, dy) {
        targetYaw = Math.max(-1.1, Math.min(1.1, targetYaw - dx * .006));
        targetPitch = Math.max(.37, Math.min(1.33, targetPitch + dy * .005));
      },
    };
  }

  return { boardView, world, defaults, promotionIcons };
})();
