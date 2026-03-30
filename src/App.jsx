import { useState, useRef, useEffect } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);

  const handleSend = async () => {
    if (input.trim() === "") return;

    const userMessage = input;

    // ✅ add user message
    setMessages((prev) => [...prev, { text: userMessage, type: "user" }]);
    setInput("");

    try {
      // ✅ get active tab
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab?.id) {
        throw new Error("No active tab found");
      }

      // ✅ send message safely (IMPORTANT FIX)
      const pageData = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(
          tab.id,
          { type: "GET_PAGE_CONTENT" },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(response);
            }
          }
        );
      });

      console.log("Page data:", pageData);

      const safeContent =
        pageData?.content || "No page content available";

      // ✅ call backend
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: safeContent,
          question: userMessage,
        }),
      });

      if (!res.ok) {
        throw new Error("Backend error");
      }

      const data = await res.json();

      // ✅ add bot response
      setMessages((prev) => [
        ...prev,
        { text: data.response || "No response", type: "bot" },
      ]);
    } catch (err) {
      console.error("FULL ERROR:", err);

      // ✅ show real error
      setMessages((prev) => [
        ...prev,
        {
          text: `Error: ${err.message}`,
          type: "bot",
        },
      ]);
    }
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
        {messages.length === 0 && (
          <div className="empty">
            <div className="empty-icon">💬</div>
            <p>Ask Bro anything about this page</p>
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
        />
        <button
          onClick={handleSend}
          className={input.trim() ? "active" : ""}
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default App;