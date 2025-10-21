// 完全干净的服务器 - 专门解决连接问题
console.log('🚀 启动干净版服务器...');

const express = require('express');
const path = require('path');

const app = express();
const PORT = 8080;

// 完全开放的CORS设置
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', '*');
  res.header('Access-Control-Allow-Headers', '*');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  next();
});

// 基础中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件
app.use(express.static('public'));

// 健康检查
app.get('/health', (req, res) => {
  console.log('健康检查请求来自:', req.ip);
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    server: 'clean-server',
    ip: req.ip
  });
});

// 客户机信息API
app.get('/api/v1/client-info', (req, res) => {
  const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';
  console.log('客户机信息请求来自:', clientIP);
  
  res.json({
    success: true,
    clientIP: clientIP.replace('::ffff:', ''),
    timestamp: new Date().toISOString()
  });
});

// 客户机注册
app.post('/api/v1/clients/register', (req, res) => {
  console.log('客户机注册:', req.body);
  res.json({
    success: true,
    message: '注册成功',
    data: req.body
  });
});

// 心跳
app.post('/api/v1/clients/heartbeat', (req, res) => {
  console.log('心跳:', req.body.clientId);
  res.json({
    success: true,
    data: {
      clientId: req.body.clientId,
      serverTime: new Date().toISOString(),
      status: 'acknowledged'
    }
  });
});

// 举手
app.post('/api/v1/clients/raise-hand', (req, res) => {
  console.log('举手:', req.body);
  res.json({
    success: true,
    message: '举手信号已收到',
    data: {
      clientId: req.body.clientId,
      timestamp: new Date().toISOString(),
      message: req.body.message
    }
  });
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('🎉 干净版服务器启动成功！');
  console.log('='.repeat(50));
  console.log(`📍 服务器地址: http://0.0.0.0:${PORT}`);
  console.log(`📍 健康检查: http://localhost:${PORT}/health`);
  console.log(`📍 测试页面: http://localhost:${PORT}/simple-test.html`);
  console.log('='.repeat(50));
  console.log('');
});

// 错误处理
process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});