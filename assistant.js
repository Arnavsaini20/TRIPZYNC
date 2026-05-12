/**
 * TripZync ride assistant — shared on all pages.
 * Requires ./ride.css for styles. Injects markup if not already present.
 */
(function () {
  function getAssistantContext() {
    var ctx = document.body && document.body.getAttribute("data-sr-assistant-context");
    return ctx === "driver" ? "driver" : "rider";
  }

  function getAssistantConfig(context) {
    if (context === "driver") {
      return {
        toggleTitle: "Open driver help",
        toggleLabel: "Driver help",
        subtitle: "Trips, earnings, rider issues & app help",
        panelLabel: "TripZync driver assistant",
        inputPlaceholder: "Describe your driver query...",
        quickChips: [
          {
            prompt: "How do I accept or reject ride requests?",
            label: "Ride requests",
          },
          {
            prompt: "How are my fares and earnings calculated?",
            label: "Earnings help",
          },
          {
            prompt: "How do I complete an active trip correctly?",
            label: "Complete trip",
          },
          {
            prompt: "How can I report a rider issue or safety concern?",
            label: "Rider issue",
          },
        ],
      };
    }
    return {
      toggleTitle: "Open ride help & complaints",
      toggleLabel: "Ride help",
      subtitle: "Complaints, fares, safety & ride questions",
      panelLabel: "TripZync ride assistant",
      inputPlaceholder: "Describe your ride issue or question...",
      quickChips: [
        {
          prompt: "I want to file a complaint about my last ride",
          label: "Complaint",
        },
        {
          prompt: "The fare charged was wrong or too high",
          label: "Wrong fare",
        },
        {
          prompt: "Issue with my driver behavior or route",
          label: "Driver issue",
        },
        {
          prompt: "How do I cancel or change my upcoming ride?",
          label: "Cancel / change ride",
        },
      ],
    };
  }

  function buildAssistantHtml(config) {
    var quickChipsHtml = config.quickChips
      .map(function (chip) {
        return (
          '<button type="button" class="sr-assistant-chip" data-prompt="' +
          chip.prompt +
          '">' +
          chip.label +
          "</button>"
        );
      })
      .join("");

    return (
      '<div id="sr-ride-assistant" class="sr-assistant" aria-live="polite">' +
    '<button type="button" class="sr-assistant-toggle" id="sr-assistant-toggle" aria-expanded="false" aria-controls="sr-assistant-panel" title="Open ride help & complaints">' +
    '<span class="sr-assistant-toggle-icon" aria-hidden="true">✦</span>' +
    '<span class="sr-assistant-toggle-label">Ride help</span>' +
    "</button>" +
    '<div class="sr-assistant-panel d-none" id="sr-assistant-panel" role="dialog" aria-modal="false" aria-label="' +
    config.panelLabel +
    '">' +
    '<div class="sr-assistant-header">' +
    "<div>" +
    '<div class="sr-assistant-title">TripZync assistant</div>' +
    '<div class="sr-assistant-sub">' +
    config.subtitle +
    "</div>" +
    "</div>" +
    '<button type="button" class="sr-assistant-close" id="sr-assistant-close" aria-label="Close chat">\u00d7</button>' +
    "</div>" +
    '<div class="sr-assistant-messages" id="sr-assistant-messages"></div>' +
    '<div class="sr-assistant-quick" id="sr-assistant-quick">' +
    quickChipsHtml +
    "</div>" +
    '<form class="sr-assistant-form" id="sr-assistant-form" autocomplete="off">' +
    '<label class="sr-assistant-sr-only" for="sr-assistant-input">Your message</label>' +
    '<textarea id="sr-assistant-input" class="sr-assistant-input" rows="2" placeholder="' +
    config.inputPlaceholder +
    '"></textarea>' +
    '<button type="submit" class="sr-assistant-send sr-primary-btn">Send</button>' +
    "</form>" +
    "</div>" +
    "</div>"
    );
  }

  function ensureTripZyncAssistant() {
    if (document.getElementById("sr-ride-assistant")) return;
    var context = getAssistantContext();
    var config = getAssistantConfig(context);
    document.body.insertAdjacentHTML("beforeend", buildAssistantHtml(config));

    var toggle = document.getElementById("sr-assistant-toggle");
    var toggleLabel = document.querySelector(".sr-assistant-toggle-label");
    if (toggle) toggle.setAttribute("title", config.toggleTitle);
    if (toggleLabel) toggleLabel.textContent = config.toggleLabel;
  }

  function composeAssistantReply(userText, context) {
    var raw = String(userText || "").trim();
    if (!raw) {
      return "Tell me what happened or what you need help with \u2014 for example: wrong fare, late driver, or a safety concern.";
    }

    var t = raw.toLowerCase();

    if (/\b(911|emergency|police|ambulance|urgent danger|life threatening)\b/.test(t)) {
      return [
        "If there is immediate danger to life or health, contact your local emergency number right now.",
        "",
        "After you are safe, you can report the trip in TripZync from My rides \u2192 select the trip \u2192 report an issue.",
      ].join("\n");
    }

    if (/\b(harass|assault|stalk|threat|unsafe|danger|weapon)\b/.test(t)) {
      return [
        "I'm really sorry you experienced this. Your safety comes first.",
        "",
        "1) If you are still at risk, contact emergency services.",
        "2) In the app, open My rides, pick the trip, and use Report a safety issue (demo: note details here).",
        "3) Share trip time, pickup/drop, and anything you remember about the vehicle or driver.",
      ].join("\n");
    }

    if (/\b(complain|complaint|unhappy|terrible|worst|horrible|bad service|disappointed)\b/.test(t)) {
      return [
        "Thanks for telling us \u2014 we take feedback seriously.",
        "",
        "To help the team review your case, please include:",
        "\u2022 Date & approximate time",
        "\u2022 Pickup and drop locations",
        "\u2022 What went wrong (fare, route, behavior, vehicle, etc.)",
        "",
        "For this demo, your message stays in the chat only. A real app would open a ticket for support.",
      ].join("\n");
    }

    if (/\b(refund|overcharg|over charg|charged twice|double charge|billing|receipt|invoice)\b/.test(t)) {
      return [
        "For billing problems, here's what usually helps:",
        "",
        "\u2022 Check the final fare in My rides \u2192 History.",
        "\u2022 Note the payment method (cash, card, wallet).",
        "\u2022 If the route was longer than expected, mention that \u2014 fare estimates can change with traffic.",
        "",
        "Support can adjust charges after verifying trip data. Share your ride ID if you have it.",
      ].join("\n");
    }

    if (/\b(fare|price|expensive|too much|cost|rupees|rs\.?|\u20b9)\b/.test(t)) {
      return [
        "Fares combine a base amount, distance, and ride type (Go, Comfort, XL, etc.).",
        "",
        "If the total looks wrong: compare it to the estimate before booking, check the route taken, and mention surge or traffic if relevant.",
        "If something still doesn't match, treat it as a billing issue and we can help you document it.",
      ].join("\n");
    }

    if (/\b(driver|rude|behavior|attitude|smoking|phone|speed|reckless)\b/.test(t)) {
      return [
        "Sorry your driver experience wasn't up to standard.",
        "",
        "Please share: what the driver did, and whether you felt unsafe at any point.",
        "You can rate the trip after it appears under History \u2014 low ratings flag trips for review.",
        "",
        "Serious misconduct should also be reported as a safety issue so it can be escalated.",
      ].join("\n");
    }

    if (/\b(route|wrong way|detour|longer|shortcut|map|gps|divert)\b/.test(t)) {
      return [
        "Route disagreements often come from traffic, one-way roads, or map updates.",
        "",
        "When you report this, include: expected route vs what happened, and roughly how much extra time or distance you saw.",
        "If the final fare seems unfair because of the route, mention that in a billing or complaint message.",
      ].join("\n");
    }

    if (/\b(late|delay|wait|waiting|no show|didn'?t come|never arrived)\b/.test(t)) {
      return [
        "Delays are frustrating \u2014 here's how to narrow it down:",
        "",
        "\u2022 Was the driver stuck in traffic or far away when assigned?",
        "\u2022 Did the pickup pin match where you were standing?",
        "",
        "If the driver never arrived, note the time you waited and cancel/rebook if needed. You can describe that in a complaint.",
      ].join("\n");
    }

    if (/\b(cancel|cancellation|change ride|reschedule|modify)\b/.test(t)) {
      return [
        "To cancel or change an upcoming trip in this demo: open My rides \u2192 Upcoming and use the actions on the card if shown.",
        "",
        "In a full product, cancellation fees may apply depending on timing and driver assignment \u2014 check the policy shown before you confirm.",
      ].join("\n");
    }

    if (/\b(lost|forgot|left behind|item|bag|phone|wallet|left in)\b/.test(t)) {
      return [
        "For lost items, act quickly:",
        "",
        "1) Open the completed ride in History and use Contact driver / Lost item if available.",
        "2) Describe the item and where you think it was left.",
        "",
        "Drivers are independent partners; they may not always answer immediately, but many returns work out with clear details.",
      ].join("\n");
    }

    if (/\b(payment|wallet|card|cash|upi|declined|failed pay)\b/.test(t)) {
      return [
        "Payment issues depend on the method:",
        "",
        "\u2022 Cash: confirm the driver entered the correct amount.",
        "\u2022 Card / wallet: check for network errors or limits; retry or switch method if the app allows.",
        "",
        "If you were charged but the ride didn't happen, treat it as billing and include timestamps.",
      ].join("\n");
    }

    if (/\b(thank|thanks|ty\b|appreciate)\b/.test(t)) {
      return "You're welcome \u2014 glad I could help. If anything else comes up about your ride, just message here again.";
    }

    if (/\b(hi\b|hello|hey)\b/.test(t)) {
      return [
        "Hi \u2014 I'm the TripZync assistant.",
        "",
        "Ask about fares, complaints, driver issues, safety, cancellations, lost items, or payments. You can also tap a quick topic below.",
      ].join("\n");
    }

    if (
      context === "driver" &&
      /\b(request|accept|reject|active trip|complete|drop-off|dropoff)\b/.test(t)
    ) {
      return [
        "On the driver dashboard, use Incoming requests to accept or reject rides.",
        "",
        "Accepted rides move to Active trips where you can open pickup/drop maps and finish with Complete drop-off.",
        "If nothing appears, make sure your status is Online.",
      ].join("\n");
    }

    if (context === "driver" && /\b(earn|earning|fare|payment|payout|cash|upi|wallet)\b/.test(t)) {
      return [
        "Your earnings in this demo come from completed trip fares shown in the stats strip.",
        "",
        "Use Copy earnings CSV to export completed trips, and check each ride's fare + payment method before accepting.",
        "For disputes, note trip time, rider route, and payment mode so support can review quickly.",
      ].join("\n");
    }

    if (context === "driver" && /\b(rider|passenger|abusive|misbehav|unsafe|threat)\b/.test(t)) {
      return [
        "If a rider issue feels unsafe, prioritize your safety and contact emergency services when needed.",
        "",
        "Then record details: trip time, pickup/drop, what happened, and any witnesses.",
        "You can share those details here in the demo; a real app would open a formal safety ticket.",
      ].join("\n");
    }

    if (/\b(how|what|why|when|help|support)\b/.test(t)) {
      if (context === "driver") {
        return [
          "I can help with driver-side questions: requests, active trips, earnings, rider issues, and profile setup.",
          "",
          "Tell me what you are trying to do, or tap a quick topic below.",
        ].join("\n");
      }
      return [
        "I can walk you through common ride problems: wrong fare, late pickup, route issues, unsafe behavior, lost items, and payments.",
        "",
        "Describe your situation in one or two sentences, or pick a shortcut chip under the chat.",
      ].join("\n");
    }

    if (context === "driver") {
      return [
        "Thanks for reaching out.",
        "",
        "Please share what you need help with on the driver side:",
        "\u2022 Ride requests, active trip, earnings, or rider issue",
        "\u2022 What you expected vs what happened",
        "\u2022 Trip details (time, pickup/drop) if this is about one ride",
      ].join("\n");
    }

    return [
      "Thanks for reaching out.",
      "",
      "I don't have enough detail yet. Please share:",
      "\u2022 Whether this is about an upcoming ride or one already finished",
      "\u2022 Pickup & drop (or cities)",
      "\u2022 What you expected vs what happened",
      "",
      "If it's urgent or safety-related, say so clearly so we prioritize the right steps.",
    ].join("\n");
  }

  function initRideAssistantChat() {
    var context = getAssistantContext();
    var root = document.getElementById("sr-ride-assistant");
    var toggle = document.getElementById("sr-assistant-toggle");
    var panel = document.getElementById("sr-assistant-panel");
    var closeBtn = document.getElementById("sr-assistant-close");
    var form = document.getElementById("sr-assistant-form");
    var input = document.getElementById("sr-assistant-input");
    var messagesEl = document.getElementById("sr-assistant-messages");
    var quick = document.getElementById("sr-assistant-quick");

    if (!root || !toggle || !panel || !form || !input || !messagesEl) return;
    if (root.getAttribute("data-sr-initialized") === "1") return;
    root.setAttribute("data-sr-initialized", "1");

    var typingEl = null;

    function pushMessage(role, text) {
      var bubble = document.createElement("div");
      bubble.className =
        "sr-assistant-bubble " +
        (role === "user" ? "sr-assistant-bubble-user" : "sr-assistant-bubble-assistant");
      bubble.textContent = text;
      messagesEl.appendChild(bubble);
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function setTyping(active) {
      if (active) {
        if (typingEl) return;
        typingEl = document.createElement("div");
        typingEl.className = "sr-assistant-typing";
        typingEl.textContent = "Assistant is typing\u2026";
        messagesEl.appendChild(typingEl);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      } else if (typingEl) {
        typingEl.remove();
        typingEl = null;
      }
    }

    function sendUserMessage(text) {
      var trimmed = String(text || "").trim();
      if (!trimmed) return;

      pushMessage("user", trimmed);
      setTyping(true);

      window.setTimeout(function () {
        setTyping(false);
        pushMessage("assistant", composeAssistantReply(trimmed, context));
      }, 450 + Math.random() * 350);
    }

    function openPanel() {
      panel.classList.remove("d-none");
      toggle.setAttribute("aria-expanded", "true");
      if (!messagesEl.childElementCount) {
        if (context === "driver") {
          pushMessage(
            "assistant",
            [
              "Hi \u2014 I'm your TripZync driver assistant.",
              "",
              "Ask about ride requests, active trips, earnings, rider issues, or profile setup. Quick topics are below.",
            ].join("\n")
          );
        } else {
          pushMessage(
            "assistant",
            [
              "Hi \u2014 I'm your TripZync ride assistant.",
              "",
              "Share a complaint, fare question, safety concern, or anything about your trip. Quick topics are below.",
            ].join("\n")
          );
        }
      }
      input.focus();
    }

    function closePanel() {
      panel.classList.add("d-none");
      toggle.setAttribute("aria-expanded", "false");
    }

    toggle.addEventListener("click", function () {
      if (panel.classList.contains("d-none")) openPanel();
      else closePanel();
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        closePanel();
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      sendUserMessage(input.value);
      input.value = "";
    });

    if (quick) {
      quick.addEventListener("click", function (e) {
        var target = e.target;
        if (!(target instanceof HTMLElement)) return;
        var prompt = target.getAttribute("data-prompt");
        if (!prompt) return;
        if (panel.classList.contains("d-none")) openPanel();
        sendUserMessage(prompt);
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.classList.contains("d-none")) {
        closePanel();
      }
    });
  }

  function bootTripZyncAssistant() {
    ensureTripZyncAssistant();
    initRideAssistantChat();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootTripZyncAssistant);
  } else {
    bootTripZyncAssistant();
  }
})();
