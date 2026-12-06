(function () {
  "use strict";
  var cfg = window.PMATCH_WAITLIST || {};
  var endpoint = String(cfg.endpoint || "").trim();
  var fallback = cfg.fallbackEmail || "info@pmatch.net";
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var submitBtn = document.getElementById("submit-btn");
  var invite = document.getElementById("invite");
  var signupTitle = document.getElementById("signup-title");
  var signup = document.getElementById("signup");
  var successPanel = document.getElementById("success-panel");
  var successText = document.getElementById("success-text");
  var successTitle = document.getElementById("success-title");
  var errorPanel = document.getElementById("error-panel");
  var errorMail = document.getElementById("error-mail");
  var loadedAt = Date.now();
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var SOURCE_OK = {
    "Reddit": 1,
    "Facebook group": 1,
    WhatsApp: 1,
    Instagram: 1,
    TeamReach: 1,
    Friend: 1,
    Other: 1
  };

  if (errorMail) {
    errorMail.href = "mailto:" + fallback;
    errorMail.textContent = fallback;
  }

  var fields = {
    email: { el: document.getElementById("email") },
    level: { el: document.getElementById("level") },
    neighborhood: { el: document.getElementById("neighborhood") },
    source: { el: document.getElementById("source") }
  };

  function wrap(id) { return document.getElementById("field-" + id); }
  function val(id) { return fields[id].el.value.trim(); }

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
    var source = val("source");
    if (source && !SOURCE_OK[source]) bad("source", "Please choose one of the options, or leave this blank.");
    if (first) { first.focus(); return false; }
    return true;
  }

  Object.keys(fields).forEach(function (id) {
    var ev = id === "source" ? "change" : "input";
    fields[id].el.addEventListener(ev, function () {
      if (wrap(id).classList.contains("is-invalid") && (id === "email" ? val("email") : true)) {
        clearError(id);
      }
    });
  });

  function busy(on) {
    submitBtn.disabled = on;
    submitBtn.textContent = on ? "Joining..." : "Join the waitlist";
  }

  function showSuccess() {
    form.hidden = true;
    if (invite) invite.hidden = true;
    if (signupTitle) signupTitle.hidden = true;
    if (signup && successTitle) signup.setAttribute("aria-labelledby", "success-title");
    errorPanel.hidden = true;
    successText.textContent = "We will email you at " + val("email") + " when PMatch opens in the DC area.";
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
    p.set("neighborhood", val("neighborhood"));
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
