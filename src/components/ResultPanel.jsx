import React from "react";

export default function ResultPanel({ title, data, actionType }) {
  console.log("🎨 ResultPanel rendering with:", { title, data, actionType });

  const renderData = () => {
    // Handle string data (most common)
    if (typeof data === "string") {
      return (
        <div className="result-text-container">
          <p className="result-text">{data}</p>
        </div>
      );
    }

    // Handle arrays
    if (Array.isArray(data)) {
      return (
        <ul className="result-list">
          {data.map((item, idx) => (
            <li key={idx} className="result-item">
              {typeof item === "object" ? JSON.stringify(item, null, 2) : String(item)}
            </li>
          ))}
        </ul>
      );
    }

    // Handle objects
    if (typeof data === "object" && data !== null) {
      return (
        <div className="result-object">
          {Object.entries(data).map(([key, value]) => (
            <div key={key} className="result-field">
              <strong className="result-key">{key}:</strong>
              <div className="result-value">{String(value)}</div>
            </div>
          ))}
        </div>
      );
    }

    // Fallback
    return <pre className="result-raw">{String(data)}</pre>;
  };

  return (
    <div className="result-panel">
      <div className="result-header">
        <h4 className="result-title">{title || `${actionType} Result`}</h4>
      </div>
      <div className="result-content">
        {data ? renderData() : <p className="result-empty">No data to display</p>}
      </div>
    </div>
  );
}
