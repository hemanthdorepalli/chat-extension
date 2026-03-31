import React from "react";

export default function ProgressIndicator({ message = "Processing..." }) {
  return (
    <div className="progress-container">
      <div className="spinner"></div>
      <p className="progress-text">{message}</p>
    </div>
  );
}
