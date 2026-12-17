import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/el-messiri/500.css';
import '@fontsource/el-messiri/700.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
import '@fontsource/playfair-display/600.css';
import './styles.css';
import { WorldProvider } from './store';
import App from './App';

createRoot(document.getElementById('root')).render(<WorldProvider><App /></WorldProvider>);
