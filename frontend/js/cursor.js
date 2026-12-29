(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  if (window.matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) return;

  document.body.classList.add('has-leaf-cursor');

  var el = document.createElement('div');
  el.id = 'leaf-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<svg viewBox="0 0 36 46" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 2 C30 6 34 16 32 28 C30 38 25 44 18 44 C11 44 6 38 4 28 C2 16 6 6 18 2Z" fill="rgba(59,196,106,0.88)" stroke="rgba(46,158,85,0.75)" stroke-width="1.2"/>' +
    '<line x1="18" y1="5" x2="18" y2="41" stroke="rgba(27,94,53,0.55)" stroke-width="1.5"/>' +
    '<path d="M18 15 L10 21 M18 23 L11 30 M18 15 L26 21 M18 23 L25 30" stroke="rgba(27,94,53,0.38)" stroke-width="0.9" stroke-linecap="round"/>' +
    '<circle cx="18" cy="3.5" r="2.2" fill="rgba(130,240,165,0.75)"/>' +
    '</svg>';
  document.body.appendChild(el);

  var TRAIL = 3;
  var trails = [];
  for (var i = 0; i < TRAIL; i++) {
    var d = document.createElement('div');
    d.className = 'cursor-trail';
    var size = 4.2 - i * 0.8;
    d.style.cssText = 'opacity:' + (0.22 - i * 0.055) + ';width:' + size + 'px;height:' + size + 'px;';
    document.body.appendChild(d);
    trails.push({ el: d, x: 0, y: 0 });
  }

  var cx = 0, cy = 0, tx = 0, ty = 0, vx = 0, vy = 0;
  var K = 0.25, D = 0.72, px = 0, py = 0, angle = 0;

  document.addEventListener('mousemove', function (e) {
    tx = e.clientX;
    ty = e.clientY;
  }, { passive: true });

  document.addEventListener('mouseover', function (e) {
    var t = e.target;
    if (!t) return;
    if (t.matches('input,select,textarea') || t.closest('input,select,textarea')) {
      el.dataset.state = 'hidden';
      trails.forEach(function (tr) { tr.el.style.visibility = 'hidden'; });
      return;
    }
    trails.forEach(function (tr) { tr.el.style.visibility = ''; });
    if (t.matches('a,button,.btn,[role="button"]') || t.closest('a,button,.btn,[role="button"]')) {
      el.dataset.state = 'hover';
    } else if (el.dataset.state === 'hover' || el.dataset.state === 'hidden') {
      el.dataset.state = '';
    }
  });

  function tick() {
    var fx = (tx - cx) * K;
    var fy = (ty - cy) * K;
    vx = (vx + fx) * D;
    vy = (vy + fy) * D;
    cx += vx;
    cy += vy;
    var mx = cx - px;
    var my = cy - py;
    var sp = Math.hypot(mx, my);
    if (sp > 0.7) {
      var ta = Math.atan2(my, mx) * 180 / Math.PI + 90;
      var df = ((ta - angle + 540) % 360) - 180;
      angle += df * 0.14;
    }
    px = cx;
    py = cy;
    el.style.left = cx + 'px';
    el.style.top = cy + 'px';
    el.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'deg)';
    var prev = { x: cx, y: cy };
    trails.forEach(function (tr) {
      tr.x += (prev.x - tr.x) * 0.42;
      tr.y += (prev.y - tr.y) * 0.42;
      tr.el.style.left = tr.x + 'px';
      tr.el.style.top = tr.y + 'px';
      prev = { x: tr.x, y: tr.y };
    });
    requestAnimationFrame(tick);
  }
  tick();

  window.setCursorState = function (s) {
    el.dataset.state = s || '';
  };
})();
