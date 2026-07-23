/**
 * Betty LaBranche Real Estate — chat widget loader.
 *
 * Drop this one line into any page of bettylabrancherealtor.com, just before </body>:
 *   <script src="https://YOUR-VERCEL-DOMAIN/widget.js" defer></script>
 *
 * Optional attributes on that script tag:
 *   data-position="left"      -> pin the bubble bottom-left instead of bottom-right
 *   data-label="Chat with us" -> tooltip/aria label on the bubble
 */
(function () {
  "use strict";

  if (window.__bettyChatWidgetLoaded) return;
  window.__bettyChatWidgetLoaded = true;

  var script =
    document.currentScript ||
    (function () {
      var all = document.getElementsByTagName("script");
      return all[all.length - 1];
    })();

  var origin = new URL(script.src, window.location.href).origin;
  var side = script.getAttribute("data-position") === "left" ? "left" : "right";
  var label = script.getAttribute("data-label") || "Chat with Betty's assistant";

  var css =
    ".blr-bubble{position:fixed;bottom:22px;" +
    side +
    ":22px;z-index:2147483000;width:60px;height:60px;border:0;border-radius:50%;" +
    "background:linear-gradient(140deg,#c07a28,#8a4f12);color:#fff;cursor:pointer;" +
    "box-shadow:0 12px 30px -8px rgba(23,35,48,.45);display:grid;place-items:center;" +
    "transition:transform .18s ease,box-shadow .18s ease}" +
    ".blr-bubble:hover{transform:translateY(-2px);box-shadow:0 16px 36px -8px rgba(23,35,48,.5)}" +
    ".blr-bubble svg{width:26px;height:26px;pointer-events:none}" +
    ".blr-panel{position:fixed;bottom:94px;" +
    side +
    ":22px;z-index:2147483000;width:400px;height:min(640px,calc(100dvh - 130px));" +
    "border:0;border-radius:20px;overflow:hidden;background:#fff;" +
    "box-shadow:0 30px 70px -20px rgba(23,35,48,.42),0 2px 10px rgba(23,35,48,.08);" +
    "opacity:0;transform:translateY(10px) scale(.98);pointer-events:none;" +
    "transition:opacity .2s ease,transform .2s ease}" +
    ".blr-panel[data-open='true']{opacity:1;transform:none;pointer-events:auto}" +
    ".blr-panel iframe{width:100%;height:100%;border:0;display:block}" +
    "@media (max-width:520px){.blr-panel{inset:0;width:100%;height:100dvh;border-radius:0}" +
    ".blr-bubble{bottom:16px;" +
    side +
    ":16px;width:54px;height:54px}}" +
    "@media (prefers-reduced-motion:reduce){.blr-bubble,.blr-panel{transition:none}}";

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var ICON_CHAT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 ' +
    '9.7 9.7 0 0 1-3.3-.5L3 21l1.8-4.4A8.2 8.2 0 0 1 3 11.5a8.4 8.4 0 0 1 9-8.4 8.4 8.4 0 0 1 9 8.4Z"/></svg>';
  var ICON_CLOSE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
    'stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var panel = document.createElement("div");
  panel.className = "blr-panel";
  panel.setAttribute("data-open", "false");
  panel.setAttribute("aria-hidden", "true");

  var bubble = document.createElement("button");
  bubble.className = "blr-bubble";
  bubble.type = "button";
  bubble.setAttribute("aria-label", label);
  bubble.setAttribute("aria-expanded", "false");
  bubble.title = label;
  bubble.innerHTML = ICON_CHAT;

  var frameLoaded = false;
  var open = false;

  function setOpen(next) {
    open = next;
    panel.setAttribute("data-open", String(open));
    panel.setAttribute("aria-hidden", String(!open));
    bubble.setAttribute("aria-expanded", String(open));
    bubble.innerHTML = open ? ICON_CLOSE : ICON_CHAT;

    // Lazy-load the iframe so the widget costs nothing until it's actually used.
    if (open && !frameLoaded) {
      var iframe = document.createElement("iframe");
      iframe.title = "Chat with Ava, Betty LaBranche Real Estate";
      iframe.src =
        origin + "/embed?page=" + encodeURIComponent(window.location.href.slice(0, 500));
      iframe.allow = "clipboard-write";
      panel.appendChild(iframe);
      frameLoaded = true;
    }
  }

  bubble.addEventListener("click", function () {
    setOpen(!open);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && open) setOpen(false);
  });

  function mount() {
    document.body.appendChild(panel);
    document.body.appendChild(bubble);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
