console.log("CONTENT SCRIPT LOADED");

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.type === "GET_PAGE_CONTENT") {
    sendResponse({
      content: document.body.innerText.slice(0, 2000),
    });
    return true; // ✅ prevent connection drop
  }
});