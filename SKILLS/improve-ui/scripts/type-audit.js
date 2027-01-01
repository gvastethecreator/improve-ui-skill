// Evaluate this whole file in the loaded page (Playwright: page.evaluate(source)).
// Returns every text role with its rendered values, the font's own metrics and a starting point.
(() => {
  const ctx = document.createElement("canvas").getContext("2d");
  const round = (n, step) => +(Math.round(n / step) * step).toFixed(3);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const metrics = new Map();
  const TYPICAL_FIT = 0.066;

  // Shapes are read at 1000px, where hinting cannot round them.
  const measure = (style, size) => {
    const face = `${style.fontStyle} ${style.fontWeight}`;
    const key = `${face} ${size}px ${style.fontFamily}`;
    if (metrics.has(key)) return metrics.get(key);
    const alphabet = "abcdefghijklmnopqrstuvwxyz";
    ctx.textRendering = "geometricPrecision";
    ctx.font = key;
    const here = ctx.measureText(alphabet).width / size;
    ctx.font = `${face} 1000px ${style.fontFamily}`;
    const box = (text) => ctx.measureText(text);
    const o = box("o");
    const result = {
      xHeight: box("x").actualBoundingBoxAscent / 1000,
      // Ink from ascender to descender: the tightest leading that keeps lines apart.
      ink: (box("dhkl").actualBoundingBoxAscent + box("gpqy").actualBoundingBoxDescent) / 1000,
      // Space the designer left around "o": how loosely the face is fitted.
      fit: (o.width - o.actualBoundingBoxLeft - o.actualBoundingBoxRight) / 1000,
      mono: Math.abs(box("i").width - box("m").width) < 1,
      evenDigits: Math.abs(box("1").width - box("0").width) < 1,
      // Letters that change width with size mean the face adjusts its own spacing (opsz).
      optical: Math.abs(here / (box(alphabet).width / 1000) - 1) > 0.02,
    };
    metrics.set(key, result);
    return result;
  };

  const suggest = ({ size, lines, perLine, caps, plainScript, style }) => {
    const m = measure(style, size);
    let leading = 1 + 0.5 * Math.exp(-(Math.max(16, size) - 16) / 22);
    leading += (m.xHeight - 0.5) * 0.5;
    if (lines >= 3) leading += clamp((perLine - 55) * 0.003, -0.06, 0.09);
    if (lines >= 3 && size <= 24) leading = Math.max(1.3, leading);
    leading = round(leading, 0.05);
    if (lines >= 2) leading = Math.max(leading, Math.ceil((m.ink + 0.02) * 20) / 20);
    let tracking = 0;
    if (plainScript && !m.mono) {
      if (caps) tracking = size <= 20 ? 0.06 : 0.02;
      else if (!m.optical) {
        tracking =
          size > 16
            ? -0.018 * (1 - Math.exp(-(size - 16) / 12)) - 0.003 * Math.log(size / 16)
            : -0.018 * Math.log(size / 16);
        // A tight face needs less tightening when large and more air when small.
        tracking *=
          tracking < 0
            ? clamp(m.fit / TYPICAL_FIT, 0.4, 1.4)
            : clamp(TYPICAL_FIT / Math.max(0.01, m.fit), 0.7, 1.5);
      }
    }
    return { leading, tracking: Math.abs(tracking) < 0.004 ? 0 : round(tracking, 0.001) };
  };

  const linesOf = (element, size) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rows = [];
    for (const rect of range.getClientRects()) {
      if (rect.width < 1) continue;
      const middle = (rect.top + rect.bottom) / 2;
      const row = rows.find((r) => Math.abs(r.middle - middle) < size * 0.4);
      if (row) {
        row.left = Math.min(row.left, rect.left);
        row.right = Math.max(row.right, rect.right);
      } else rows.push({ middle, left: rect.left, right: rect.right });
    }
    return rows;
  };
  const where = (element) => {
    const name = element.tagName.toLowerCase();
    if (element.id) return `${name}#${element.id}`;
    const classes = [...element.classList]
      .slice(0, 2)
      .map((c) => `.${c}`)
      .join("");
    return `${element.parentElement?.tagName.toLowerCase() ?? ""} > ${name}${classes}`;
  };

  const roles = new Map();
  const findings = [];
  const note = (rule, element, detail) =>
    findings.push({
      rule,
      where: where(element),
      text: element.textContent.trim().slice(0, 40),
      detail,
    });
  const skip = "script,style,noscript,template,svg,title,option";

  for (const element of document.body.querySelectorAll("*")) {
    if (element.matches(skip) || element.closest("svg")) continue;
    const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
    if (!own || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      continue;
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const style = getComputedStyle(element);
    if (
      style.display === "inline" &&
      element.parentElement &&
      ["STRONG", "EM", "B", "I", "A", "SPAN", "CODE"].includes(element.tagName) &&
      [...element.parentElement.childNodes].some((node) => node.nodeType === 3 && node.data.trim())
    )
      continue;
    const text = element.textContent.trim().replace(/\s+/g, " ");
    const size = parseFloat(style.fontSize);
    const rows = linesOf(element, size);
    const lines = Math.max(1, rows.length);
    const perLine = Math.round(text.length / lines);
    const caps =
      style.textTransform === "uppercase" ||
      (/[A-Z]{3}/.test(text) && text === text.toUpperCase() && text.length > 3);
    const plainScript =
      !/[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Hebrew}]/u.test(
        text,
      );
    const leading =
      style.lineHeight === "normal" ? "normal" : +(parseFloat(style.lineHeight) / size).toFixed(2);
    const tracking =
      style.letterSpacing === "normal" ? 0 : +(parseFloat(style.letterSpacing) / size).toFixed(4);
    const family = style.fontFamily.split(",")[0].replace(/["']/g, "");
    const key = [family, size, style.fontWeight, leading, tracking, caps].join("|");
    const advice = suggest({ size, lines, perLine, caps, plainScript, style });
    const role = roles.get(key);
    if (!role || lines > role.lines) {
      roles.set(key, {
        family,
        size,
        weight: +style.fontWeight,
        caps,
        lines,
        perLine,
        wrap: style.textWrapStyle ?? style.textWrap,
        now: { leading, tracking },
        start: advice,
        count: role?.count ?? 0,
        where: where(element),
        sample: text.slice(0, 48),
      });
    }
    roles.get(key).count += 1;

    const m = measure(style, size);
    if (lines >= 2 && leading !== "normal" && leading < m.ink)
      note("lines-collide", element, `leading ${leading}, ink needs ${m.ink.toFixed(2)}`);
    if (lines >= 3 && perLine > 80)
      note("line-too-long", element, `${perLine} characters per line`);
    if (lines >= 2) {
      const widest = Math.max(...rows.map((r) => r.right - r.left));
      const last = rows.at(-1).right - rows.at(-1).left;
      const heading =
        /^H[1-6]$/.test(element.tagName) || element.getAttribute("role") === "heading";
      if (last < widest * (heading ? 0.4 : 0.15))
        note(
          "short-last-line",
          element,
          `last line is ${Math.round((last / widest) * 100)}% of the widest; wrap ${style.textWrapStyle ?? style.textWrap}`,
        );
    }
    if (/hidden|clip/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1)
      note("cut-off", element, `${element.scrollWidth - element.clientWidth}px hidden`);
    if (/hidden|clip/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 3)
      note("cut-off", element, `${element.scrollHeight - element.clientHeight}px hidden below`);
    if (
      /^[\s$€£¥+\-−.,:%\d]+$/.test(text) &&
      text.length > 1 &&
      !/tabular/.test(style.fontVariantNumeric) &&
      !m.evenDigits &&
      element.closest(
        "td,[role=cell],[role=gridcell],[aria-live],[role=timer],[role=status],output",
      )
    )
      note("digits-shift", element, "changing or stacked number without tabular-nums");
    const faces = [...document.fonts].filter((f) => f.family.replace(/["']/g, "") === family);
    if (faces.length) {
      const weight = +style.fontWeight;
      const covers = (f) => {
        const [a, b = a] = f.weight
          .replace("normal", "400")
          .replace("bold", "700")
          .split(" ")
          .map(Number);
        return weight >= a && weight <= b;
      };
      if (
        weight >= 600 &&
        !faces.some((f) => covers(f) || +f.weight.split(" ").at(-1) >= 600 || f.weight === "bold")
      )
        note("faked-bold", element, `${family} has no face at ${weight}`);
      if (style.fontStyle === "italic" && !faces.some((f) => f.style !== "normal"))
        note("faked-italic", element, `${family} has no italic face`);
    }
  }

  const list = [...roles.values()]
    .sort((a, b) => b.size - a.size || b.count - a.count)
    .map((role) => {
      const off = [];
      if (
        role.lines >= 2 &&
        (role.now.leading === "normal" || Math.abs(role.now.leading - role.start.leading) > 0.12)
      )
        off.push("leading");
      if (Math.abs(role.now.tracking - role.start.tracking) > 0.008) off.push("tracking");
      return { ...role, off };
    });
  return {
    viewport: innerWidth,
    fontsLoaded: document.fonts.status,
    sizes: [...new Set(list.map((r) => r.size))],
    fonts: [...metrics]
      .slice(0, 40)
      .map(([font, m]) => ({
        font: font.slice(0, 60),
        xHeight: +m.xHeight.toFixed(3),
        ink: +m.ink.toFixed(2),
        fit: +m.fit.toFixed(3),
        mono: m.mono,
        evenDigits: m.evenDigits,
        optical: m.optical,
      })),
    roles: list,
    findings,
  };
})();
