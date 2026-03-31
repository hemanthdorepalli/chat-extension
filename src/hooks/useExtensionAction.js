
import { useCallback } from "react";

const ext = typeof browser !== "undefined" ? browser : chrome;

/**
 * Hook to handle extension actions
 * Sends commands to background script which forwards to content script
 */
export function useExtensionAction() {
  const executeAction = useCallback(async (actionType, payload) => {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Action timeout - content script not responding"));
      }, 10000);

      ext.runtime.sendMessage(
        {
          type: "EXECUTE_ACTION",
          actionType,
          payload,
        },
        (response) => {
          clearTimeout(timeout);

          if (ext.runtime.lastError) {
            console.error("Action error:", ext.runtime.lastError);
            reject(
              new Error(
                `Action failed: ${ext.runtime.lastError.message}. Make sure you're on a regular website.`
              )
            );
          } else if (response?.error) {
            reject(new Error(response.error));
          } else {
            resolve(response?.result);
          }
        }
      );
    });
  }, []);

  return { executeAction };
}
