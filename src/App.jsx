import { useState, useRef, useEffect } from "react";
import "./App.css";
import ProgressIndicator from "./components/ProgressIndicator";
import ActionConfirm from "./components/ActionConfirm";
import ResultPanel from "./components/ResultPanel";
import { useExtensionAction } from "./hooks/useExtensionAction";
import {
  ACTION_TYPES,
  ACTION_LEVELS,
  parseAction,
  extractTarget,
  getActionLevel,
} from "./utils/actionTypes";

const ext = typeof browser !== "undefined" ? browser : chrome;

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);
  const { executeAction } = useExtensionAction();
  
  const [loading, setLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionResult, setActionResult] = useState(null);

  const handleSend = async () => {
    if (input.trim() === "") return;

    const userMessage = input;

    // ✅ add user message
    setMessages((prev) => [...prev, { text: userMessage, type: "user" }]);
    setInput("");

    try {
      console.log("🚀 Starting message flow...");
      
      // ✅ Parse user message for actions
      const detectedAction = parseAction(userMessage);
      const target = extractTarget(userMessage, detectedAction);
      const actionLevel = getActionLevel(detectedAction);

      console.log("Action detected:", detectedAction, "Level:", actionLevel);

      // ✅ First, check if content script is loaded
      const contentScriptLoaded = await new Promise((resolve) => {
        const timeout = setTimeout(() => resolve(false), 2000);
        ext.runtime.sendMessage(
          { type: "PING" },
          (response) => {
            clearTimeout(timeout);
            resolve(!!response?.pong);
          }
        );
      });

      if (!contentScriptLoaded) {
        throw new Error(
          "⚠️ Please REFRESH the current webpage first. The extension needs the content script loaded."
        );
      }

      // ✅ get page data
      const pageData = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error(
            "⚠️ Content script not responding. Try:\n1. Refreshing the page\n2. Opening a normal website (not chrome://, about://, etc.)\n3. Checking you're on a supported domain"
          ));
        }, 5000);

        ext.runtime.sendMessage(
          { type: "GET_PAGE_CONTENT" },
          (response) => {
            clearTimeout(timeout);
            if (ext.runtime.lastError) {
              reject(new Error(ext.runtime.lastError.message));
            } else if (response?.error) {
              reject(new Error(response.error));
            } else {
              resolve(response);
            }
          }
        );
      });

      const safeContent = pageData?.content || "No page content available";

      // ✅ Handle action types
      if (actionLevel === ACTION_LEVELS.CONFIRM) {
        // Show confirmation dialog for interactive actions
        setPendingAction({
          type: detectedAction,
          description: userMessage,
          target,
          pageContent: safeContent,
        });
        return;
      }

      // ✅ Execute safe actions directly
      if (detectedAction === ACTION_TYPES.NAVIGATE && target) {
        setLoading(true);
        const result = await executeAction(ACTION_TYPES.NAVIGATE, { url: target });
        setActionResult({
          title: `🔗 Navigating to ${target}`,
          data: result,
          actionType: detectedAction,
        });
        setLoading(false);

        setMessages((prev) => [
          ...prev,
          {
            text: `✅ Opening ${target}...`,
            type: "bot",
            action: true,
          },
        ]);
        return;
      }

      if (detectedAction === ACTION_TYPES.PLAY_MUSIC && target) {
        setLoading(true);
        console.log("🎵 Playing music:", target);
        
        // Open YouTube with search results for the song
        const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(target)}`;
        
        ext.tabs.create({ url: youtubeUrl }, (tab) => {
          console.log("🎵 YouTube opened in tab:", tab.id);
        });

        setLoading(false);
        setMessages((prev) => [
          ...prev,
          {
            text: `🎵 Opening YouTube to play "${target}"... Click play on your favorite result!`,
            type: "bot",
            action: true,
          },
        ]);
        return;
      }

      if (detectedAction === ACTION_TYPES.EXTRACT_DATA && target) {
        setLoading(true);
        const result = await executeAction(ACTION_TYPES.EXTRACT_DATA, {
          query: target,
          pageContent: safeContent,
        });
        setActionResult({
          title: `📋 ${target} Found`,
          data: result,
          actionType: detectedAction,
        });
        setLoading(false);

        setMessages((prev) => [
          ...prev,
          {
            text: `✅ Found ${target}: Check the results panel below`,
            type: "bot",
            action: true,
          },
        ]);
        return;
      }

      // ✅ Default: send to AI backend for analysis
      if (!API_URL) {
        throw new Error("Backend API not configured");
      }

      setLoading(true);
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: safeContent,
          question: userMessage,
          actionType: detectedAction,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Backend error ${res.status}: ${errText || res.statusText}`);
      }

      const data = await res.json();
      setLoading(false);

      // 🎯 Handle structured backend responses
      console.log("🔍 Raw backend response:", data);
      console.log("🔍 Response type:", typeof data);
      console.log("🔍 Response keys:", Object.keys(data || {}));

      // Try to extract the actual payload if it's wrapped
      let payload = data;
      
      // If response is wrapped in another object, unwrap it
      if (data.response && typeof data.response === 'string') {
        console.log("Parsing wrapped response...");
        try {
          payload = JSON.parse(data.response);
        } catch (e) {
          console.warn("Response is string, treating as-is");
          payload = { action: "answer", data: data.response };
        }
      }

      console.log("✅ Final payload to handle:", payload);

      // Check if response has action-based structure
      if (payload && payload.action) {
        console.log("🎯 Action type:", payload.action, "Data:", payload.data);

        if (payload.action === "answer") {
          // Display text answer
          console.log("📝 Showing answer");
          setMessages((prev) => [
            ...prev,
            {
              text: payload.data || "No response",
              type: "bot",
            },
          ]);
        } else if (payload.action === "open_tab") {
          // Open URL in new tab
          const url = payload.data;
          console.log("🔗 Opening tab:", url);
          if (url) {
            ext.tabs.create({ url });
            setMessages((prev) => [
              ...prev,
              {
                text: `✅ Opening ${url} in a new tab...`,
                type: "bot",
              },
            ]);
          } else {
            throw new Error("No URL provided for tab action");
          }
        } else if (payload.action === "extract") {
          // Show extracted data in result panel
          console.log("📋 Showing extracted data");
          setActionResult({
            title: "📋 Extracted Results",
            data: payload.data,
            actionType: "EXTRACT",
          });
          setMessages((prev) => [
            ...prev,
            {
              text: "✅ Data extracted. Check the results panel below.",
              type: "bot",
            },
          ]);
        } else if (payload.action === "summarize") {
          // Show summary in result panel
          console.log("📄 Showing summary");
          setActionResult({
            title: "📄 Page Summary",
            data: payload.data,
            actionType: "SUMMARIZE",
          });
          setMessages((prev) => [
            ...prev,
            {
              text: "✅ Page summarized. Check the results panel below.",
              type: "bot",
            },
          ]);
        } else if (payload.action === "dom_search") {
          // DOM search with highlighting
          console.log("🔍 DOM Search response:", payload);
          
          // Highlight elements on the page
          if (payload.selectors && payload.selectors.length > 0) {
            console.log("🎨 Highlighting selectors:", payload.selectors);
            chrome.runtime.sendMessage({
              type: "HIGHLIGHT_DOM",
              selectors: payload.selectors,
              style: payload.highlights,
            }, (response) => {
              if (response?.success) {
                console.log(`✨ Highlighted ${response.count} elements`);
              }
            });
          }
          
          // Execute DOM actions (click, fill, scroll)
          if (payload.actions && payload.actions.length > 0) {
            console.log("⚡ Executing DOM actions:", payload.actions);
            chrome.runtime.sendMessage({
              type: "EXECUTE_DOM_ACTIONS",
              actions: payload.actions,
            });
          }
          
          // Show extracted results in panel
          if (payload.extracted) {
            setActionResult({
              title: "🔍 Search Results",
              data: payload.extracted,
              actionType: "DOM_SEARCH",
            });
          }
          
          setMessages((prev) => [
            ...prev,
            {
              text: `✅ Found ${payload.extracted?.length || 0} results. Elements highlighted on the page!`,
              type: "bot",
              action: true,
            },
          ]);
        } else if (payload.action === "error") {
          // Show error message
          console.error("❌ Backend error:", payload.data);
          throw new Error(payload.data || "Action failed");
        } else {
          // Unknown action, show as text
          console.warn("⚠️ Unknown action:", payload.action);
          setMessages((prev) => [
            ...prev,
            {
              text: payload.data || `Action: ${payload.action}`,
              type: "bot",
            },
          ]);
        }
      } else if (data.response) {
        // Fallback: old-style response with just text
        console.log("📝 Fallback: showing response text");
        setMessages((prev) => [
          ...prev,
          { text: data.response, type: "bot" },
        ]);
      } else {
        console.error("❌ Invalid response format:", data);
        throw new Error("Invalid backend response format");
      }
    } catch (err) {
      console.error("❌ Error:", err);
      setLoading(false);

      setMessages((prev) => [
        ...prev,
        {
          text: `Error: ${err.message}`,
          type: "bot",
        },
      ]);
    }
  };

  const handleActionConfirm = async () => {
    if (!pendingAction) return;

    try {
      setLoading(true);
      const result = await executeAction(pendingAction.type, {
        description: pendingAction.description,
        target: pendingAction.target,
        pageContent: pendingAction.pageContent,
      });

      setActionResult({
        title: `✅ ${pendingAction.type} Completed`,
        data: result,
        actionType: pendingAction.type,
      });

      setMessages((prev) => [
        ...prev,
        {
          text: `✅ Action completed: ${pendingAction.description}`,
          type: "bot",
          action: true,
        },
      ]);

      setPendingAction(null);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          text: `Action failed: ${err.message}`,
          type: "bot",
        },
      ]);
      setPendingAction(null);
    } finally {
      setLoading(false);
    }
  };

  const handleActionCancel = () => {
    setPendingAction(null);
    setMessages((prev) => [
      ...prev,
      {
        text: "Action cancelled",
        type: "bot",
      },
    ]);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="app">
      {/* Confirmation Dialog */}
      {pendingAction && (
        <ActionConfirm
          actionType={pendingAction.type}
          description={pendingAction.description}
          onConfirm={handleActionConfirm}
          onCancel={handleActionCancel}
        />
      )}

      {/* Loading Indicator */}
      {loading && <ProgressIndicator message="Processing your request..." />}

      {/* Header */}
      <div className="header">
        <div className="header-avatar">B</div>
        <div className="header-info">
          <span className="header-name">Bro</span>
          <span className="header-status">
            <span className="status-dot" />
            Online
          </span>
        </div>
      </div>

      {/* Chat */}
      <div className="chat">
        {/* Results Panel - Inside chat so it scrolls with messages */}
        {actionResult && (
          <ResultPanel
            title={actionResult.title}
            data={actionResult.data}
            actionType={actionResult.actionType}
          />
        )}

        {messages.length === 0 && !actionResult && (
          <div className="empty">
            <div className="empty-icon">💬</div>
            <p>Ask Bro anything about this page</p>
            <div className="empty-hints">
              <p className="hint">Examples:</p>
              <ul>
                <li>"Find contact details"</li>
                <li>"Summarize this page"</li>
                <li>"Extract all emails"</li>
              </ul>
            </div>
          </div>
        )}

        {messages.map((msg, index) => (
          <div
            key={index}
            className={`message-row ${
              msg.type === "user" ? "user-row" : "bot-row"
            }`}
          >
            {msg.type === "bot" && (
              <div className="avatar bot-avatar">B</div>
            )}

            <div
              className={`bubble ${
                msg.type === "user"
                  ? "user-bubble"
                  : "bot-bubble"
              }`}
            >
              {msg.text}
            </div>

            {msg.type === "user" && (
              <div className="avatar user-avatar">U</div>
            )}
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="input-area">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Bro..."
          disabled={loading || !!pendingAction}
        />
        <button
          onClick={handleSend}
          className={input.trim() ? "active" : ""}
          disabled={loading || !!pendingAction}
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default App;