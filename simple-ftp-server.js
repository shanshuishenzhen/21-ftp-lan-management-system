// 简单但功能完整的FTP客户端服务器
const express = require('express');
const WebSocket = require('ws');
const FTP = require('ftp');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// 静态文件服务
app.use(express.static('.'));
app.use(express.json());

// FTP连接池
const ftpConnections = new Map();

// WebSocket连接处理
wss.on('connection', (ws) => {
    console.log('客户端已连接');
    
    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);
            await handleFTPCommand(ws, data);
        } catch (error) {
            ws.send(JSON.stringify({
                type: 'error',
                message: error.message
            }));
        }
    });

    ws.on('close', () => {
        console.log('客户端已断开');
        // 清理FTP连接
        if (ftpConnections.has(ws)) {
            const ftpClient = ftpConnections.get(ws);
            ftpClient.end();
            ftpConnections.delete(ws);
        }
    });
});

async function handleFTPCommand(ws, data) {
    const { type, payload } = data;

    switch (type) {
        case 'connect':
            await connectFTP(ws, payload);
            break;
        case 'disconnect':
            await disconnectFTP(ws);
            break;
        case 'list':
            await listFiles(ws, payload.path);
            break;
        case 'download':
            await downloadFile(ws, payload);
            break;
        case 'upload':
            await uploadFile(ws, payload);
            break;
        case 'delete':
            await deleteFile(ws, payload.path);
            break;
        case 'mkdir':
            await createDirectory(ws, payload.path);
            break;
        case 'cwd':
            await changeDirectory(ws, payload.path);
            break;
        default:
            ws.send(JSON.stringify({
                type: 'error',
                message: `未知命令: ${type}`
            }));
    }
}

function connectFTP(ws, config) {
    return new Promise((resolve) => {
        const ftpClient = new FTP();
        
        ftpClient.on('ready', () => {
            ftpConnections.set(ws, ftpClient);
            ws.send(JSON.stringify({
                type: 'connected',
                message: '连接成功'
            }));
            resolve();
        });

        ftpClient.on('error', (err) => {
            ws.send(JSON.stringify({
                type: 'error',
                message: `连接失败: ${err.message}`
            }));
            resolve();
        });

        ftpClient.connect({
            host: config.host,
            port: config.port || 21,
            user: config.username,
            password: config.password,
            connTimeout: 10000,
            pasvTimeout: 10000
        });
    });
}

function disconnectFTP(ws) {
    return new Promise((resolve) => {
        if (ftpConnections.has(ws)) {
            const ftpClient = ftpConnections.get(ws);
            ftpClient.end();
            ftpConnections.delete(ws);
            
            ws.send(JSON.stringify({
                type: 'disconnected',
                message: '已断开连接'
            }));
        }
        resolve();
    });
}

function listFiles(ws, remotePath = '/') {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        ftpClient.list(remotePath, (err, list) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `列表获取失败: ${err.message}`
                }));
            } else {
                const files = list.map(item => ({
                    name: item.name,
                    type: item.type === 'd' ? 'directory' : 'file',
                    size: item.size || 0,
                    date: item.date || new Date(),
                    permissions: item.rights || {}
                }));

                ws.send(JSON.stringify({
                    type: 'file-list',
                    files: files,
                    path: remotePath
                }));
            }
            resolve();
        });
    });
}

function downloadFile(ws, { remotePath, fileName }) {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        const localPath = path.join(__dirname, 'downloads', fileName);
        
        // 确保下载目录存在
        const downloadDir = path.dirname(localPath);
        if (!fs.existsSync(downloadDir)) {
            fs.mkdirSync(downloadDir, { recursive: true });
        }

        ftpClient.get(remotePath, (err, stream) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `下载失败: ${err.message}`
                }));
                resolve();
                return;
            }

            const writeStream = fs.createWriteStream(localPath);
            
            stream.on('close', () => {
                ws.send(JSON.stringify({
                    type: 'download-complete',
                    message: `文件已下载到: ${localPath}`,
                    localPath: localPath
                }));
                resolve();
            });

            stream.on('error', (err) => {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `下载错误: ${err.message}`
                }));
                resolve();
            });

            stream.pipe(writeStream);
        });
    });
}

function uploadFile(ws, { localPath, remotePath }) {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        if (!fs.existsSync(localPath)) {
            ws.send(JSON.stringify({
                type: 'error',
                message: `本地文件不存在: ${localPath}`
            }));
            resolve();
            return;
        }

        const readStream = fs.createReadStream(localPath);
        
        ftpClient.put(readStream, remotePath, (err) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `上传失败: ${err.message}`
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'upload-complete',
                    message: `文件上传完成: ${remotePath}`
                }));
            }
            resolve();
        });
    });
}

function deleteFile(ws, remotePath) {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        ftpClient.delete(remotePath, (err) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `删除失败: ${err.message}`
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'delete-complete',
                    message: `文件删除完成: ${remotePath}`
                }));
            }
            resolve();
        });
    });
}

function createDirectory(ws, remotePath) {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        ftpClient.mkdir(remotePath, (err) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `目录创建失败: ${err.message}`
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'mkdir-complete',
                    message: `目录创建完成: ${remotePath}`
                }));
            }
            resolve();
        });
    });
}

function changeDirectory(ws, remotePath) {
    return new Promise((resolve) => {
        const ftpClient = ftpConnections.get(ws);
        if (!ftpClient) {
            ws.send(JSON.stringify({
                type: 'error',
                message: '未连接到服务器'
            }));
            resolve();
            return;
        }

        ftpClient.cwd(remotePath, (err, currentDir) => {
            if (err) {
                ws.send(JSON.stringify({
                    type: 'error',
                    message: `目录切换失败: ${err.message}`
                }));
            } else {
                ws.send(JSON.stringify({
                    type: 'cwd-complete',
                    currentDir: currentDir || remotePath
                }));
            }
            resolve();
        });
    });
}

// 文件上传API
app.post('/upload', (req, res) => {
    // 这里可以处理文件上传
    res.json({ success: true, message: '上传功能通过WebSocket实现' });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log('');
    console.log('🎉 简单FTP客户端服务器已启动!');
    console.log('='.repeat(50));
    console.log(`📍 访问地址: http://localhost:${PORT}/real-ftp-client.html`);
    console.log(`🌐 网络地址: http://192.168.1.208:${PORT}/real-ftp-client.html`);
    console.log('');
    console.log('🔑 FTP服务器信息:');
    console.log('   服务器: 192.168.1.208:21');
    console.log('   用户名: test');
    console.log('   密码: 123');
    console.log('');
    console.log('✅ 功能特色:');
    console.log('   - 真实FTP连接和文件传输');
    console.log('   - WebSocket实时通信');
    console.log('   - 文件上传下载功能');
    console.log('   - 目录管理操作');
    console.log('');
    console.log('🛑 按 Ctrl+C 停止服务器');
    console.log('='.repeat(50));
});