/* @ds-bundle: {"format":4,"namespace":"CyrSoftLab","components":[{"name":"ThemeToggle"},{"name":"Button"},{"name":"Tag"},{"name":"StatChip"},{"name":"SolutionCard"},{"name":"ToolCard"},{"name":"Stepper"},{"name":"AssistantMessage"},{"name":"Field"},{"name":"OtpInput"},{"name":"SlotPicker"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(" "); }

  function Button(p) {
    var variant = p.variant || "pill";
    var El = p.href ? "a" : "button";
    return h(El, {
      className: cx("cs-root cs-btn cs-focusable", "cs-btn--" + variant, p.size === "sm" && "cs-btn--sm"),
      href: p.href, onClick: p.onClick, disabled: p.disabled, type: p.href ? undefined : (p.type || "button")
    }, p.children, p.arrow ? h("span", { className: "cs-btn__arrow", "aria-hidden": "true" }, "→") : null);
  }

  var SUN = h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("circle", { cx: 12, cy: 12, r: 4 }), h("path", { d: "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" }));
  var MOON = h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" }));
  function readTheme() { var t = document.documentElement.getAttribute("data-theme"); return t === "jour" ? "jour" : "nuit"; }
  function ThemeToggle(p) {
    var st = React.useState(p.value || readTheme());
    var mode = p.value || st[0], setMode = st[1];
    function choose(m) {
      setMode(m);
      if (p.onChange) { p.onChange(m); return; }
      document.documentElement.setAttribute("data-theme", m);
      try { window.localStorage.setItem("cs-theme", m); } catch (e) {}
    }
    function opt(m, label, icon) {
      return h("button", { type: "button", className: "cs-theme__opt cs-focusable", "aria-pressed": mode === m ? "true" : "false", onClick: function () { choose(m); } }, icon, label);
    }
    return h("div", { className: "cs-root cs-theme cs-glass", role: "group", "aria-label": "Mode d'affichage" }, opt("jour", "Jour", SUN), opt("nuit", "Nuit", MOON));
  }

  function Tag(p) {
    var kind = p.kind || "default";
    var text = kind === "demo" && !p.children ? "Démo" : p.children;
    return h("span", { className: cx("cs-root cs-tag", kind !== "default" && "cs-tag--" + kind, p.onEmber && "cs-tag--on-ember") },
      kind === "demo" ? "[" + text + "]" : text);
  }

  function StatChip(p) {
    return h("span", { className: cx("cs-root cs-stat", p.onEmber ? "cs-stat--on-ember" : "cs-glass") },
      h("span", { className: "cs-stat__value" }, p.value, p.unit ? h("em", null, " " + p.unit) : null),
      h("span", { className: "cs-stat__label" }, p.label));
  }

  function SolutionCard(p) {
    return h("article", { className: "cs-root cs-sol" },
      h("span", { className: "cs-sol__blob cs-sol__blob--a", "aria-hidden": "true" }),
      h("span", { className: "cs-sol__blob cs-sol__blob--b", "aria-hidden": "true" }),
      h("div", null,
        h("div", { className: "cs-sol__top" },
          h("span", { className: "cs-sol__sector" }, p.sector),
          p.demo ? h(Tag, { kind: "demo", onEmber: true }) : null),
        h("h3", { className: "cs-sol__title" }, p.title)),
      h("div", { className: "cs-sol__bottom" },
        h("div", { style: { display: "flex", flexDirection: "column", gap: "var(--space-4)" } },
          h("p", { className: "cs-sol__benefit" }, p.benefit),
          p.stats ? h("div", { className: "cs-sol__stats" }, p.stats.map(function (s, i) {
            return h(StatChip, { key: i, value: s.value, unit: s.unit, label: s.label, onEmber: true });
          })) : null),
        p.action ? h(Button, { variant: "pill", arrow: true, onClick: p.onAction }, p.action) : null));
  }

  function ToolCard(p) {
    return h("button", {
      type: "button", className: "cs-root cs-tool cs-focusable", "aria-pressed": p.active ? "true" : "false", onClick: p.onClick
    },
      h("span", { className: "cs-tool__orb", "aria-hidden": "true" }),
      h("span", { className: "cs-tool__head" },
        p.demo ? h(Tag, { kind: "demo" }) : h("span", null),
        h("span", { className: "cs-tool__check", "aria-hidden": "true" }, "✓")),
      h("span", { className: "cs-tool__title", role: "heading", "aria-level": 3 }, p.title),
      h("span", { className: "cs-tool__benefit" }, p.benefit),
      p.adds ? h("span", { className: "cs-tool__adds" }, (p.active ? "Ajouté : " : "+ ") + p.adds) : null);
  }

  function Stepper(p) {
    var current = p.current || 0;
    return h("ol", { className: "cs-root cs-steps" }, p.steps.map(function (s, i) {
      var state = i < current ? "done" : i === current ? "current" : "todo";
      return h("li", { key: i, className: cx("cs-step", "cs-step--" + state), "aria-current": state === "current" ? "step" : undefined },
        h("span", { className: "cs-step__bar", "aria-hidden": "true" }),
        h("span", { className: "cs-step__num" }, (i < 9 ? "0" : "") + (i + 1) + (state === "done" ? " · fait" : state === "current" ? " · en cours" : "")),
        h("span", { className: "cs-step__name" }, s));
    }));
  }

  function AssistantMessage(p) {
    var from = p.from || "assistant";
    return h("div", { className: cx("cs-root cs-msg", "cs-msg--" + from) },
      from === "assistant" ? h("span", { className: "cs-msg__avatar", "aria-hidden": "true" }, "C") : null,
      h("div", { className: "cs-msg__body" },
        h("span", { className: "cs-msg__who" }, from === "assistant" ? (p.name || "Assistant CyrSoftLab") : "Vous"),
        h("div", { className: "cs-msg__bubble" }, p.children),
        p.choices ? h("div", { className: "cs-msg__chips" }, p.choices.map(function (c) {
          return h("button", { key: c, type: "button", className: "cs-chip cs-focusable", onClick: function () { p.onChoose && p.onChoose(c); } }, c);
        })) : null));
  }

  var fieldSeq = 0;
  function Field(p) {
    var idRef = React.useRef(p.id || "cs-field-" + (++fieldSeq));
    var id = idRef.current;
    return h("div", { className: cx("cs-root cs-field", p.error && "cs-field--error") },
      h("label", { className: "cs-field__label", htmlFor: id }, p.label),
      h("input", {
        id: id, className: "cs-field__input", type: p.type || "text", placeholder: p.placeholder,
        value: p.value, defaultValue: p.defaultValue, onChange: p.onChange, autoComplete: p.autoComplete,
        "aria-invalid": p.error ? "true" : undefined, "aria-describedby": (p.error || p.help) ? id + "-help" : undefined
      }),
      (p.error || p.help) ? h("span", { className: "cs-field__help", id: id + "-help" }, p.error ? "Erreur : " + p.error : p.help) : null);
  }

  function OtpInput(p) {
    var length = p.length || 6;
    var init = (p.defaultValue || "").split("").slice(0, length);
    var st = React.useState(init.concat(Array(length - init.length).fill("")));
    var vals = st[0], setVals = st[1];
    var refs = React.useRef([]);
    function set(i, ch) {
      var next = vals.slice(); next[i] = ch; setVals(next);
      if (ch && i < length - 1) refs.current[i + 1].focus();
      if (p.onComplete && next.every(Boolean)) p.onComplete(next.join(""));
    }
    return h("div", { className: "cs-root cs-otp", role: "group", "aria-label": p.label || "Code de vérification" },
      vals.map(function (v, i) {
        return h("input", {
          key: i, ref: function (el) { refs.current[i] = el; }, className: cx("cs-otp__cell", v && "cs-otp__cell--filled"),
          inputMode: "numeric", autoComplete: i === 0 ? "one-time-code" : "off", maxLength: 1, value: v,
          "aria-label": "Chiffre " + (i + 1) + " sur " + length,
          onChange: function (e) { set(i, e.target.value.replace(/\D/g, "").slice(-1)); },
          onKeyDown: function (e) { if (e.key === "Backspace" && !vals[i] && i > 0) refs.current[i - 1].focus(); }
        });
      }));
  }

  function SlotPicker(p) {
    var st = React.useState(p.selected || null);
    var sel = st[0], setSel = st[1];
    return h("div", { className: "cs-root cs-slots" },
      p.day ? h("span", { className: "cs-slots__day" }, p.day) : null,
      h("div", { className: "cs-slots__grid", role: "group", "aria-label": "Créneaux disponibles" }, p.slots.map(function (s) {
        var t = typeof s === "string" ? s : s.time, taken = typeof s === "object" && s.taken;
        return h("button", {
          key: t, type: "button", className: "cs-slot cs-focusable", disabled: taken, "aria-pressed": sel === t ? "true" : "false",
          "aria-label": taken ? t + ", complet" : t,
          onClick: function () { setSel(t); p.onSelect && p.onSelect(t); }
        }, t);
      })),
      p.timezone ? h("span", { className: "cs-slots__tz" }, "Heures affichées : " + p.timezone) : null);
  }

  window.CyrSoftLab = { ThemeToggle: ThemeToggle, Button: Button, Tag: Tag, StatChip: StatChip, SolutionCard: SolutionCard, ToolCard: ToolCard, Stepper: Stepper, AssistantMessage: AssistantMessage, Field: Field, OtpInput: OtpInput, SlotPicker: SlotPicker };
})();
