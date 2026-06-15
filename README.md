# 🚀 P2P Web Share — Direct Browser-to-Browser File Transfer

A lightweight, decentralized peer-to-peer file sharing web application. Users can drop a file to generate a unique share room link. Recipients who open the link connect directly to the sender's browser via **WebRTC** to stream the file — no cloud storage, no server-side processing.

## ✨ Features

- **Direct P2P Transfer** — Files travel directly between browsers via WebRTC data channels
- **Zero-Knowledge Encryption** — AES-GCM encryption with key passed via URL hash (server never sees data or keys)
- **SHA-256 Integrity Verification** — Cryptographic hash verification ensures zero data corruption
- **Real-Time Progress** — Live transfer percentage, speed (MB/s), and ETA
- **Drag & Drop** — Intuitive file upload with drag-and-drop zone
- **Graceful Disconnects** — Handles tab closures and reconnections without crashing
- **Auto-Download** — Verified files automatically download on the receiver's end
- **Connection Resume** — Drops mid-transfer? Auto-resumes from the last verified chunk

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite 6 |
| Styling | Vanilla CSS (dark theme, glassmorphism) |
| Routing | React Router v7 |
| P2P Communication | Native WebRTC API |
| Signaling | Socket.io |
| Backend | Node.js + Express.js |
| Encryption | Web Crypto API (AES-GCM + SHA-256) |

## 📦 Project Structure

```
├── client/          # React + Vite frontend
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── hooks/        # WebRTC, signaling, file transfer hooks
│   │   ├── lib/          # Utilities (socket, crypto, constants)
│   │   └── pages/        # Home, Send, Receive pages
│   └── ...
├── server/          # Node.js signaling server
│   ├── index.js     # Express + Socket.io entry
│   └── rooms.js     # Room management
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18
- npm >= 9

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd "MARS PROJECT"

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### Running Locally

```bash
# Terminal 1 — Start the signaling server
cd server
npm run dev

# Terminal 2 — Start the React dev server
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

### Usage

1. Open the app in **Browser Tab A**
2. Drag and drop a file (or click to browse)
3. Copy the generated share link
4. Open the link in **Browser Tab B** (or send to another device)
5. The file transfers directly between the browsers!

## 🏗️ Architecture

```
┌──────────┐    Socket.io     ┌──────────────┐    Socket.io     ┌──────────┐
│  Sender  │ ───────────────► │   Signaling  │ ◄─────────────── │ Receiver │
│ (Browser)│    SDP + ICE     │    Server    │    SDP + ICE     │ (Browser)│
└────┬─────┘                  └──────────────┘                  └────┬─────┘
     │                                                               │
     │              WebRTC Data Channel (Direct P2P)                 │
     └───────────────────────────────────────────────────────────────┘
                        Encrypted file chunks
```

## 📄 License

MIT
