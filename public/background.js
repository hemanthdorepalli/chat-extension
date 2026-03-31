const ext = typeof browser !== "undefined" ? browser : chrome;

ext.action.onClicked.addListener((tab) => {
  if (ext.sidePanel && ext.sidePanel.open) {
    ext.sidePanel.open({ tabId: tab.id });
  } else {
    // Fallback: open side panel UI in a regular tab if sidePanel API is not available
    ext.tabs.create({ url: ext.runtime.getURL("index.html") });
  }
});

// Helper to query active tab
function getActiveTab() {
  return new Promise((resolve) => {
    ext.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs?.[0] || null);
    });
  });
}

// Helper to send message to content script
function sendToContentScript(tabId, message) {
  return new Promise((resolve) => {
    ext.tabs.sendMessage(tabId, message, (response) => {
      if (ext.runtime.lastError) {
        resolve({
          error: ext.runtime.lastError.message,
        });
      } else {
        resolve(response);
      }
    });
  });
}

// Relay messages from side panel to content script
ext.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("[Background] Message from:", sender.url, "Type:", request.type);

  // Handle PING synchronously FIRST
  if (request.type === "PING") {
    sendResponse({ pong: true });
    return true;
  }

  // Handle all async requests in IIFE
  (async () => {
    try {
      if (request.type === "GET_PAGE_CONTENT") {
        const tab = await getActiveTab();
        
        if (!tab?.id) {
          console.error("[Background] No active tab found");
          sendResponse({ error: "No active tab found" });
          return;
        }

        console.log("[Background] Active tab:", tab.id, tab.url);

        const response = await sendToContentScript(tab.id, {
          type: "GET_PAGE_CONTENT",
        });

        if (response.error) {
          console.error("[Background] Content script error:", response.error);
          console.warn(
            "[Background] Content script not loaded on",
            tab.url,
            "- User may need to refresh the page"
          );
        } else {
          console.log("[Background] Got response from content script:", response);
        }

        sendResponse(response);
        return;
      }

      if (request.type === "EXECUTE_ACTION") {
        console.log("[Background] Execute action:", request.actionType);

        // Handle navigation action separately
        if (request.actionType === "NAVIGATE") {
          const url = request.payload?.url || request.payload?.target;
          if (!url) {
            sendResponse({ error: "No URL provided for navigation" });
            return;
          }

          // Convert shorthand URLs (e.g., "google" -> "https://google.com")
          let fullUrl = url;
          if (!url.startsWith("http://") && !url.startsWith("https://")) {
            fullUrl = "https://" + url;
            if (!url.includes(".")) {
              fullUrl = "https://" + url + ".com";
            }
          }

          console.log("[Background] Opening URL:", fullUrl);
          const tab = await getActiveTab();

          if (tab?.id) {
            ext.tabs.update(tab.id, { url: fullUrl }, () => {
              sendResponse({
                result: { status: "navigating", url: fullUrl },
              });
            });
          } else {
            ext.tabs.create({ url: fullUrl }, (newTab) => {
              sendResponse({
                result: { status: "new_tab", url: fullUrl, tabId: newTab.id },
              });
            });
          }
          return;
        }

        // Forward all other actions to content script
        const tab = await getActiveTab();
        if (!tab?.id) {
          sendResponse({ error: "No active tab found" });
          return;
        }

        const response = await sendToContentScript(tab.id, {
          type: "EXECUTE_ACTION",
          actionType: request.actionType,
          payload: request.payload,
        });

        if (response.error) {
          console.error("[Background] Action error:", response.error);
        } else {
          console.log("[Background] Action result:", response);
        }

        // Pass through the structured response
        sendResponse(response);
        return;
      }

      if (request.type === "HIGHLIGHT_DOM") {
        console.log("[Background] Highlight DOM request");
        const tab = await getActiveTab();
        if (!tab?.id) {
          sendResponse({ error: "No active tab found" });
          return;
        }

        const response = await sendToContentScript(tab.id, {
          type: "HIGHLIGHT_DOM",
          selectors: request.selectors,
          style: request.style,
        });

        sendResponse(response);
        return;
      }

      if (request.type === "CLEAR_HIGHLIGHTS") {
        console.log("[Background] Clear highlights request");
        const tab = await getActiveTab();
        if (!tab?.id) {
          sendResponse({ error: "No active tab found" });
          return;
        }

        const response = await sendToContentScript(tab.id, {
          type: "CLEAR_HIGHLIGHTS",
        });

        sendResponse(response);
        return;
      }

      if (request.type === "EXECUTE_DOM_ACTIONS") {
        console.log("[Background] Execute DOM actions request");
        const tab = await getActiveTab();
        if (!tab?.id) {
          sendResponse({ error: "No active tab found" });
          return;
        }

        const response = await sendToContentScript(tab.id, {
          type: "EXECUTE_DOM_ACTIONS",
          actions: request.actions,
        });

        sendResponse(response);
        return;
      }

      console.warn("[Background] Unknown message type:", request.type);
    } catch (error) {
      console.error("[Background] Exception:", error);
      sendResponse({ error: error.message });
    }
  })();

  // Return true to indicate we'll send response asynchronously
  return true;
});