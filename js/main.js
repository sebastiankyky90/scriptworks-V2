(function () {
  "use strict";

  var STORAGE_KEY = "sw_site_lang";
  var dict = window.SW_I18N || { ro: {}, en: {} };
  var currentLang = "ro";
  var activeModule = null;
  var diskSimulated = false;
  var activeOptProfile = "balanced";
  var lastTriggerEl = null;

  function t(key) {
    var langMap = dict[currentLang] || dict.ro || {};
    if (Object.prototype.hasOwnProperty.call(langMap, key)) {
      return langMap[key];
    }
    if (dict.ro && Object.prototype.hasOwnProperty.call(dict.ro, key)) {
      return dict.ro[key];
    }
    return key;
  }

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var qLang = (params.get("lang") || "").toLowerCase();
      if (qLang === "ro" || qLang === "en") {
        return qLang;
      }
    } catch (e) {}

    try {
      var saved = (window.localStorage.getItem(STORAGE_KEY) || "").toLowerCase();
      if (saved === "ro" || saved === "en") {
        return saved;
      }
    } catch (e) {}

    return "ro";
  }

  function getFeedbackEmail() {
    var userPart = ["sebastian", "kyky90"].join(".");
    var domainPart = ["gmail", "com"].join(".");
    return userPart + String.fromCharCode(64) + domainPart;
  }

  function updateFeedbackLinks() {
    var email = getFeedbackEmail();
    var emailEl = document.getElementById("feedback-email-text");
    if (emailEl) {
      emailEl.textContent = email;
    }
    var mailtoBtn = document.getElementById("feedback-mailto-btn");
    if (mailtoBtn) {
      var subj = encodeURIComponent(t("support.feedback.mail.subject"));
      var body = encodeURIComponent(t("support.feedback.mail.body"));
      mailtoBtn.setAttribute("href", "mailto:" + email + "?subject=" + subj + "&body=" + body);
    }
  }

  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t("meta.title");

    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", t("meta.description"));
    }

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });

    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      var isCurrent = btn.getAttribute("data-lang") === currentLang;
      btn.classList.toggle("is-active", isCurrent);
      btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });

    updateFeedbackLinks();

    if (activeModule) {
      renderModalContent(activeModule);
    }
  }

  function setLanguage(lang) {
    if (lang !== "ro" && lang !== "en") return;
    currentLang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {}
    applyTranslations();
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function renderDiskPreview(container) {
    var head = el("div", "preview-header");
    head.appendChild(el("h3", "", t("prev.disk.heading")));
    head.appendChild(el("p", "", t("prev.disk.sub")));
    container.appendChild(head);

    var panel = el("div", "pv-panel");
    var summary = el("div", "disk-summary");
    summary.appendChild(el("span", "", t("prev.disk.drive")));
    summary.appendChild(el("span", "tok-cmd", t("prev.disk.used")));
    panel.appendChild(summary);

    var rows = [
      { label: t("prev.disk.row1"), size: "126.4 GB (53%)", pct: 53, gold: false },
      { label: t("prev.disk.row2"), size: "64.2 GB (27%)", pct: 27, gold: false },
      { label: t("prev.disk.row3"), size: "43.0 GB (18%)", pct: 18, gold: false },
      { label: t("prev.disk.row4"), size: diskSimulated ? "0.0 GB (simulat)" : "4.82 GB (2%)", pct: diskSimulated ? 2 : 9, gold: true }
    ];

    var bars = el("div", "disk-bars");
    rows.forEach(function (r) {
      var row = el("div", "bar-row");
      var meta = el("div", "bar-meta");
      meta.appendChild(el("span", "", r.label));
      meta.appendChild(el("span", r.gold ? "tok-prompt" : "", r.size));
      var track = el("div", "bar-track");
      var fill = el("div", r.gold ? "bar-fill bar-fill--gold" : "bar-fill");
      fill.style.width = r.pct + "%";
      track.appendChild(fill);
      row.appendChild(meta);
      row.appendChild(track);
      bars.appendChild(row);
    });
    panel.appendChild(bars);

    var actionBar = el("div", "pv-action-bar");
    var simBtn = el("button", "btn-copy", diskSimulated ? t("prev.disk.btn.reset") : t("prev.disk.btn.sim"));
    simBtn.type = "button";
    simBtn.addEventListener("click", function () {
      diskSimulated = !diskSimulated;
      renderModalContent("disk");
    });
    actionBar.appendChild(simBtn);

    if (diskSimulated) {
      actionBar.appendChild(el("span", "pv-sim-msg", t("prev.disk.sim.result")));
    } else {
      actionBar.appendChild(el("span", "audit-detail", t("prev.disk.note")));
    }

    panel.appendChild(actionBar);
    container.appendChild(panel);
  }

  function renderAuditPreview(container) {
    var head = el("div", "preview-header");
    head.appendChild(el("h3", "", t("prev.audit.heading")));
    head.appendChild(el("p", "", t("prev.audit.sub")));
    container.appendChild(head);

    var panel = el("div", "pv-panel");
    var list = el("div", "audit-list");
    var checks = [
      { name: "prev.audit.r1.name", detail: "prev.audit.r1.detail", status: "PASS", cls: "status-pass" },
      { name: "prev.audit.r2.name", detail: "prev.audit.r2.detail", status: "PASS", cls: "status-pass" },
      { name: "prev.audit.r3.name", detail: "prev.audit.r3.detail", status: "WARN", cls: "status-warn" },
      { name: "prev.audit.r4.name", detail: "prev.audit.r4.detail", status: "INFO", cls: "status-info" }
    ];

    checks.forEach(function (c) {
      var row = el("div", "audit-row");
      var left = el("div", "");
      left.appendChild(el("div", "audit-name", t(c.name)));
      left.appendChild(el("div", "audit-detail", t(c.detail)));
      row.appendChild(left);
      row.appendChild(el("span", "status-pill " + c.cls, c.status));
      list.appendChild(row);
    });
    panel.appendChild(list);

    var term = el("div", "pv-terminal-line");
    term.appendChild(el("span", "tok-prompt", "PS > "));
    term.appendChild(el("span", "tok-cmd", "Invoke-SwAudit -Mode Quick"));
    term.appendChild(document.createTextNode("  |  " + t("prev.audit.cmd.out")));
    panel.appendChild(term);

    container.appendChild(panel);
  }

  function renderOptPreview(container) {
    var head = el("div", "preview-header");
    head.appendChild(el("h3", "", t("prev.opt.heading")));
    head.appendChild(el("p", "", t("prev.opt.sub")));
    container.appendChild(head);

    var panel = el("div", "pv-panel");
    var tabs = el("div", "profile-tabs");
    var profiles = [
      { id: "balanced", key: "prev.opt.p.balanced" },
      { id: "perf", key: "prev.opt.p.perf" },
      { id: "laptop", key: "prev.opt.p.laptop" }
    ];

    profiles.forEach(function (p) {
      var btn = el("button", "profile-btn" + (activeOptProfile === p.id ? " is-active" : ""), t(p.key));
      btn.type = "button";
      btn.addEventListener("click", function () {
        activeOptProfile = p.id;
        renderModalContent("opt");
      });
      tabs.appendChild(btn);
    });
    panel.appendChild(tabs);

    panel.appendChild(el("p", "opt-summary", t("prev.opt." + activeOptProfile + ".summary")));

    var list = el("div", "tweak-list");
    ["t1", "t2", "t3"].forEach(function (tk) {
      var row = el("div", "tweak-row");
      row.appendChild(el("span", "", t("prev.opt." + activeOptProfile + "." + tk)));
      row.appendChild(el("span", "undo-badge", t("prev.opt.undo.badge")));
      list.appendChild(row);
    });
    panel.appendChild(list);

    container.appendChild(panel);
  }

  function renderServicePreview(container) {
    var head = el("div", "preview-header");
    head.appendChild(el("h3", "", t("prev.service.heading")));
    head.appendChild(el("p", "", t("prev.service.sub")));
    container.appendChild(head);

    var panel = el("div", "pv-panel");
    var timeline = el("div", "timeline");
    ["e1", "e2", "e3"].forEach(function (id) {
      var item = el("div", "tl-item");
      var top = el("div", "tl-top");
      top.appendChild(el("span", "", t("prev.service." + id + ".date")));
      top.appendChild(el("span", "tok-cmd", t("prev.service." + id + ".mod")));
      item.appendChild(top);
      item.appendChild(el("div", "tl-text", t("prev.service." + id + ".text")));
      item.appendChild(el("div", "tl-state", t("prev.service." + id + ".state")));
      timeline.appendChild(item);
    });
    panel.appendChild(timeline);
    panel.appendChild(el("div", "pv-terminal-line", t("prev.service.export")));
    container.appendChild(panel);
  }

  function renderModalContent(moduleKey) {
    activeModule = moduleKey;
    var modalBody = document.getElementById("modal-body");
    var modalTitle = document.getElementById("modal-window-title");
    if (!modalBody || !modalTitle) return;

    var titleMap = {
      disk: "mod.disk.title",
      audit: "mod.audit.title",
      opt: "mod.opt.title",
      service: "mod.service.title"
    };
    modalTitle.textContent = "ScriptWorks V2 — " + t(titleMap[moduleKey] || "mod.disk.title");

    document.querySelectorAll(".app-tab").forEach(function (tab) {
      var isAct = tab.getAttribute("data-tab") === moduleKey;
      tab.classList.toggle("is-active", isAct);
      tab.setAttribute("aria-selected", isAct ? "true" : "false");
    });

    modalBody.innerHTML = "";
    if (moduleKey === "disk") renderDiskPreview(modalBody);
    else if (moduleKey === "audit") renderAuditPreview(modalBody);
    else if (moduleKey === "opt") renderOptPreview(modalBody);
    else if (moduleKey === "service") renderServicePreview(modalBody);
  }

  function openModal(moduleKey, triggerEl) {
    var modal = document.getElementById("module-modal");
    if (!modal) return;
    lastTriggerEl = triggerEl || document.activeElement;
    renderModalContent(moduleKey);
    modal.hidden = false;
    document.body.classList.add("modal-open");
    var closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    var modal = document.getElementById("module-modal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    activeModule = null;
    document.body.classList.remove("modal-open");
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  function copyText(text, btn) {
    var origKey = btn.getAttribute("data-i18n");
    function onSuccess() {
      btn.classList.add("is-copied");
      btn.textContent = t("sec.console.copied");
      window.setTimeout(function () {
        btn.classList.remove("is-copied");
        if (origKey) btn.textContent = t(origKey);
      }, 1800);
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(function () {
        fallbackCopy(text, onSuccess);
      });
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, cb) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      cb();
    } catch (e) {}
    document.body.removeChild(ta);
  }

  document.addEventListener("DOMContentLoaded", function () {
    currentLang = detectInitialLang();
    applyTranslations();

    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLanguage(btn.getAttribute("data-lang"));
      });
    });

    document.querySelectorAll(".module-card").forEach(function (card) {
      card.addEventListener("click", function () {
        openModal(card.getAttribute("data-module"), card);
      });
    });

    document.querySelectorAll(".app-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        renderModalContent(tab.getAttribute("data-tab"));
      });
    });

    var closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    var modalBackdrop = document.getElementById("module-modal");
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (ev) {
        if (ev.target === modalBackdrop) closeModal();
      });
    }

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") closeModal();
    });

    var isAndroid = /Android/i.test(navigator.userAgent || "");
    try { if (new URLSearchParams(window.location.search).get("android") === "1") isAndroid = true; } catch (e) {}
    if (isAndroid) document.body.classList.add("is-android");

    var optiBtn = document.getElementById("download-optidocs-android-btn");
    if (optiBtn) {
      optiBtn.addEventListener("click", function (ev) {
        var url = (optiBtn.getAttribute("data-download-url") || "").trim();
        if (url) optiBtn.setAttribute("href", url);
        else ev.preventDefault();
      });
    }

    var dlBtn = document.getElementById("download-btn");
    var statusEl = document.getElementById("release-status");
    if (dlBtn) {
      dlBtn.addEventListener("click", function (ev) {
        var url = (dlBtn.getAttribute("data-download-url") || "").trim();
        if (!url) {
          ev.preventDefault();
          if (statusEl) statusEl.textContent = t("hero.status.clicked");
          var sec = document.getElementById("siguranta");
          if (sec) sec.scrollIntoView({ behavior: "smooth" });
        } else {
          dlBtn.setAttribute("href", url);
        }
      });
    }

    document.querySelectorAll(".btn-copy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var raw = btn.getAttribute("data-copy-target");
        var elemId = btn.getAttribute("data-copy-element");
        var value = raw || "";
        if (!value && elemId) {
          var targetEl = document.getElementById(elemId);
          value = targetEl ? targetEl.textContent.trim() : "";
        }
        if (value) copyText(value, btn);
      });
    });
  });
})();