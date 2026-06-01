// ===== EIO/EPIPE 防护（必须在 require('electron') 之前）=====
// 如果 Electron 在 require 时内部缓存了 process.stdout.write / console.log 的引用，
// 那么只有提前替换才能生效。这里用 try-catch 包裹 write，EIO 被静默吞掉。

const noop = () => {};

function wrapWrite(fn) {
  return function safeWritableWrite(...args) {
    try { return fn(...args); } catch (e) { if (e && (e.code === 'EIO' || e.code === 'EPIPE')) return true; throw e; }
  };
}

const origStdoutWrite = process.stdout.write.bind(process.stdout);
const origStderrWrite = process.stderr.write.bind(process.stderr);
process.stdout.write = wrapWrite(origStdoutWrite);
process.stderr.write = wrapWrite(origStderrWrite);
process.stdout.on('error', noop);
process.stderr.on('error', noop);

['log', 'error', 'warn', 'info', 'debug'].forEach(m => {
  const orig = console[m].bind(console);
  console[m] = function (...args) {
    try { orig(...args); } catch (e) { if (e && (e.code === 'EIO' || e.code === 'EPIPE')) return; throw e; }
  };
});

// ---------- 加载 Electron ----------
const { app } = require('electron');

// ---------- require 后再次加固（防止 Electron 创建了新 stream / console 对象）----------
try { process.stdout.on('error', noop); process.stdout.write = wrapWrite(process.stdout.write.bind(process.stdout)); } catch (e) { /* ignore */ }
try { process.stderr.on('error', noop); process.stderr.write = wrapWrite(process.stderr.write.bind(process.stderr)); } catch (e) { /* ignore */ }

// Electron 可能重新创建了 console 对象，重新包裹各方法捕获 EIO/EPIPE
['log', 'error', 'warn', 'info', 'debug'].forEach(m => {
  try {
    const orig = console[m].bind(console);
    console[m] = function (...args) {
      try { orig(...args); } catch (e) { if (e && (e.code === 'EIO' || e.code === 'EPIPE')) return; throw e; }
    };
  } catch (e) { /* ignore */ }
});

// will-quit 时全部置为 noop
app.on('will-quit', () => {
  process.stdout.write = noop;
  process.stderr.write = noop;
  console.log = noop; console.error = noop; console.warn = noop; console.info = noop;
});

// 最后防线：静默吞掉退出期间的 EIO/EPIPE 错误，避免弹窗
process.on('uncaughtException', (error) => {
  if (error?.code === 'EIO' || error?.code === 'EPIPE' || error?.syscall === 'write') return;
  console.error('Uncaught Exception:', error);
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  if (reason?.code === 'EIO' || reason?.code === 'EPIPE' || reason?.syscall === 'write') return;
});

const { createClipboardApp } = require('./ClipboardApp');

// 创建并初始化应用
const clipboardApp = createClipboardApp();

// 应用生命周期事件
app.whenReady().then(() => {
  clipboardApp.initialize();
});