const ext = typeof browser !== "undefined" ? browser : chrome;

console.log("✅ CONTENT SCRIPT LOADED on:", window.location.href);

// Simple message handler
ext.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("📨 Content Script received:", request.type);

  // CRITICAL: Return true IMMEDIATELY to keep the message channel open
  // This allows asynchronous sendResponse
  
  if (request.type === "PING") {
    console.log("✅ Responding to PING");
    sendResponse({ pong: true });
    return true;
  }

  if (request.type === "GET_PAGE_CONTENT") {
    try {
      const content = document.body.innerText.slice(0, 2000);
      console.log("📝 Content extracted, length:", content.length);
      sendResponse({
        content: content,
        success: true,
        url: window.location.href,
      });
    } catch (err) {
      console.error("❌ Error extracting content:", err);
      sendResponse({
        error: err.message,
      });
    }
    return true;
  }

  if (request.type === "EXECUTE_ACTION") {
    console.log("🎯 Executing action:", request.actionType);

    // Handle different action types
    const result = handleAction(request.actionType, request.payload);
    sendResponse(result);
    return true;
  }

  if (request.type === "HIGHLIGHT_DOM") {
    console.log("🎨 Highlighting DOM elements:", request.selectors);
    const count = highlightElements(request.selectors, request.style);
    sendResponse({ success: true, count });
    return true;
  }

  if (request.type === "CLEAR_HIGHLIGHTS") {
    console.log("Clear highlights requested");
    clearHighlights();
    sendResponse({ success: true });
    return true;
  }

  if (request.type === "EXECUTE_DOM_ACTIONS") {
    console.log("⚡ Executing DOM actions:", request.actions);
    const results = executeDOMActions(request.actions);
    sendResponse({ success: true, results });
    return true;
  }

  console.warn("⚠️ Unknown message type:", request.type);
  return true; // Always return true to avoid "Receiving end does not exist"
});

// Action handler
function handleAction(actionType, payload) {
  try {
    switch (actionType) {
      case "EXTRACT_DATA":
        const extractedData = extractData(payload?.query);
        return {
          action: "extract",
          data: extractedData,
        };

      case "SUMMARIZE":
        const summary = summarizePage();
        return {
          action: "summarize",
          data: summary,
        };

      case "DOM_SEARCH":
        // DOM search will be handled by backend response with selectors
        return {
          action: "dom_search",
          data: "DOM search ready",
        };

      case "FIND_INFO":
        return {
          action: "answer",
          data: document.body.innerText.slice(0, 2000),
        };

      case "NAVIGATE":
        return {
          action: "error",
          data: "Navigate via background script",
        };

      default:
        return {
          action: "error",
          data: `Unknown action: ${actionType}`,
        };
    }
  } catch (err) {
    console.error("Action error:", err);
    return {
      action: "error",
      data: err.message,
    };
  }
}

// Extract emails from page
function extractEmails() {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const pageText = document.body.innerText;
  const emails = pageText.match(emailRegex) || [];
  return [...new Set(emails)];
}

// Extract phone numbers
function extractPhones() {
  const phoneRegex = /(\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}/g;
  const pageText = document.body.innerText;
  const phones = pageText.match(phoneRegex) || [];
  return [...new Set(phones)];
}

// Extract data based on query
function extractData(query = "") {
  query = (query || "").toLowerCase();

  if (query.includes("email")) {
    return { emails: extractEmails() };
  }

  if (query.includes("phone")) {
    return { phones: extractPhones() };
  }

  if (query.includes("contact")) {
    return {
      emails: extractEmails(),
      phones: extractPhones(),
    };
  }

  return { content: document.body.innerText.slice(0, 2000) };
}

// Summarize page
function summarizePage() {
  const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
    .map((h) => h.innerText)
    .slice(0, 5);

  const paragraphs = Array.from(document.querySelectorAll("p"))
    .map((p) => p.innerText)
    .filter((p) => p.length > 50)
    .slice(0, 3);

  return {
    title: document.title,
    headings,
    summary: paragraphs.join("\n\n"),
  };
}

// ========== DOM CONTROL FUNCTIONS ==========

// Highlight DOM elements based on selectors
function highlightElements(selectors = [], style = {}) {
  const defaultStyle = {
    border: "3px solid red",
    backgroundColor: "rgba(255, 255, 0, 0.3)",
    padding: "5px",
  };
  
  const finalStyle = { ...defaultStyle, ...style };
  const highlightedElements = [];

  selectors.forEach((selector) => {
    try {
      const elements = document.querySelectorAll(selector);
      elements.forEach((el) => {
        // Store original style
        el.setAttribute("data-original-style", el.getAttribute("style") || "");
        
        // Apply highlight
        Object.assign(el.style, finalStyle);
        el.classList.add("extension-highlighted");
        
        highlightedElements.push(el);
      });
    } catch (err) {
      console.error("Error selecting:", selector, err);
    }
  });

  console.log(`✨ Highlighted ${highlightedElements.length} elements`);
  return highlightedElements.length;
}

// Clear all highlights
function clearHighlights() {
  const highlighted = document.querySelectorAll(".extension-highlighted");
  highlighted.forEach((el) => {
    const originalStyle = el.getAttribute("data-original-style");
    el.setAttribute("style", originalStyle);
    el.classList.remove("extension-highlighted");
  });
  console.log(`🗑️ Cleared ${highlighted.length} highlights`);
}

// Execute DOM actions (click, fill, scroll)
function executeDOMActions(actions = []) {
  const results = [];

  actions.forEach((action) => {
    try {
      switch (action.type) {
        case "click": {
          const element = document.querySelector(action.selector);
          if (element) {
            element.click();
            results.push({ action: "click", status: "success", selector: action.selector });
          } else {
            results.push({ action: "click", status: "failed", selector: action.selector });
          }
          break;
        }

        case "fill": {
          const element = document.querySelector(action.selector);
          if (element && (element.tagName === "INPUT" || element.tagName === "TEXTAREA")) {
            element.value = action.value;
            // Trigger change event
            element.dispatchEvent(new Event("change", { bubbles: true }));
            element.dispatchEvent(new Event("input", { bubbles: true }));
            results.push({ action: "fill", status: "success", selector: action.selector });
          } else {
            results.push({ action: "fill", status: "failed", selector: action.selector });
          }
          break;
        }

        case "scroll": {
          const element = document.querySelector(action.selector);
          if (element) {
            element.scrollIntoView({ behavior: "smooth" });
            results.push({ action: "scroll", status: "success", selector: action.selector });
          } else {
            results.push({ action: "scroll", status: "failed", selector: action.selector });
          }
          break;
        }

        case "extract": {
          const element = document.querySelector(action.selector);
          if (element) {
            const data = {
              text: element.innerText,
              html: element.innerHTML,
            };
            results.push({ action: "extract", status: "success", data });
          } else {
            results.push({ action: "extract", status: "failed" });
          }
          break;
        }
      }
    } catch (err) {
      console.error("DOM action error:", err);
      results.push({ action: action.type, status: "error", error: err.message });
    }
  });

  return results;
}