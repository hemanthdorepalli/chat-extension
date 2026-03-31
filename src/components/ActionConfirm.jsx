import React from "react";

export default function ActionConfirm({
  actionType,
  description,
  onConfirm,
  onCancel,
}) {
  return (
    <div className="action-confirm-overlay">
      <div className="action-confirm-box">
        <h3>Confirm Action</h3>
        <p className="action-type">
          <strong>Type:</strong> {actionType}
        </p>
        <p className="action-description">
          <strong>Action:</strong> {description}
        </p>
        <p className="action-warning">
          ⚠️ This will interact with the webpage
        </p>

        <div className="action-buttons">
          <button className="btn-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-confirm" onClick={onConfirm}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
