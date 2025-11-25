import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  // StrictMode is removed intentionally for Phaser 3 integration to prevent double-initialization in dev
  // In a production app, proper cleanup handles strict mode, but for this demo, it's safer off.
  <App />
);