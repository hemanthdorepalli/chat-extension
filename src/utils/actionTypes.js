// Action types that the bot can perform
export const ACTION_TYPES = {
  NAVIGATE: "NAVIGATE", // Opens a new tab/URL
  EXTRACT_DATA: "EXTRACT_DATA", // Extracts emails, contacts, text, etc.
  SUMMARIZE: "SUMMARIZE", // Summarizes page content
  FIND_INFO: "FIND_INFO", // Finds specific information on page
  INTERACT: "INTERACT", // Clicks buttons, fills forms
  READ_PAGE: "READ_PAGE", // Gets full page content
  PLAY_MUSIC: "PLAY_MUSIC", // Plays music on YouTube
  DOM_SEARCH: "DOM_SEARCH", // Search, highlight, and interact with website DOM
};

// Action severity levels
export const ACTION_LEVELS = {
  SAFE: "safe", // Navigation, reading, extraction
  CONFIRM: "confirm", // Requires user confirmation (form filling)
  BLOCKED: "blocked", // Payments, security bypass
};

// Determine action level based on type
export const getActionLevel = (actionType) => {
  switch (actionType) {
    case ACTION_TYPES.NAVIGATE:
    case ACTION_TYPES.EXTRACT_DATA:
    case ACTION_TYPES.SUMMARIZE:
    case ACTION_TYPES.FIND_INFO:
    case ACTION_TYPES.READ_PAGE:
    case ACTION_TYPES.PLAY_MUSIC:
    case ACTION_TYPES.DOM_SEARCH:
      return ACTION_LEVELS.SAFE;
    case ACTION_TYPES.INTERACT:
      return ACTION_LEVELS.CONFIRM;
    default:
      return ACTION_LEVELS.SAFE;
  }
};

// Parse user request to determine action type
export const parseAction = (userMessage) => {
  const msg = userMessage.toLowerCase();

  if (
    msg.includes("play ") ||
    msg.includes("music ") ||
    msg.includes("song ") ||
    msg.includes("listen to ") ||
    msg.includes("shuffle ")
  ) {
    return ACTION_TYPES.PLAY_MUSIC;
  }

  if (
    msg.includes("open ") ||
    msg.includes("navigate to ") ||
    msg.includes("go to ") ||
    msg.includes("take me ")
  ) {
    return ACTION_TYPES.NAVIGATE;
  }

  // DOM_SEARCH: Complex queries with context (find X from Y, show me X near Y)
  if (
    (msg.includes("find ") && (msg.includes(" from ") || msg.includes(" to ") || msg.includes(" in "))) ||
    (msg.includes("show me ") && msg.length > 10) ||
    (msg.includes("search for ") && msg.length > 12) ||
    (msg.includes("get me ") && msg.length > 8) ||
    (msg.includes("list ") && msg.length > 7) ||
    msg.includes("find all ") ||
    msg.includes("find cheapest") ||
    msg.includes("find best")
  ) {
    return ACTION_TYPES.DOM_SEARCH;
  }

  if (
    msg.includes("extract ") ||
    msg.includes("find ") ||
    msg.includes("get ") ||
    msg.includes("contacts") ||
    msg.includes("emails") ||
    msg.includes("phone")
  ) {
    return ACTION_TYPES.EXTRACT_DATA;
  }

  if (msg.includes("summarize") || msg.includes("summary")) {
    return ACTION_TYPES.SUMMARIZE;
  }

  if (
    msg.includes("what is") ||
    msg.includes("tell me about") ||
    msg.includes("about this")
  ) {
    return ACTION_TYPES.FIND_INFO;
  }

  if (
    msg.includes("click") ||
    msg.includes("fill") ||
    msg.includes("book") ||
    msg.includes("submit")
  ) {
    return ACTION_TYPES.INTERACT;
  }

  return ACTION_TYPES.READ_PAGE;
};

// Extract target from user message
export const extractTarget = (userMessage, actionType) => {
  const msg = userMessage.toLowerCase();

  switch (actionType) {
    case ACTION_TYPES.PLAY_MUSIC: {
      // Extract song/music name after "play", "music", "song", "listen to"
      const patterns = [
        /play\s+(.+)$/,
        /listen to\s+(.+)$/,
        /music\s+(.+)$/,
        /song\s+(.+)$/,
        /shuffle\s+(.+)$/,
      ];
      for (const pattern of patterns) {
        const match = msg.match(pattern);
        if (match) return match[1].trim();
      }
      // If no song name found but music action, return full message as query
      return userMessage.replace(/^(play|music|listen to|song|shuffle)\s+/i, '').trim() || 'random';
    }
    case ACTION_TYPES.NAVIGATE: {
      const patterns = [
        /(?:open|navigate to|go to|take me(?:\s+to)?|take me)\s+(.+)$/,
      ];
      for (const pattern of patterns) {
        const match = msg.match(pattern);
        if (match) return match[1].trim();
      }
      return null;
    }
    case ACTION_TYPES.EXTRACT_DATA: {
      const match = msg.match(/(?:extract|find|get)\s+(.+?)(?:\s|$)/);
      return match ? match[1].trim() : null;
    }
    default:
      return null;
  }
};
