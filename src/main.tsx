import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import ConnectedApp from './ConnectedApp';
import {hasConfiguredSupabase} from './data/client';
import './styles.css';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{hasConfiguredSupabase ? <ConnectedApp /> : <App />}</React.StrictMode>
);
