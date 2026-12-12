/* ============================================================
 * compat.js —— 老内核 DOM 兜底（ES5，零依赖）
 *
 * 解决两件事：
 *   1. querySelector / querySelectorAll 的 CSS 选择器解析在
 *      Android 4.x WebView（Chromium 30~37）上有已知 bug：
 *      `:not()`、属性选择器链、后代 + 属性组合会返回空集合，
 *      结果「按钮点了没反应」。
 *      → 这里提供 find / findAll，内部优先走 getElementsByClassName
 *        + 属性过滤，只在必要时回退到原生选择器。
 *   2. 老内核没有 Element.prototype.classList（Android 2.3 级，极少数），
 *      提供 addClass / removeClass / toggleClass。
 *
 * 特征探测（不是 UA 判断），现代设备上 findAll 直接走原生的 querySelectorAll。
 * ============================================================ */
(function (root, d) {
  if (!root || !d) { return; }

  var nativeQSA = !!(d.querySelectorAll && d.querySelector);
  var usesNative = true;

  /* --- 探测：带属性的后代选择器在老内核会不会误判 --- */
  try {
    var probe = d.createElement('div');
    probe.innerHTML = '<span class="k-probe" data-k="1"></span>';
    if (!probe.querySelector || !probe.querySelector('.k-probe[data-k]')) {
      usesNative = false; /* 连基本属性选择器都不认 → 一律走手动遍历 */
    }
  } catch (e) { usesNative = false; }

  /* --- 手动遍历：按「tag/class + 属性名 + 属性值」匹配 --- */
  function matches(node, tag, cls, attrName, attrVal) {
    if (!node || node.nodeType !== 1) { return false; }
    if (tag && node.nodeName.toLowerCase() !== tag) { return false; }
    if (cls) {
      var cn = ' ' + (node.className || '') + ' ';
      var parts = cls.split(/\s+/);
      for (var i = 0; i < parts.length; i++) {
        if (parts[i] && cn.indexOf(' ' + parts[i] + ' ') < 0) { return false; }
      }
    }
    if (attrName) {
      if (!node.getAttribute || node.getAttribute(attrName) === null) { return false; }
      if (attrVal !== undefined && attrVal !== null && attrVal !== '') {
        if (node.getAttribute(attrName) !== attrVal) { return false; }
      }
    }
    return true;
  }

  /* walk(容器, tag, cls, attrName, attrVal) → 数组 */
  function walk(box, tag, cls, attrName, attrVal) {
    var out = [];
    if (!box) { return out; }
    var all = box.getElementsByTagName(tag ? tag : '*');
    for (var i = 0; i < all.length; i++) {
      if (matches(all[i], tag, cls, attrName, attrVal)) { out.push(all[i]); }
    }
    return out;
  }

  /* findAll(容器, 选择器) —— 支持本仓库用到的全部形态：
   *   '.cls'
   *   'tag'
   *   '.cls[data-x]'
   *   '#id .cls[data-x]'
   *   '#id .cls' / '.cls tag' 之类都退化到「容器内按 cls 找」。 */
  function findAll(box, sel) {
    if (!box) { return []; }
    if (usesNative && nativeQSA) {
      try {
        var n = box.querySelectorAll(sel);
        if (n && n.length) { return n; }
      } catch (e) { /* 老内核选择器语法报错 → 落到手动遍历 */ }
    }
    /* 手动路径：拆出「最后一个 .cls」与「[attr=val]」，tag 从剩余片段取 */
    var cls = '';
    var cm = /\.([A-Za-z0-9_-]+)/.exec(sel);
    if (cm) { cls = cm[1]; }
    var tag = '';
    var tm = /(^|[\s>+~])([A-Za-z][A-Za-z0-9]*)/.exec(sel.replace(/\.[A-Za-z0-9_-]+/g, '').replace(/\[[^\]]*\]/g, ''));
    if (tm) { tag = tm[2].toLowerCase(); }
    var attrName = '';
    var attrVal = '';
    var am = /\[([A-Za-z0-9_-]+)(?:=["']?([^"'\]]+)["']?)?\]/.exec(sel);
    if (am) { attrName = am[1]; attrVal = am[2] || ''; }
    return walk(box, tag, cls, attrName, attrVal);
  }

  function find(box, sel) {
    var list = findAll(box, sel);
    return list.length ? list[0] : null;
  }

  /* --- 类名操作（老内核可能没有 classList） --- */
  function hasClass(el, c) {
    return !!el && (' ' + (el.className || '') + ' ').indexOf(' ' + c + ' ') >= 0;
  }
  function addClass(el, c) {
    if (!el || hasClass(el, c)) { return; }
    el.className = el.className ? el.className + ' ' + c : c;
  }
  function removeClass(el, c) {
    if (!el) { return; }
    var s = ' ' + (el.className || '') + ' ';
    s = s.replace(' ' + c + ' ', ' ');
    el.className = s.replace(/^\s+|\s+$/g, '');
  }
  function toggleClass(el, c, on) {
    if (!el) { return; }
    if (on === undefined) { on = !hasClass(el, c); }
    if (on) { addClass(el, c); } else { removeClass(el, c); }
  }

  root.WCL = root.WCL || {};
  root.WCL.find = find;
  root.WCL.findAll = findAll;
  root.WCL.addClass = addClass;
  root.WCL.removeClass = removeClass;
  root.WCL.toggleClass = toggleClass;
})(typeof window !== 'undefined' ? window : this, typeof document !== 'undefined' ? document : null);
