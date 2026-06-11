/**
 * App — Root Component
 * 
 * Sets up React Router with routes for Home, Send, and Receive pages.
 * Wraps everything in the ToastProvider for notification support.
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from '@/components/Toast';
import Navbar from '@/components/Navbar';
import Home from '@/pages/Home';
import Send from '@/pages/Send';
import Receive from '@/pages/Receive';

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/send/:roomId" element={<Send />} />
          <Route path="/receive/:roomId" element={<Receive />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
