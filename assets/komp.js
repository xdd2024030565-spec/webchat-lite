/* ============================================================
 * komp.js —— 老内核兜底（kernel compat）
 *
 * 目的：在 Android 4.x / Chromium < 49 这类老 WebView 上，
 *       给 <html> 加 .k-comp，让 CSS 顶掉那些老内核不认识的特性
 *       （CSS 自定义属性、flex gap、backdrop-filter、sticky）。
 *
 * 设计原则：
 *   1. 纯 ES5：不用 const/let/箭头函数/模板串/classList/querySelector，
 *      保证「谁来跑这个文件」这件事本身不会先挂掉。
 *   2. 零依赖、单文件、< 2KB，放在 <head> 里同步执行（避免首屏闪一下错样式）。
 *   3. 新设备上什么都不做，只是读一次 UA 字符串。
 * ============================================================ */
(function (w, d) {
  if (!w || !d || !d.documentElement) { return; }

  var root = d.documentElement;
  var ua = (w.navigator && w.navigator.userAgent) ? w.navigator.userAgent : '';
  var legacy = false;

  /* --- 判定 1：Chrome/Chromium 主版本 < 49（Android 4.4 WebView = 33/37） --- */
  var m = /(?:Chrome|Chromium|CriOS)\/(\d+)/.exec(ua);
  if (m && parseInt(m[1], 10) < 49) { legacy = true; }

  /* --- 判定 2：老 Android System WebView（4.x） --- */
  if (/Android\s+([234])\./.test(ua) && /AppleWebKit/.test(ua)) { legacy = true; }

  /* --- 判定 3：真正的能力检测（比 UA 更可信） ---
   * 直接把 var() 塞给一个 style 属性，不认识 var() 的内核会把它丢掉：
   *   --probe: 1   → getPropertyValue 取决于是否支持 CSS 变量
   * 这里只看「能不能把自定义属性读回来」，Chromium < 49 读不回来。 */
  try {
    var probe = d.createElement('div');
    if (probe.style && probe.style.setProperty) {
      probe.style.setProperty('--k-probe', '1');
      var got = '';
      if (probe.style.getPropertyValue) { got = probe.style.getPropertyValue('--k-probe'); }
      if (got !== '1') { legacy = true; }
    }
  } catch (e) { /* 极老内核连 setProperty 都没有 → 按老内核处理 */ legacy = true; }

  if (!legacy) { return; }

  /* 打标记：CSS 里所有 html.k-comp 规则从此生效 */
  root.className = (root.className ? root.className + ' ' : '') + 'k-comp';

  /* 把判定结果暴露出去，页面脚本可以据此关掉动画/过渡 */
  w.KOMP_LEGACY = 1;
})(window, document);
