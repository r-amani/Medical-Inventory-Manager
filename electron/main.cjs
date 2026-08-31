const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const isDev = !app.isPackaged;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'SKM Medical Store Management System',
    backgroundColor: '#020617',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    icon: path.join(__dirname, '../public/favicon.svg'),
  });

  const indexPath = path.join(__dirname, '../dist/index.html');
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(indexPath);
  }

  // Remove default menu for clean full-screen POS experience
  mainWindow.setMenuBarVisibility(false);
}

// IPC Handlers
ipcMain.handle('search-medicines', async (event, query) => {
  try {
    const url = `https://pharmeasy.in/api/search/search/?p=1&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    if (data && data.data && data.data.products) {
      // Map to a simplified array
      return data.data.products.slice(0, 10).map((p) => ({
        name: p.name || '',
        manufacturer: p.manufacturer || '',
        genericName: p.compositions && p.compositions.length > 0 
          ? p.compositions.map((c) => c.name).join(' + ') 
          : (p.moleculeName || '')
      }));
    }
    return [];
  } catch (error) {
    console.error('Failed to fetch medicines:', error);
    return [];
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
