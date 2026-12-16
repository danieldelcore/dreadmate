'use strict';

// Local coordinates start at the floor directly behind the board. The head
// turns about its own origin, translated to headAt by the scene renderer.
function buildDescentOpponent(id, shapes) {
  const { Model, tube, tint } = shapes;
  const sides = [-1, 1];
  const shadow = [.031, .022, .026];
  const gold = [.703, .495, .223];

  function sweep(model, path, color, axis = [0, 0, 1], facets = 7) {
    tube(model, path.map(([x, y, z, width, depth = width]) => [[x, y, z], width, depth]), color, facets, axis);
  }

  // Each tier sets height, width, depth and forward offset. Staggered pleats
  // catch light along the fabric and open into individual points at the hem.
  function drape(model, tiers, color, finish = 0) {
    const rings = tiers.map(([y, width, depth, z, fringe = 0], row) =>
      Array.from({ length: 32 }, (_, i) => {
        const angle = i * Math.PI / 16 + .05 * Math.sin(row * 1.4);
        const fold = i % 2 ? .84 : 1;
        return [width * Math.cos(angle) * fold, y + fringe * (.42 + .4 * Math.sin(i * 3.6)),
          z + depth * Math.sin(angle) * fold];
      }));
    model.loft(rings, color, finish);
  }

  function gem(model, x, y, z, width, height, color) {
    model.fan([[x, y + height, z], [x - width, y, z], [x, y - height, z], [x + width, y, z]],
      color, 0, [x, y, z + width * .68]);
  }

  // Shape the palm and the four long fingers around the particular gesture.
  function hand(model, wrist, knuckles, fingertips, thumb, color) {
    const heel = knuckles.map(p => p.map((v, i) => wrist[i] * .79 + v * .21));
    const back = points => points.map(([x, y, z]) => [x, y, z - .23]);
    model.loft([[...heel, ...back(heel).reverse()], [...knuckles, ...back(knuckles).reverse()]], color);
    for (let i = 0; i < 4; i++) {
      const [joint, tip] = fingertips[i];
      sweep(model, [[...knuckles[i], .128], [...joint, .105], [...tip, .044]], color, [1, 0, 0], 6);
    }
    sweep(model, [[...wrist, .17], [...thumb[0], .143], [...thumb[1], .077]], color, [1, 0, 0]);
  }

  function fool() {
    const body = new Model();
    const head = new Model();
    const wine = [.46, .087, .106];
    const pine = [.089, .252, .23];
    const ivory = [.883, .77, .552];
    const leather = [.205, .107, .086];
    const headAt = [-.39, 8.48, 1.65];

    // A two-colour cap, with its three weighted tips curling under the bells.
    head.lathe([[.6, -1.26], [1.17, -.35], [1.21, .48], [1, .93], [.44, 1.21]],
      tint(pine, .56), 12, [0, 0, -.27], .95);
    const cap = [
      [[-.29, .34, -.33, .97], [-1.08, 1.18, -.28, .81], [-1.78, 1.36, -.22, .51],
        [-2.53, 1.11, .10, .26], [-2.87, .58, .31, .118], [-2.82, .13, .37, .035]],
      [[.23, .49, -.17, .90], [.78, 1.29, -.11, .76], [1.47, 1.80, .04, .55],
        [2.28, 1.70, .21, .29], [2.69, 1.27, .52, .17], [2.84, .68, .59, .035]],
      [[.29, .41, -.74, .61], [.33, 1.28, -.93, .55], [-.07, 1.94, -.97, .37],
        [-.63, 2.11, -.81, .19], [-.97, 1.87, -.63, .044]],
    ];
    cap.forEach((horn, i) => {
      sweep(head, horn, [wine, pine, tint(wine, .84)][i], [0, 0, 1], 10);
      const [x, y, z] = horn.at(-1);
      head.lathe([[.095, -.33], [.183, -.19], [.154, -.06], [.052, .018]], gold, 8, [x, y, z]);
      head.box(x, y - .24, z + .14, .042, .116, .048, shadow);
    });

    // The grin and cheek planes wrap around the pointed carnival mask.
    const face = [[0, -1.25, .76], [.48, -.96, .71], [.84, -.39, .63], [1.04, .29, .48],
      [.69, .69, .67], [0, .86, .76]];
    for (const side of sides) {
      const reflect = points => points.map(([x, y, z]) => [side * x, y, z]);
      const plane = (points, color, finish = 1) => head.fan(reflect(points), color, finish);
      const border = reflect(face);
      head.fan(side < 0 ? border.reverse() : border, side < 0 ? ivory : tint(ivory, .77), 0, [side * .31, -.12, 1.06]);
      plane([[.08, .14, 1.08], [.43, .45, .97], [.85, .30, .72],
        [.54, -.05, .986], [.27, -.1, 1.09]], shadow);
      plane([[.42, .36, 1.02], [.54, .71, .853], [.63, .36, .907]], wine);
      plane([[.29, -.023, 1.09], [.48, -.4, 1.05], [.56, .015, 1.01]], wine);
      plane([[.27, .111, 1.14], [.49, .19, 1.05], [.411, .098, 1.055]], [.97, .76, .19]);
      plane([[0, -.611, 1.101], [.29, -.57, 1.068], [.78, -.245, .818], [.55, -.711, .933],
        [.28, -.876, .98], [0, -.91, 1.04]], shadow);
      for (let i = 0; i < 4; i++) {
        const x = .016 + i * .143;
        const y = -.686 + .66 * x * x;
        const z = 1.124 - .54 * x * x;
        plane([[x, y, z], [x + .115, y + .11 * x, z - x * .12],
          [x + .11, y - .083 + .103 * x, z - x * .12], [x, y - .095, z]], ivory);
      }
      const nose = [[0, .32, 1.055], [.183, -.20, 1.078], [0, -.53, 1.55]].map(([x,y,z]) => [side*x,y,z]);
      head.triangle(...nose, tint(ivory, side === 1 ? .67 : 1.06));
      sweep(head, reflect([[.05,.835,.822],[.55,.789,.784],[1.15,.38,.42]]).map(p => [...p,.091]), gold);
    }
    gem(head, 0, .72, .913, .20, .32, gold);
    gem(head, 0, .72, 1.026, .093, .18, wine);

    drape(body, [[.075,3.75,1.61,-.49,.65],[4.88,2.05,1.47,.11],[6.79,2.62,1.35,.62],
      [7.54,1.42,1.17,.85]], tint(pine, .68));
    // Alternating diamonds on the doublet meet at a raised centre seam.
    for (const side of sides) {
      const color = side < 0 ? wine : pine;
      const chest = (x, y) => [side * x, y, 2.123 - .16 * x * x - (6.4 - y) * .19];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 2; col++) {
          const x = col * .89 + .44 * (1 + row % 2);
          const y = 6.58 - row * .55;
          const shape = [chest(x, y + .55), chest(x - .445, y), chest(x, y - .55), chest(x + .445, y)];
          body.fan(side > 0 ? shape : shape.reverse(), row % 2 ? tint(color, .46) : color);
        }
      }
      sweep(body, [[side * 1.89,6.7,.61,.91],[side * 2.58,6.45,1.06,1.01],
        [side * 3.28,5.28,1.77,.815],[side * 3.43,4.95,2.08,.52]], color, [0,0,1], 10);
      for (let i = 0; i < 4; i++) {
        const dx = .38 * i;
        sweep(body, [[side*(1.81+dx),7.06-dx*.62,1.27,.093],
          [side*(1.95+dx),6.75-dx*.61,1.81+dx*.24,.151],[side*(2.28+dx),6.02-dx*.62,2.07+dx*.23,.035]],
          tint(gold, .68));
      }
    }
    for (let i = 0; i < 5; i++) gem(body, 0, 6.51 - .54 * i, 2.21 - .102 * i, .092, .123, gold);
    // Radially folded linen ruff.
    const ruff = (radius, y, amplitude) => Array.from({length: 48}, (_, i) => {
      const angle = i * Math.PI / 24;
      return [Math.cos(angle) * radius - .231, y + .13 * Math.cos(angle) + (i % 2) * amplitude,
        Math.sin(angle) * radius * .73 + 1.03];
    });
    body.loft([ruff(1.34,6.67,.08),ruff(2.16,6.92,.33),ruff(2.21,7.13,.37),ruff(1.13,7.43,.06)], tint(ivory,.77));

    // One palm props up his cheek. The other beckons over the far rank.
    sweep(body, [[-3.41,4.91,2.02,.57],[-3.11,5.54,2.43,.61],[-2.48,6.71,2.69,.34]], leather);
    sweep(body, [[-2.79,6.14,2.58,.55],[-2.42,6.72,2.68,.59],[-2.36,6.81,2.71,.39]], gold);
    hand(body, [-2.44,6.64,2.81], [[-2.24,7.29,2.7],[-1.96,7.37,2.79],[-1.71,7.34,2.86],[-1.47,7.26,2.94]],
      [[[-2.11,7.71,2.73],[-1.89,7.96,2.68]], [[-1.88,7.94,2.76],[-1.64,8.53,2.65]],
       [[-1.53,7.82,2.88],[-1.26,8.19,2.78]], [[-1.18,7.54,2.97],[-.95,7.67,2.87]]],
      [[-1.83,6.97,2.96],[-1.23,7.06,2.81]], tint(ivory,.89));
    sweep(body, [[3.43,4.98,2.06,.545],[3.52,5.24,2.76,.49],[3.44,5.51,3.33,.36]], leather, [1,0,0]);
    sweep(body, [[3.47,5.38,2.94,.48],[3.38,5.56,3.44,.61]], gold, [1,0,0]);
    hand(body, [3.45,5.53,3.28], [[3.51,5.91,3.94],[3.24,5.88,4.08],[2.98,5.87,4.13],[2.72,5.86,4.12]],
      [[[3.34,6.16,4.38],[3.15,6.34,4.43]], [[3,6.24,4.47],[2.75,6.38,4.45]],
       [[2.69,6.11,4.55],[2.41,6.38,4.46]], [[2.28,5.98,4.43],[2.01,6.31,4.36]]],
      [[3.63,5.94,3.62],[3.91,6.32,3.69]], tint(ivory,.9));
    return { body, head, headAt };
  }

  function bishop() {
    const body = new Model();
    const head = new Model();
    const headAt = [0, 8.23, 1.63];
    const verdigris = [.172, .284, .217];
    const brass = [.457, .373, .193];
    const robe = [.08, .114, .115];
    const ash = [.504, .547, .444];
    const glint = [.46, .851, .69];

    // The mitre rises from the rim over an empty, deeply shadowed cowl.
    head.lathe([[1.24,-1.26],[1.29,-.87],[1.19,.16],[.93,.7],[.42,1.04]], robe,12,[0,0,-.24],.85);
    head.fan([[-.97,.08,.91],[-.58,.52,1.09],[0,.74,1.12],[.58,.52,1.09],[.97,.08,.91],
      [.77,-.84,1.02],[0,-1.64,1.14],[-.77,-.84,1.02]], [.009,.016,.016],1,[0,-.32,.78]);
    for (const s of sides) {
      const rim = [[0,.68,1.13,.20],[.52,.47,1.17,.22],[1.04,-.05,1.04,.21],
        [1.16,-.87,1.04,.26],[1.46,-1.78,.74,.15]].map(([x,y,z,r])=>[s*x,y,z,r]);
      sweep(head, rim, tint(robe, 1.74));
      const side = points => points.map(([x,y,z])=>[s*x,y,z]);
      const fin = side([[.073,.76,1.16],[1.10,.26,.57],[1.46,1.48,.37],[.81,2.33,.42],[.218,2.77,.62]]);
      const back = fin.map(([x,y,z]) => [x*.94,y+.014,-z-.02]);
      head.fan(s > 0 ? fin : [...fin].reverse(), brass,0,[.71*s,1.47,1.06]);
      head.fan(s < 0 ? back : [...back].reverse(), tint(brass,.63));
      fin.forEach((p,i) => {
        const j = (i+1)%fin.length;
        head.quad(p, back[i], back[j], fin[j], i === 4 ? shadow : verdigris);
      });
      sweep(head, fin.slice(0,4).map(p=>[...p,.063]), tint(gold,.78));
      sweep(head, [fin[0],fin[4]].map(p=>[...p,.052]), tint(gold,.76));
      gem(head, .70*s,1.45,1.066,.27,.65,tint(verdigris,.71));
      gem(head, .70*s,1.45,1.235,.095,.24,gold);
      for (let i=0; i<3; i++) {
        const x = 1.04 + i*.136;
        sweep(head,[[s*x,.31,.78,.053],[s*(x+.14),-1.23-.32*i,.86,.035],
          [s*(x+.27),-1.55-.368*i,.94,.015]],tint(brass,.78));
      }
      head.box(.342*s,-.075,1.06,.103,.054,.029, tint(glint,.78),1);
    }
    gem(head,0,.58,1.335,.165,.295,gold);
    gem(head,0,.57,1.43,.083,.16,glint);
    drape(body,[[.028,4.93,2.10,-.27,.28],[3.65,3.25,1.54,.22],[6.28,3.06,1.52,.49],
      [7.24,2.39,1.47,.84],[7.88,1.29,1.03,.97]],robe);
    drape(body,[[4.76,4.10,1.93,.48,1.63],[6.41,3.89,1.76,.52],[7.07,3.26,1.57,.6],
      [7.72,1.74,1.15,.89],[8.38,1.17,.93,.98]],tint(verdigris,.71));
    for (const s of sides) {
      // Embroidered bands overlap on the chest and continue into long stoles.
      const path = [[1.15,8.08,1.23],[2.09,7.28,1.63],[2.57,6.82,1.99],
        [1.38,6.26,2.57],[.53,5.68,2.74],[.47,3.65,2.38],[.83,.76,2.23]];
      const rows = path.map(([x,y,z]) => [[s*(x-.38),y-.084,z],[s*x,y,z+.085],[s*(x+.38),y+.084,z]]);
      for (let i=1; i<rows.length; i++) {
        const [a,b,c] = rows[i-1], [d,e,f] = rows[i];
        body.quad(a,b,e,d,tint(brass,.64));
        body.quad(b,c,f,e,tint(verdigris,.95));
      }
      for (const column of [0,2]) sweep(body, rows.map(row=>[...row[column],.043]), brass);
      for (let i=0; i<6; i++) {
        const x = 1.32+i*.315;
        const length = .40 + (i*3%5)*.16;
        sweep(body,[[x*s,6.53,2.35,.083],[s*(x+.08),6.28-length,2.41,.036],
          [s*(x+.14),5.79-length,2.51,.015]], tint(brass,.77));
      }
    }
    for (const drop of [0,.28,.68]) {
      sweep(body,[[-1.77,7.2,2.14,.046],[-1.12,6.65-drop*.52,2.66,.042],
        [-.46,6.38-drop,2.86,.043],[.06,6.28-drop,2.91,.041],[.84,6.49-drop*.76,2.84,.046],
        [1.86,7.21,2.18,.047]],tint(gold,.82));
    }
    gem(body,.064,5.41,2.98,.24,.43,brass);
    gem(body,.064,5.41,3.14,.12,.24,glint);

    // Left sleeve hangs open above the pieces. The other holds a corroded crozier.
    for (const s of sides) {
      const staff = s > 0;
      const endX = staff ? 4.04 : -3.42;
      const high = staff ? 6.55 : 5.71;
      sweep(body,[[2.34*s,6.42,.42,1.23],[3.05*s,5.93,1.02,1.38],
        [4.06*s,4.34,1.58,1.31],[endX,high-.62,2.43,1.01],[endX,high-.22,2.94,.79]],
        tint(robe,1.56), [1,0,0], 10);
      sweep(body,[[endX,high-.38,2.74,.921],[endX,high-.22,2.98,.89]],brass,[1,0,0],10);
      sweep(body,[[endX,high-.21,2.94,.77],[endX,high-.19,3.02,.83]],shadow,[1,0,0],10);
      for (let i=0; i<6; i++) {
        const x = endX+s*(.71-i*.24);
        sweep(body, [[x,high-.51,2.86,.139],[x+.08,high-1.19,2.91,.145],
          [x+s*.26,high-1.75-(i%3)*.45,2.65,.019]],i%2 ? verdigris : robe);
      }
    }
    sweep(body,[[-3.46,5.5,2.83,.31],[-3.18,5.84,3.26,.24],[-2.81,5.93,3.45,.24]],ash,[1,0,0]);
    hand(body,[-2.96,5.86,3.29],[[-3.11,5.93,3.87],[-2.83,6.07,3.84],[-2.53,6.11,3.82],[-2.27,6.09,3.73]],
      [[[-2.95,5.58,4.15],[-2.82,5.31,4.12]],[[-2.63,5.68,4.26],[-2.51,5.32,4.27]],
       [[-2.32,5.69,4.11],[-2.16,5.24,4.05]],[[-1.97,5.74,3.98],[-1.92,5.36,3.98]]],
      [[-2.36,5.86,3.33],[-2.03,5.61,3.47]],ash);
    const staffX = 4.59;
    body.lathe([[.21,0],[.16,.57],[.104,6.91],[.20,7.04],[.19,7.25],[.115,7.33],[.141,8.66]],
      tint(brass,.92),9,[staffX,0,3.41]);
    const spiral = Array.from({length:31},(_,i)=>{
      const angle = i*.275-.50;
      const r = 1.212-i*.028;
      return [3.57+r*Math.cos(angle),9.02+r*Math.sin(angle),3.41,.155-.002*i];
    });
    sweep(body,spiral,brass);
    gem(body,3.57,9.12,3.56,.13,.43,glint);
    for (let i=0; i<4; i++) {
      const x = 2.86+i*.39;
      const y = 8.38-.56*Math.cos(i*2);
      const span = [[x,8.56,3.4,.07],[x+.12,y-.56,3.46,.036],[x+.16,y-.74,3.43,.012]];
      sweep(body,span,verdigris);
    }
    sweep(body,[[4.01,6.23,2.78,.31],[4.26,6.41,3.37,.34],[4.57,6.38,3.49,.24]],ash);
    for (let i=0; i<4; i++) {
      const y = 6.68-i*.213;
      sweep(body,[[4.23,y,3.47,.127],[4.54,y+.04,3.67,.119],[4.79,y,3.58,.103],[4.84,y-.04,3.37,.066]],ash,[0,1,0]);
    }
    return {body,head,headAt};
  }

  function widow() {
    const body = new Model();
    const head = new Model();
    const headAt = [.08, 8.74, 1.75];
    const linen = [.635, .674, .728];
    const white = [.907, .938, .971];
    const lace = [.401, .448, .546];
    const blue = [.221, .270, .365];

    // The pale death mask has a sharp chin, sunken sockets and tear stains.
    const contour = [[0,1.16,.76],[.56,.96,.67],[.87,.56,.49],[.88,.03,.45],
      [.76,-.51,.59],[.43,-.96,.78],[0,-1.18,.84]];
    head.lathe([[.54,-.96],[1.02,-.16],[.95,.69],[.71,1.08],[.39,1.21]],lace,12,[0,0,-.12],.82);
    for (const s of sides) {
      const mirror = ([x,y,z]) => [s*x,y,z];
      const facet = (points, color, finish = 0) => {
        const path = points.map(mirror);
        head.fan(s > 0 ? path.reverse() : path, color, finish);
      };
      const orbit = [[.078,.19,1.062],[.27,.32,1.07],[.65,.26,.908],[.79,.085,.778],
        [.62,-.16,.927],[.32,-.247,1.04],[.118,-.075,1.102]];
      const brow = [contour[0],contour[1],contour[2],contour[3],contour[4],[.23,-.54,1.034],[0,-.413,1.149]];
      for (let i=0; i<6; i++) {
        facet([orbit[i],brow[i],brow[i+1],orbit[i+1]], i === 4 ? linen : white);
      }
      facet(orbit,blue,1);
      facet([[.142,.127,1.102],[.33,.217,1.112],[.664,.135,.96],[.60,-.066,.999],
        [.37,-.147,1.09],[.2,-.046,1.136]],shadow,1);
      facet([[.426,.107,1.132],[.502,.022,1.137],[.419,-.075,1.138],[.343,.018,1.143]],white,1);
      facet([[.396,-.17,1.066],[.556,-.107,1.021],[.451,-.64,.983]],blue,1);
      facet([orbit[0],orbit[6],brow[6],[0,.22,1.162]],linen);
      facet([orbit[0],[0,.22,1.162],contour[0]],white);
      facet([[0,.165,1.138],[.13,-.354,1.104],[0,-.382,1.307]],white);
      facet([[0,-.382,1.307],[.13,-.354,1.104],[0,-.48,1.133]],blue);
      facet([brow[6],brow[5],brow[4],contour[5],contour[6],[0,-.8,1.04]],linen);
      facet([[0,-.546,1.142],[.173,-.61,1.092],[.249,-.799,1.016],[0,-.713,1.107]],shadow,1);
      facet([[0,-.714,1.1],[.207,-.792,1.015],[0,-.835,1.082]],blue);
      // Long silver locks curve toward the chest on either side of the face.
      for (let i=0; i<4; i++) {
        const u = i*.18;
        const lock = [[.05,1.24,.80],[.65+u*.31,1.01,1.005-u*.29],[.93+u,.32,.811-u*.23],
          [1.01+u,-.64,.867-u*.23],[.82+u*1.4,-1.66,1.32-u*.57],
          [1.15+u*1.3,-2.49-u,1.10-u*.42],[.95+u*1.36,-3.19+.58*Math.sin(8*u),1.32-u*.61]];
        sweep(head,lock.map(([x,y,z],j)=>[s*x,y,z,[.18,.265,.236,.16,.125,.08,.008][j]]),
          i%2 ? linen : white);
      }
    }
    gem(head,0,.80,1.055,.161,.232,blue);
    // A gathered wimple runs over the hair and into a translucent train.
    const veil = [[1.35,.72,-.2,1.07,.19],[1.03,1.22,-.25,1.36,.12],[.34,1.49,-.19,1.13,.08],
      [-1.3,1.77,-.21,.98,.04],[-2.51,2.44,-.64,1.16,.02],[-4.59,3.81,-1.05,1.44,.94]];
    const panels = veil.map(([y,r,z,w,fray])=>Array.from({length:31},(_,i)=>{
      const a = -.16 + i * (Math.PI + .32) / 30;
      const crease = i%2 ? .92 : 1;
      return [r*Math.cos(a)*crease, y + fray*Math.sin(i*5), z - w*Math.sin(a)*crease];
    }));
    // Keep the front of the veil open around the face and neckline.
    for (let row = 1; row < panels.length; row++) {
      const above = panels[row - 1];
      const below = panels[row];
      for (let i = 1; i < below.length; i++) {
        head.quad(above[i - 1], below[i - 1], below[i], above[i], linen, 7);
      }
    }
    head.lathe([[1.19,.83],[1.12,1.15],[.70,1.37],[.24,1.48]],white,12,[0,0,-.07],.86);

    drape(body,[[.72,2.65,1.81,-.47,1.93],[3.48,2.22,1.62,-.09,.68],[5.26,1.21,1.22,.32],
      [6.07,1.62,1.35,.50],[7.08,2.24,1.16,.73],[7.51,1.82,.96,.89],[7.81,.69,.63,1.11]],lace);
    sweep(body,[[0,7.09,.91,.77],[0,7.71,1.25,.52],[.06,8.64,1.54,.68]],linen);
    for (const s of sides) {
      // The overlapping pleats form a pointed bodice, with wisps trailing below.
      for (let i=0; i<6; i++) {
        const u = i/5;
        const edge = [[2.05-u*.96,7.27+u*.17,1.19+u*.38,.29],
          [1.59-u*.78,6.91+u*.08,1.71+u*.35,.326],[.84-u*.72,5.56+u*.97,1.74+u*.63,.24],
          [.91-u*.84,4.84+u*.31,1.52+u*.45,.18],[1.88-u*1.72,3.31,1.74+u*.25,.32],
          [2.72-u*2.56,.65+Math.sin(i*4)*.64,1.31+u*.50,.012]];
        sweep(body, edge.map(([x,y,z,w])=>[s*x,y,z,w,w*.68]), i%2 ? linen : tint(white,.87));
      }
      sweep(body, [[1.42*s,7.57,1.38,.083],[.84*s,7.04,2.06,.089],[.02*s,6.59,2.59,.086]],blue);
      const raised = s<0;
      const wrist = raised ? [-3.35,6.09,3.21] : [4.32,5.09,3.19];
      const elbow = raised ? [-3.66,5.3,1.39] : [3.49,5.66,1.37];
      sweep(body, [[s*1.65,7.14,.91,.62],[s*2.41,6.82,1.2,.58],[...elbow,.37],
        [(elbow[0]+wrist[0])*.5,(elbow[1]+wrist[1])*.5,2.42,.301],[...wrist,.204]],white,[0,1,0],10);
      // Soft hanging sleeves taper into individually torn strips.
      for (let i=0; i<6; i++) {
        const t = i/5;
        const x = elbow[0] + (wrist[0]-elbow[0])*t;
        const y = elbow[1] + (wrist[1]-elbow[1])*t;
        const z = elbow[2] + (wrist[2]-elbow[2])*t;
        const half = .317;
        body.fan([[x-s*half,y,z-.32],[x+s*half,y+.14,z+.19],[x+s*.51,y-.92,z+.38],
          [x+s*(.64+Math.sin(i))*.81,y-2.84+.68*Math.cos(7*i),z-.18],[x-s*.43,y-1.73,z-.41]],
          i%2 ? linen : lace,7,[x+s*.18,y-.78,z+.16]);
      }
    }
    gem(body,0,6.36,2.67,.266,.536,blue);
    gem(body,0,6.37,2.829,.116,.301,white);
    hand(body,[-3.35,6.09,3.21],[[-3.12,6.37,3.87],[-2.81,6.48,3.86],[-2.52,6.54,3.83],[-2.24,6.56,3.81]],
      [[[-2.87,6.09,4.21],[-2.72,5.73,4.24]],[[-2.49,6.08,4.22],[-2.37,5.64,4.28]],
       [[-2.14,6.21,4.19],[-1.96,5.66,4.26]],[[-1.68,6.41,4.045],[-1.26,6.09,4.14]]],
      [[-2.91,6.09,3.56],[-2.47,5.85,3.62]],white);
    hand(body,[4.32,5.09,3.19],[[3.70,4.97,3.56],[4.03,4.86,3.76],[4.31,4.75,3.91],[4.56,4.62,3.99]],
      [[[3.32,4.73,3.81],[3.19,4.36,3.93]],[[3.77,4.54,4.04],[3.66,4.07,4.16]],
       [[4.13,4.39,4.31],[4.12,3.92,4.49]],[[4.55,4.25,4.43],[4.57,3.85,4.60]]],
      [[3.65,4.96,3.21],[3.29,4.68,3.35]],white);
    return { body, head, headAt };
  }

  function createGatekeeper({ Model, tube, tint, skullModel, skeleton }) {
    const body = new Model();
    const bone = tint(skeleton.bone, .91);
    const head = skullModel({ crowned: false, veiled: false, bone });
    const headAt = [0, 8.96, 1.61];
    const iron = [.294, .288, .308];
    const steel = [.452, .433, .417];
    const mail = [.123, .103, .101];
    const brass = [.578, .385, .184];
    const gold = [.826, .626, .334];
    const mantle = [.387, .071, .070];

    // Sections follow each bend. Narrow, raised rims catch the chamber light.
    function plate(model, path, color, sides = 12, axis = [1, 0, 0]) {
      tube(model, path.map(([x, y, z, r, depth = r]) => [[x, y, z], r, depth]), color, sides, axis);
    }
    function stud(model, x, y, z, r, color = brass) {
      model.lathe([[.68 * r, -r], [r, 0], [.55 * r, r]], color, 6, [x, y, z]);
    }

    // The helmet's brow rises over the eyes and flares out at the sides.
    const helm = [[1.39, .03, .43], [1.42, .10, .43], [1.32, .17, .39],
      [1.27, .51, .29], [1.16, .91, .18], [.96, 1.22, .09], [.61, 1.45, .04], [.24, 1.54, .01]];
    const courses = helm.map(([radius, height, slope]) =>
      Array.from({ length: 16 }, (_, i) => {
        const angle = i * Math.PI / 8;
        const front = Math.sin(angle);
        return [Math.cos(angle) * radius, height + slope * front + .15 * front ** 4,
          radius * front * 1.09 - .13];
      }));
    head.fan(courses[0], mail);
    head.fan([...courses.at(-1)].reverse(), steel);
    for (let i = 1; i < courses.length; i++) {
      head.loft([courses[i - 1], courses[i]], i === 1 ? brass : i === 2 ? steel : iron, 0, false);
    }
    const comb = courses.slice(1).map(ring => [...ring[4], .079, .12]);
    comb.push([0, 1.566, -.10, .07, .12], [0, 1.31, -.97, .062, .12]);
    plate(head, comb, tint(brass, .88), 6);
    head.lathe([[.94, -1.37], [1.13, -.62], [1.18, .25], [.84, .72]], mail, 14, [0, 0, -.29], .81);
    for (const side of [-1, 1]) {
      for (const index of [1, 2, 3]) {
        const [x, y, z] = courses[3][index];
        stud(head, x * side, y, z + .02, .069);
      }
      const guard = [[.991, .28, .81], [1.29, .21, .31], [1.29, -.66, .20],
        [.89, -1.38, .48], [.79, -1.08, .86], [1.01, -.41, .89]].map(([x, y, z]) => [side * x, y, z]);
      head.fan(side > 0 ? [...guard].reverse() : guard, iron, 0, [1.18 * side, -.54, .793]);
      stud(head, 1.14 * side, .002, .822, .122, brass);
      plate(head, guard.slice(3).map(p => [...p, .041]), steel, 5, [1, 0, 0]);
    }

    // A heavy, pleated cape drops from the shoulders and pools behind the feet.
    const folds = [[.03, 5.77, -.48, 1.98], [1.77, 5.01, -.49, 1.77],
      [5.33, 4.28, -.22, 1.31], [7.32, 3.27, .05, 1.11], [7.90, 1.59, .09, .95]];
    body.loft(folds.map(([y, width, z, depth], level) => Array.from({ length: 36 }, (_, i) => {
      const angle = i * Math.PI / 18;
      const fold = i % 2 ? .872 : 1;
      return [Math.cos(angle) * width * fold, y + (level ? 0 : .09 * (i % 4)), z + depth * Math.sin(angle) * fold];
    })), tint(mantle, .64));

    body.lathe([[1.52, 3.05], [1.86, 4.04], [1.93, 5.41], [2.53, 6.17],
      [2.38, 7.09], [1.76, 7.60], [1.18, 7.89]], iron, 16, [0, 0, .68], .59);
    // Layered fauld with a leather belt around the waist.
    for (let i = 0; i < 4; i++) {
      const r = 2.11 - .093 * i;
      body.lathe([[r, 0], [r, .081], [r - .148, .40]], i === 2 ? mail : iron,
        14, [0, 3.45 + i * .381, .68], .63);
    }
    body.lathe([[1.46, 7.12], [1.67, 7.65], [1.34, 8.01], [1.11, 8.34]], mail, 12, [0, 0, .92], .81);
    // Tabard with the key to the iron gate.
    const tabard = [[2.12, 1.04, 2.02], [4.41, 1.13, 2.13], [6.32, 1.32, 2.39], [7.20, 1.42, 2.18]]
      .map(([y, width, z], row) => Array.from({ length: 9 }, (_, i) =>
        [(i - 4) * width / 4, y + (row === 0 ? .13 * (i % 3) : 0), z - (i % 2) * .075 - .016 * (i - 4) ** 2]));
    tabard.slice(1).forEach((line, j) => {
      for (let i = 1; i < line.length; i++) {
        body.quad(tabard[j][i - 1], tabard[j][i], line[i], line[i - 1],
          i === 1 || i === 8 ? tint(mantle, .62) : mantle);
      }
    });
    const key = Array.from({ length: 9 }, (_, i) =>
      [.38 * Math.cos(i * Math.PI / 4), 6.04 + .38 * Math.sin(i * Math.PI / 4), 2.45, .106]);
    plate(body, key, gold, 6, [0, 0, 1]);
    body.box(0, 5.03, 2.39, .163, 1.29, .12, brass, 1);
    body.box(.179, 4.54, 2.40, .42, .193, .124, brass, 1);
    body.box(.139, 4.88, 2.40, .304, .124, .124, brass, 1);

    for (const side of [-1, 1]) {
      const x = n => side * n;
      const raised = side < 0;
      const shoulder = x(2.59);
      const elbow = x(3.89);
      const wrist = x(raised ? 4.37 : 5.04);
      const y = raised ? 5.29 : 4.33;
      const z = raised ? 3.07 : 3.39;

      // Greaves below the tabard.
      plate(body, [[x(.99), 3.92, .60, .78], [x(1.35), 2.09, 1.04, .58],
        [x(1.53), .52, .67, .39]], iron);
      body.lathe([[.38, 0], [.61, .14], [.49, .41], [.34, .57]], mail, 9, [x(1.56), .01, 1.09], 1.49);

      const arm = [[x(2.38), 7.20, .58, .90], [x(3.36), 6.40, .98, .71],
        [elbow, 5.11, 1.41, .62], [wrist, y, z, .42]];
      plate(body, arm, mail);
      // Overlapping rounded steel pauldrons rolled along their lower edges.
      for (let i = 0; i < 3; i++) {
        const radius = 1.49 - i * .151;
        const center = [shoulder + x(i * .33), 6.58 - .391 * i, .75 + .20 * i];
        const dome = i ? [[radius * .83, .52]] : [[1.35, .71], [1.09, 1.10], [.74, 1.35], [.32, 1.46]];
        body.lathe([[radius, .04], [radius * .98, .25], ...dome], iron, 14, center, .97);
        body.lathe([[radius, -.038], [radius + .04, .02], [radius + .018, .106]], i ? steel : brass,
          14, center, .97);
        if (!i) {
          for (const dx of [-.72, -.34, .08, .52, .86]) {
            stud(body, shoulder + x(dx * radius), 6.88, .75 + radius * Math.sqrt(1 - dx * dx) * .94, .074);
          }
        }
      }

      // A deep swathe of cloth between the bronze cloak clasps.
      const clasp = [x(1.59), 7.17, 2.11];
      plate(body, [[x(1.34), 7.32, .67, .67], [x(1.46), 7.56, 1.38, .54],
        [...clasp, .43], [x(.81), 6.94, 2.34, .28], [x(-.03), 6.86, 2.43, .24]], mantle, 9, [0, 1, 0]);
      plate(body, [[...clasp, .305], [clasp[0], clasp[1], 2.54, .341], [clasp[0], clasp[1], 2.62, .289]], brass);
      stud(body, x(1.59), 7.17, 2.64, .156, gold);

      // Articulated vambrace and flared gauntlet cuff follow the forearm.
      const section = (t, r) => [elbow + (wrist - elbow) * t, 5.11 + (y - 5.11) * t, 1.41 + (z - 1.41) * t, r];
      plate(body, [section(-.22,.48), section(.01,.77), section(.18,.73), section(.26,.62)], iron);
      plate(body, [section(.18,.68), section(.24,.69), section(.53,.54), section(.91,.44)], steel);
      plate(body, [section(.55,.50), section(.62,.69), section(.95,.49), section(1.02,.44)], iron);
      plate(body, [section(.61,.696), section(.68,.664)], brass);
      const inward = raised ? .63 : .20;
      plate(body, [[wrist, y, z, .47, .32], [wrist - x(inward * .72), y + .11, z + .39, .61, .32],
        [wrist - x(inward), y + .04, z + .63, .59, .23]], iron);
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * .298;
        const jointX = wrist + x(spread - inward);
        const jointY = y + .035 - spread * .15;
        const jointZ = z + .585 + spread * .27;
        const finger = (dx, dy, dz, r) => [jointX - x(dx), jointY + dy, jointZ + dz, r];
        plate(body, [finger(0,0,0,.155), finger(.063,.008,.13,.161), finger(.19,-.21,.39,.119)], steel, 7);
        plate(body, [finger(.19,-.19,.37,.129), finger(.22,-.26,.44,.133),
          finger(.27,-.55,.53,.096), finger(.29,-.69,.49,.057)], iron, 7);
      }
      plate(body, [[wrist - x(.36), y, z, .19], [wrist - x(.70), y - .19, z + .23, .173],
        [wrist - x(.94), y - .44, z + .63, .103]], steel, 7);
    }
    return { body, head, headAt };
  }

  function createSkeleton({ Model, tube, tint, skullModel, skeleton }, red) {
    const body = new Model();
    const bone = red ? [.731, .219, .141] : [.742, .646, .474];
    const shade = tint(bone, .58);
    const brass = [.465, .328, .172];
    const iron = [.199, .157, .141];
    const moss = [.299, .321, .207];
    const headAt = red ? [0, 8.76, 2.00] : [.63, 8.55, 1.91];
    const head = skullModel({ crowned: false, veiled: false, bone });

    // Joint-to-joint segments swell at the ends and narrow along the shaft.
    function joint(a, b, radius, color = bone) {
      const shape = [[-.04, .78], [.08, 1.05], [.34, .61], [.71, .54], [.94, 1], [1.04, .79]];
      const axis = Math.abs(a[1] - b[1]) > Math.abs(a[2] - b[2]) ? [0, 0, 1] : [0, 1, 0];
      tube(body, shape.map(([t, w]) => [a.map((v, i) => v + t * (b[i] - v)), radius * w, radius * w * .89]),
        color, 5, axis);
    }

    function arc(points, radius, color = bone, axis = [0, 1, 0]) {
      tube(body, points.map(p => [p, radius, radius * .8]), color, 6, axis);
    }

    // The palm flares from the two forearm bones into four metacarpals.
    // Continue each finger through its joints so the bends meet without gaps.
    function hand(side, wrist) {
      const raised = !red && side > 0;
      const width = red ? 1.21 : 1;
      const axis = raised ? [1, .8, 0] : [1, 0, 0];
      function finger(points) {
        const profile = [];
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1];
          const b = points[i];
          const mid = a.map((v, j) => v + (b[j] - v) * .57);
          const r = width * (.149 - i * .014);
          profile.push([a, r, r * .89], [mid, r * .68, r * .61]);
        }
        profile.push([points.at(-1), .054 * width, .045 * width]);
        tube(body, profile, tint(bone, .93), 6, axis);
      }

      // Each row traces a digit from the knuckle to the fingertip, index first.
      let palm, digits, thumb;
      if (red) {
        // Curled around the back edge and the outside of the board.
        palm = [4.62, 4.68, 3.51];
        digits = [
          [[4.12, 4.62, 4.02], [3.82, 4.45, 4.22], [3.71, 4.12, 4.29], [3.72, 3.79, 4.23]],
          [[4.42, 4.68, 4.18], [4.19, 4.41, 4.47], [4.12, 4.07, 4.56], [4.14, 3.77, 4.51]],
          [[4.77, 4.58, 4.31], [4.67, 4.26, 4.61], [4.62, 3.87, 4.76], [4.64, 3.59, 4.69]],
          [[5.08, 4.47, 4.28], [5.11, 4.22, 4.57], [5.07, 3.94, 4.63], [4.99, 3.74, 4.48]],
        ];
        thumb = [[4.17, 4.43, 3.46], [3.89, 4.24, 3.65], [3.79, 4.04, 3.89]];
        const mirror = ([x, y, z]) => [x * side, y, z];
        palm = mirror(palm);
        digits = digits.map(row => row.map(mirror));
        thumb = thumb.map(mirror);
      } else if (raised) {
        // The index follows the cheekbone and the shorter fingers cradle the jaw.
        palm = [1.65, 6.82, 3.13];
        digits = [
          [[1.59, 7.43, 2.89], [1.43, 7.78, 2.88], [1.31, 7.95, 2.78], [1.25, 8.02, 2.63]],
          [[1.36, 7.29, 3.09], [1.09, 7.57, 3.12], [.93, 7.69, 3.01], [.86, 7.72, 2.84]],
          [[1.15, 7.11, 3.27], [.84, 7.29, 3.27], [.64, 7.39, 3.15], [.58, 7.43, 2.97]],
          [[1.05, 6.91, 3.34], [.78, 7.01, 3.34], [.59, 7.06, 3.22], [.53, 7.13, 3.09]],
        ];
        thumb = [[1.74, 7.09, 2.79], [1.57, 7.28, 2.51], [1.35, 7.34, 2.42]];
      } else {
        // Loosely folded over the far rank, with the thumb tucked behind.
        palm = [-2.68, 5.03, 3.28];
        digits = [
          [[-2.13, 5.17, 3.48], [-1.82, 5.10, 3.68], [-1.68, 4.87, 3.76], [-1.72, 4.68, 3.79]],
          [[-2.38, 5.10, 3.65], [-2.12, 4.95, 3.85], [-2.04, 4.70, 3.90], [-2.13, 4.48, 3.87]],
          [[-2.65, 5.00, 3.73], [-2.43, 4.82, 3.91], [-2.40, 4.55, 3.92], [-2.51, 4.38, 3.86]],
          [[-2.91, 4.86, 3.68], [-2.77, 4.68, 3.82], [-2.76, 4.47, 3.82], [-2.86, 4.33, 3.73]],
        ];
        thumb = [[-2.32, 4.92, 3.08], [-2.04, 4.83, 3.21], [-1.97, 4.67, 3.36]];
      }
      const palmAxis = raised ? [0, 0, 1] : [0, 1, 0];
      const heel = wrist.map((v, j) => v + .43 * (palm[j] - v));
      tube(body, [[wrist, .213 * width, .168 * width], [heel, .262 * width, .204 * width],
        [palm, .296 * width, .148 * width]], tint(bone, .87), 7, palmAxis);
      for (const row of digits) {
        const base = palm.map((v, j) => v + (row[0][j] - v) * .27);
        joint(palm, base, .145 * width, shade);
        joint(base, row[0], .128 * width);
        finger(row);
      }
      joint(palm, thumb[0], .138 * width);
      finger(thumb);
    }

    // Complete the cranium behind the shared facial planes. Keep a dark cavity between the teeth.
    head.lathe([[.45, -.61], [.88, -.34], [1.025, .23], [.96, .69], [.78, 1.06],
      [.38, 1.25]], tint(bone, .87), 12, [0, 0, -.076], .82);
    head.lathe([[.54, .97], [.734, 1.10], [.50, 1.246], [.22, 1.30]], bone, 9, [0, 0, .43], .79);
    const chin = red ? -1.71 : -1.52;
    head.lathe([[.49, chin], [.548, -.893], [.39, -.46]], skeleton.shadow, 8, [0, 0, .43], .85, 1);
    for (const side of [-1, 1]) {
      const jaw = [[.83, -.35, .26, .162], [.74, -1.19, .322, .19], [.585, chin + .085, .74, .157],
        [.31, chin, .976, .126], [0, chin, 1.011, .154]];
      tube(head, jaw.map(([x, y, z, r]) => [[side * x, y, z], r, r * .92]), tint(bone, .81), 6, [0, 0, 1]);
      for (let i = 0; i < 4; i++) {
        const x = .081 + i * .14;
        const height = red && i === 3 ? .45 : .258;
        head.lathe([[.078, chin + .038], [.072, chin + .154], [.037, chin + height]],
          tint(bone, .82), 5, [side * x, 0, 1.014 - .72 * x * x]);
      }
      if (red) {
        // Projecting brows and bone growths sweep back along the temples.
        const brow = [[.09, .12, 1.076, .124], [.44, .299, 1.061, .166], [.832, .401, .78, .131],
          [1.13, .506, .38, .084], [1.35, .74, .09, .01]];
        tube(head, brow.map(([x, y, z, r]) => [[side * x, y, z], r, r]), tint(bone, 1.04), 6, [0, 1, 0]);
        head.box(side * .46, -.106, .903, .174, .135, .069, [1.6, .87, .24], 2);
      }
    }

    // Cant the skull of the frail thinker toward the hand cupping its jaw.
    const tilt = red ? -.025 : -.283;
    const scale = red ? .996 : .822;
    for (let i = 0; i < head.data.length; i += 10) {
      for (const attribute of [i, i + 3]) {
        const x = head.data[attribute];
        const y = head.data[attribute + 1];
        head.data[attribute] = x * Math.cos(tilt) - y * Math.sin(tilt);
        head.data[attribute + 1] = y * Math.cos(tilt) + x * Math.sin(tilt);
      }
      for (let j = i; j < i + 3; j++) head.data[j] *= scale;
    }

    const broad = red ? 1.37 : .87;
    const pelvis = red ? [0, 3.49, -.21] : [-.43, 3.42, -.16];
    const spine = [pelvis, [pelvis[0], 4.64, -.34], [red ? 0 : -.16, 5.96, -.36],
      [0, 7.07, -.096], [headAt[0] * .58, 7.84, .52], [headAt[0], headAt[1] - .24, 1.82]];
    arc(spine, .18 * broad, shade, [0, 0, 1]);
    for (let i = 1; i < spine.length; i++) {
      for (const t of [0, .333, .667]) {
        const p = spine[i - 1].map((v, j) => v + (spine[i][j] - v) * t);
        body.lathe([[.242, -.116], [.292, -.05], [.266, .081]], tint(bone, .70), 6, p);
      }
    }
    const sternum = red ? [0, 6.92, 1.99] : [.024, 6.82, 1.52];
    tube(body, [[sternum, .226 * broad, .13], [[0, 6.41, sternum[2] + .124], .19 * broad, .103],
      [[-.055, 5.66, sternum[2] + .02], .127 * broad, .12], [[-.068, 5.31, sternum[2] - .15], .064, .069]],
      tint(bone, .89), 7, [0, 0, 1]);

    for (const side of [-1, 1]) {
      const shoulder = red ? [side * 2.86, 7.52, .76] : [side * 1.99, 7.015 - side * .342, .666];
      const elbow = red ? [side * 4.12, 5.39, 1.19] : side < 0 ? [-2.473, 5.17, 1.111] : [2.717, 5.003, 1.55];
      const wrist = red ? [side * 4.66, 4.69, 3.27] : side < 0 ? [-2.79, 5.038, 3.044] : [1.84, 6.632, 3.046];

      // The width, pitch and front-to-back depth change along the rib cage.
      for (let rib = 0; rib < 7; rib++) {
        const back = 7.12 - rib * .323;
        const width = broad * [1.014, 1.284, 1.472, 1.57, 1.61, 1.569, 1.44][rib];
        const slope = red ? side * .073 : side * -.19;
        const front = sternum[2] - .313 + Math.sin(rib * .71) * .375;
        const line = [[.14, back, -.16], [.71 * width, back + .022 + slope, -.01],
          [width, back - .113 + slope, .685], [.94 * width, back - .337 + slope, front - .354],
          [.62 * width, back - .524 + slope, front], [.30 * width, back - .494, front + .143],
          [.06, back - .332, front + .137]];
        // A shortened rib leaves a gap beneath the raised shoulder.
        if (rib > 4 || (!red && side < 0 && rib === 3)) line.splice(rib === 5 ? 6 : 5);
        arc(line.map(([x, y, z]) => [x * side, y, z]), broad * .103, tint(bone, 1.012 - .049 * rib));
      }
      arc([sternum, [side * .7, shoulder[1] + .058, 1.74], [side * 1.48, shoulder[1] + .177, 1.31], shoulder],
        .151 * broad, bone);
      const scapula = [[.51, 7.22, -.25], [1.49, 7.48, -.13], [1.99, 6.963, .26],
        [1.39, 6.42, .15], [.896, 5.91, -.286]].map(([x, y, z]) => [x * side * broad, y, z]);
      body.fan(scapula, shade, 0, [side * broad, 6.74, -.625]);
      joint(shoulder, elbow, red ? .53 : .295);
      joint(elbow, wrist, red ? .334 : .194);
      joint([elbow[0] - side * .215, elbow[1] + .07, elbow[2] + .15],
        [wrist[0] - side * .176, wrist[1] + .153, wrist[2] - .07], .152 * broad, tint(bone, .76));

      const hip = [pelvis[0] + side * .801 * broad, 3.43, .209];
      arc([pelvis, [hip[0] + .246 * side, 3.94, -.11], hip, [hip[0] - .35 * side, 3.12, .661],
        [pelvis[0], 3.49, .554]], .221 * broad, shade, [0, 0, 1]);
      const knee = [hip[0] + side * (red ? .94 : .21), 1.98, .72 + side * .29];
      const ankle = [knee[0] + side * .074, .287, knee[2] - .65];
      joint(hip, knee, .249 * broad);
      joint(knee, ankle, .199 * broad);
      joint([knee[0] + .18 * side, 1.79, knee[2]], [ankle[0] + .12 * side, .34, ankle[2]], .105 * broad, shade);
      const instep = [ankle[0], .156, ankle[2] + .338];
      joint(ankle, instep, .16 * broad);
      for (let toe = -2; toe < 3; toe++) {
        const x = instep[0] + toe * .109 * broad;
        joint([x, .132, instep[2] - .12], [x + toe * .037, .081, instep[2] + .391 - toe * .02 * side], .067, shade);
      }

      if (red) {
        // A broken circlet of spurs at the scapula, with iron cuffs on the raised forearms.
        const spikes = [[1.21, 7.33, 1.70, 8.39], [1.91, 7.58, 2.53, 9.10],
          [2.48, 7.48, 3.58, 8.62], [2.81, 7.35, 4.13, 7.83], [3.19, 6.97, 4.09, 6.98]];
        for (const [x, y, tx, ty] of spikes) {
          tube(body, [[[x * side, y, .36], .37, .43], [[side * (.65 * x + .35 * tx), y * .61 + ty * .39, .45], .21, .28],
            [[tx * side, ty, .12], .024, .021]], tint(bone, .83), 6, [0, 0, 1]);
        }
        const cuff = [[2.44, .424], [2.49, .486], [2.56, .502], [2.626, .478], [3.013, .461], [3.116, .493], [3.17, .449]];
        tube(body, cuff.map(([z, r]) => [[side * 4.54, 4.88 - (z - 2.66) * .34, z], r, r]),
          iron, 10, [1, 0, 0]);
        for (const z of [2.535, 3.069]) {
          tube(body, [z, z + .074].map(depth => [[side * 4.54, 4.88 - (depth - 2.66) * .34, depth], .513, .513]),
            brass, 10, [1, 0, 0]);
        }
        for (let i = 0; i < 3; i++) {
          const x = side * (5.021 + i * .104);
          const y = 4.836 - .415 * i;
          arc([[x, y + .21, 3.038], [x - .125, y, 3.107], [x, y - .23, 3.201],
            [x + .125, y, 3.107], [x, y + .21, 3.038]], .067, brass, [0, 0, 1]);
        }
      }

      hand(side, wrist);
    }

    if (!red) {
      // A frayed mantle, fastened on the high shoulder, hangs away from the exposed ribs.
      const drape = [[.19, 1.96, -.36, 1.16], [3.601, 1.32, -.18, .91], [5.46, 1.65, -.73, .83],
        [7.18, 2.064, -.011, 1.02], [7.50, 1.57, .214, 1.16], [7.72, .86, .42, .97]];
      const folds = drape.map(([y, radius, z, depth], level) => Array.from({ length: 24 }, (_, i) => {
        const angle = i * Math.PI / 12;
        const x = radius * Math.cos(angle) * (i % 2 ? .87 : 1);
        const fray = .44 * (i % 3) + .36 * (i % 2);
        return [x - .14, y + (level === 0 ? fray : -x * .167), z + depth * Math.sin(angle) * (i % 2 ? .8 : 1)];
      }));
      body.loft(folds, tint(moss, .57));
      for (let i = 0; i < 9; i++) {
        const x = -2.397 + i * .166;
        const y = 7.374 - x * .19;
        const tip = [x + .24 * Math.sin(i), 4.59 + (i % 3) * .651, 1.49 - (i % 2) * .15];
        body.fan([[x - .23, y - .26, .98], tip, [x + .32, y - .61, 1.33], [x + .21, y, .47]],
          tint(moss, i % 2 ? .74 : 1.06), 0, [x, y - .62, 1.528]);
      }
      arc([[-1.59, 7.452, 1.34], [-.73, 7.352, 1.72], [.35, 7.18, 1.82], [1.81, 6.755, 1.123]],
        .174, tint(moss, 1.06));
      body.fan([[-1.86, 7.49, 1.526], [-1.62, 7.158, 1.64], [-1.34, 7.427, 1.59], [-1.602, 7.73, 1.49]],
        brass, 0, [-1.62, 7.52, 1.78]);
    }
    return { body, head, headAt };
  }


  switch (id) {
    case 'gatekeeper': return createGatekeeper(shapes);
    case 'frail':
    case 'red': return createSkeleton(shapes, id === 'red');
    case 'fool': return fool();
    case 'bishop': return bishop();
    case 'widow': return widow();
  }
}
