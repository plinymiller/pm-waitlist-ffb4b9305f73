(function () {
  "use strict";
  var cfg = window.PMATCH_WAITLIST || {};
  var endpoint = String(cfg.endpoint || "").trim();
  var fallback = cfg.fallbackEmail || "info@pmatch.net";
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var submitBtn = document.getElementById("submit-btn");
  var formTitle = document.getElementById("form-title");
  var successPanel = document.getElementById("success-panel");
  var successText = document.getElementById("success-text");
  var successTitle = document.getElementById("success-title");
  var errorPanel = document.getElementById("error-panel");
  var errorMail = document.getElementById("error-mail");
  var signupPanel = document.getElementById("signup-panel");
  var loadedAt = Date.now();
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var LEVEL_OK = { starting: 1, "2.0-2.9": 1, "3.0-3.9": 1, "4.0-4.9": 1, "5.0-plus": 1, unsure: 1 };
  var AREA_OK = { dc: 1, md: 1, nova: 1, other: 1 };
  var SOURCE_OK = {
    reddit: 1, facebook: 1, whatsapp: 1, instagram: 1,
    teamreach: 1, meetup: 1, friend: 1, flyer: 1, other: 1
  };
  var PLAY_OK = { singles: 1, doubles: 1, mixed: 1 };
  var PLAY_ORDER = ["singles", "doubles", "mixed"];

  if (errorMail) {
    errorMail.href = "mailto:" + fallback;
    errorMail.textContent = fallback;
  }

  var fields = {
    email: { el: document.getElementById("email") },
    level: { el: document.getElementById("level") },
    area: { el: document.getElementById("area") },
    neighborhood: { el: document.getElementById("neighborhood") },
    source: { el: document.getElementById("source") }
  };

  function wrap(id) { return document.getElementById("field-" + id); }
  function val(id) { return fields[id].el.value.trim(); }

  function playValues() {
    var picked = [];
    PLAY_ORDER.forEach(function (v) {
      var box = form.querySelector('input[name="play"][value="' + v + '"]');
      if (box && box.checked && PLAY_OK[v]) picked.push(v);
    });
    return picked;
  }

  function setError(id, text) {
    var w = wrap(id), e = document.getElementById("error-" + id);
    if (!w || !e) return;
    w.classList.add("is-invalid");
    e.textContent = text;
    fields[id].el.setAttribute("aria-invalid", "true");
  }

  function clearError(id) {
    var w = wrap(id), e = document.getElementById("error-" + id);
    if (!w || !e) return;
    w.classList.remove("is-invalid");
    e.textContent = "";
    fields[id].el.removeAttribute("aria-invalid");
  }

  function validate() {
    var first = null;
    function bad(id, text) { setError(id, text); if (!first) first = fields[id].el; }
    Object.keys(fields).forEach(clearError);
    var email = val("email");
    if (!email) bad("email", "Please enter your email address.");
    else if (!EMAIL_RE.test(email)) bad("email", "That email address does not look right. Please check it.");
    var level = val("level");
    if (level && !LEVEL_OK[level]) bad("level", "Please choose one of the options, or leave this blank.");
    var area = val("area");
    if (area && !AREA_OK[area]) bad("area", "Please choose one of the options, or leave this blank.");
    var source = val("source");
    if (source && !SOURCE_OK[source]) bad("source", "Please choose one of the options, or leave this blank.");
    if (first) { first.focus(); return false; }
    return true;
  }

  Object.keys(fields).forEach(function (id) {
    var ev = fields[id].el.tagName === "SELECT" ? "change" : "input";
    fields[id].el.addEventListener(ev, function () {
      if (wrap(id) && wrap(id).classList.contains("is-invalid")) clearError(id);
    });
  });

  function busy(on) {
    submitBtn.disabled = on;
    submitBtn.textContent = on ? "Joining..." : "Join the waitlist";
  }

  function showSuccess() {
    form.hidden = true;
    if (formTitle) formTitle.hidden = true;
    if (signupPanel && successTitle) signupPanel.setAttribute("aria-labelledby", "success-title");
    errorPanel.hidden = true;
    successText.textContent = "We will email you at " + val("email") + " when pmatch opens in the DC area.";
    successPanel.hidden = false;
    successTitle.focus();
  }

  function showError() {
    errorPanel.hidden = false;
    errorPanel.focus();
  }

  function payload() {
    var p = new URLSearchParams();
    p.set("email", val("email"));
    p.set("level", val("level"));
    p.set("area", val("area"));
    p.set("neighborhood", val("neighborhood"));
    p.set("play", playValues().join(","));
    p.set("source", val("source"));
    p.set("_honey", document.getElementById("website").value);
    p.set("_elapsed_ms", String(Date.now() - loadedAt));
    p.set("_page", location.href);
    return p;
  }

  /* Apps Script web apps redirect to script.googleusercontent.com and
     do not send CORS headers, so a cors-mode fetch fails even when the
     row was saved. A completed no-cors (opaque) request is treated as
     success. If fetch is unavailable, post through a hidden iframe. */
  function send(body) {
    if (typeof fetch === "function") {
      return fetch(endpoint, {
        method: "POST",
        mode: "no-cors",
        redirect: "follow",
        body: body
      }).then(function () {
        return { ok: true };
      });
    }
    return postThroughIframe(body);
  }

  function postThroughIframe(body) {
    return new Promise(function (resolve, reject) {
      var frame = document.createElement("iframe");
      frame.name = "pmatch-waitlist-sink";
      frame.setAttribute("title", "");
      frame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;border:0;";
      var work = document.createElement("form");
      work.action = endpoint;
      work.method = "POST";
      work.target = "pmatch-waitlist-sink";
      work.style.display = "none";
      body.forEach(function (value, key) {
        var input = document.createElement("input");
        input.type = "hidden";
        input.name = key;
        input.value = value;
        work.appendChild(input);
      });
      var done = false;
      var timer = window.setTimeout(function () {
        if (done) return;
        done = true;
        cleanup();
        resolve({ ok: true });
      }, 8000);
      frame.addEventListener("load", function () {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        cleanup();
        resolve({ ok: true });
      });
      function cleanup() {
        if (work.parentNode) work.parentNode.removeChild(work);
        if (frame.parentNode) frame.parentNode.removeChild(frame);
      }
      document.body.appendChild(frame);
      document.body.appendChild(work);
      try { work.submit(); } catch (err) {
        window.clearTimeout(timer);
        cleanup();
        reject(err);
      }
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    errorPanel.hidden = true;
    if (!validate()) return;
    if (document.getElementById("website").value) { showSuccess(); return; }

    if (!endpoint) {
      showSuccess();
      return;
    }

    busy(true);
    send(payload()).then(function () {
      showSuccess();
    }).catch(function () {
      showError();
    }).then(function () {
      busy(false);
    });
  });
})();
