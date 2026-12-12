if (window?.parent && window.parent !== window) {
  // Send a message object to the parent window
  // '*' allows any origin to receive it. In production, replace '*' with your builder's exact URL (e.g., 'http://localhost:5173')
  window.parent.postMessage({ type: 'INF_HMR_UPDATE' }, '*');
}

console.log("Hmr.js is on fire 🔥");