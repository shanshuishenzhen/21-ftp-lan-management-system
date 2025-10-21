// Electron主进程 - 桌面FTP客户端
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const FTP = require('ftp');

let mainWindow;
let ftpClient = null;
let isConnected = false;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        title: 'FTP客户端 - 桌面版',
        show: false
    });

    mainWindow.loadFile('desktop-ftp-client.html');

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        console.log('FTP桌面客户端已启动');
    });

    mainWindow.on('closed', () => {
        if (ftpClient) {
            ftpClient.end();
        }
        mainWindow = null;
    });

    // 开发时打开开发者工具
    // mainWindow.webContents.openDevTools();
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// FTP连接处理
ipcMain.handle('ftp-connect', async (event, config) => {
    return new Promise((resolve, reject) => {
        ftpClient = new FTP();
        
        ftpClient.on('ready', () => {
            isConnected = true;
            console.log('FTP连接成功');
            resolve({ success: true, message: '连接成功' });
        });

        ftpClient.on('error', (err) => {
            isConnected = false;
            console.error('FTP连接错误:', err);
            resolve({ success: false, message: err.message });
        });

        ftpClient.on('close', () => {
            isConnected = false;
            console.log('FTP连接已关闭');
        });

        // 连接到FTP服务器
        ftpClient.connect({
            host: config.host,
            port: config.port || 21,
            user: config.username,
            password: config.password,
            connTimeout: 10000,
            pasvTimeout: 10000,
            keepalive: 10000
        });
    });
});

// FTP断开连接
ipcMain.handle('ftp-disconnect', async () => {
    if (ftpClient && isConnected) {
        ftpClient.end();
        isConnected = false;
        return { success: true, message: '已断开连接' };
    }
    return { success: false, message: '未连接' };
});

// 获取远程文件列表
ipcMain.handle('ftp-list', async (event, remotePath = '/') => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        ftpClient.list(remotePath, (err, list) => {
            if (err) {
                resolve({ success: false, message: err.message });
            } else {
                const files = list.map(item => ({
                    name: item.name,
                    type: item.type === 'd' ? 'directory' : 'file',
                    size: item.size || 0,
                    date: item.date || new Date(),
                    permissions: item.rights || {}
                }));
                resolve({ success: true, files });
            }
        });
    });
});

// 下载文件
ipcMain.handle('ftp-download', async (event, remotePath, localPath) => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        const writeStream = fs.createWriteStream(localPath);
        
        ftpClient.get(remotePath, (err, stream) => {
            if (err) {
                resolve({ success: false, message: err.message });
                return;
            }

            stream.once('close', () => {
                resolve({ success: true, message: '下载完成' });
            });

            stream.on('error', (err) => {
                resolve({ success: false, message: err.message });
            });

            stream.pipe(writeStream);
        });
    });
});

// 上传文件
ipcMain.handle('ftp-upload', async (event, localPath, remotePath) => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        const readStream = fs.createReadStream(localPath);
        
        ftpClient.put(readStream, remotePath, (err) => {
            if (err) {
                resolve({ success: false, message: err.message });
            } else {
                resolve({ success: true, message: '上传完成' });
            }
        });
    });
});

// 删除远程文件
ipcMain.handle('ftp-delete', async (event, remotePath) => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        ftpClient.delete(remotePath, (err) => {
            if (err) {
                resolve({ success: false, message: err.message });
            } else {
                resolve({ success: true, message: '删除完成' });
            }
        });
    });
});

// 创建远程目录
ipcMain.handle('ftp-mkdir', async (event, remotePath) => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        ftpClient.mkdir(remotePath, (err) => {
            if (err) {
                resolve({ success: false, message: err.message });
            } else {
                resolve({ success: true, message: '目录创建完成' });
            }
        });
    });
});

// 切换远程目录
ipcMain.handle('ftp-cwd', async (event, remotePath) => {
    if (!ftpClient || !isConnected) {
        return { success: false, message: '未连接到服务器' };
    }

    return new Promise((resolve) => {
        ftpClient.cwd(remotePath, (err, currentDir) => {
            if (err) {
                resolve({ success: false, message: err.message });
            } else {
                resolve({ success: true, currentDir });
            }
        });
    });
});

// 获取本地文件列表
ipcMain.handle('local-list', async (event, localPath) => {
    try {
        const items = await fs.readdir(localPath, { withFileTypes: true });
        const files = items.map(item => ({
            name: item.name,
            type: item.isDirectory() ? 'directory' : 'file',
            size: 0, // 可以通过fs.stat获取详细信息
            path: path.join(localPath, item.name)
        }));
        return { success: true, files };
    } catch (err) {
        return { success: false, message: err.message };
    }
});

// 选择本地文件
ipcMain.handle('select-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile', 'multiSelections'],
        filters: [
            { name: '所有文件', extensions: ['*'] },
            { name: '文本文件', extensions: ['txt', 'md', 'json'] },
            { name: '图片文件', extensions: ['jpg', 'png', 'gif'] }
        ]
    });
    
    return result;
});

// 选择本地目录
ipcMain.handle('select-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory']
    });
    
    return result;
});