const fs = require('fs');
const path = require('path');

class Logger {
  constructor(config = {}) {
    this.logDir = config.logDir || path.join(__dirname, 'logs');
    this.maxLogFiles = config.maxLogFiles || 7; // 保留最近7天的日志
    this.enableConsole = config.enableConsole !== false; // 默认启用控制台输出
    this.enableFile = config.enableFile !== false; // 默认启用文件输出
    
    // 确保日志目录存在
    this.ensureLogDir();
    
    // 清理旧日志文件
    this.cleanOldLogs();
  }

  /**
   * 确保日志目录存在
   */
  ensureLogDir() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 获取当前日志文件路径
   * @returns {string} 日志文件路径
   */
  getCurrentLogFile() {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return path.join(this.logDir, `weibo-monitor-${today}.log`);
  }

  /**
   * 格式化日志消息
   * @param {string} level 日志级别
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   * @returns {string} 格式化后的日志
   */
  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const metaStr = Object.keys(meta).length > 0 ? ` | ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`;
  }

  /**
   * 写入日志
   * @param {string} level 日志级别
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  log(level, message, meta = {}) {
    const formattedMessage = this.formatMessage(level, message, meta);
    
    // 控制台输出
    if (this.enableConsole) {
      const consoleMethod = this.getConsoleMethod(level);
      consoleMethod(formattedMessage);
    }
    
    // 文件输出
    if (this.enableFile) {
      try {
        fs.appendFileSync(this.getCurrentLogFile(), formattedMessage + '\n', 'utf8');
      } catch (error) {
        console.error('写入日志文件失败:', error);
      }
    }
  }

  /**
   * 获取对应的控制台方法
   * @param {string} level 日志级别
   * @returns {Function} 控制台方法
   */
  getConsoleMethod(level) {
    switch (level.toLowerCase()) {
      case 'error':
        return console.error;
      case 'warn':
        return console.warn;
      case 'info':
        return console.info;
      case 'debug':
        return console.debug;
      default:
        return console.log;
    }
  }

  /**
   * 信息日志
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  info(message, meta = {}) {
    this.log('info', message, meta);
  }

  /**
   * 警告日志
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  warn(message, meta = {}) {
    this.log('warn', message, meta);
  }

  /**
   * 错误日志
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  error(message, meta = {}) {
    this.log('error', message, meta);
  }

  /**
   * 调试日志
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  debug(message, meta = {}) {
    this.log('debug', message, meta);
  }

  /**
   * 成功日志
   * @param {string} message 消息内容
   * @param {Object} meta 元数据
   */
  success(message, meta = {}) {
    this.log('success', message, meta);
  }

  /**
   * 清理旧日志文件
   */
  cleanOldLogs() {
    try {
      const files = fs.readdirSync(this.logDir);
      const logFiles = files
        .filter(file => file.startsWith('weibo-monitor-') && file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.logDir, file),
          mtime: fs.statSync(path.join(this.logDir, file)).mtime
        }))
        .sort((a, b) => b.mtime - a.mtime); // 按修改时间降序排列

      // 删除超过保留数量的日志文件
      if (logFiles.length > this.maxLogFiles) {
        const filesToDelete = logFiles.slice(this.maxLogFiles);
        filesToDelete.forEach(file => {
          try {
            fs.unlinkSync(file.path);
            console.log(`已删除旧日志文件: ${file.name}`);
          } catch (error) {
            console.error(`删除日志文件失败: ${file.name}`, error);
          }
        });
      }
    } catch (error) {
      console.error('清理旧日志文件失败:', error);
    }
  }

  /**
   * 记录API调用
   * @param {string} api API名称
   * @param {string} method HTTP方法
   * @param {string} url 请求URL
   * @param {Object} result 调用结果
   */
  logApiCall(api, method, url, result) {
    const meta = {
      api,
      method,
      url,
      success: result.success,
      error: result.error,
      duration: result.duration
    };
    
    if (result.success) {
      this.info(`API调用成功: ${api}`, meta);
    } else {
      this.error(`API调用失败: ${api} - ${result.message}`, meta);
    }
  }

  /**
   * 记录微博操作
   * @param {string} operation 操作类型
   * @param {string} weiboId 微博ID
   * @param {Object} result 操作结果
   */
  logWeiboOperation(operation, weiboId, result) {
    const meta = {
      operation,
      weiboId,
      success: result.success,
      error: result.error
    };
    
    if (result.success) {
      this.success(`微博操作成功: ${operation} - ${weiboId}`, meta);
    } else {
      this.error(`微博操作失败: ${operation} - ${weiboId} - ${result.message}`, meta);
    }
  }

  /**
   * 记录推送操作
   * @param {string} type 推送类型
   * @param {Object} result 推送结果
   */
  logPushOperation(type, result) {
    const meta = {
      type,
      success: result.success,
      error: result.error,
      errcode: result.errcode
    };
    
    if (result.success) {
      this.info(`推送成功: ${type}`, meta);
    } else {
      this.error(`推送失败: ${type} - ${result.message}`, meta);
    }
  }

  /**
   * 记录程序状态变化
   * @param {string} status 状态
   * @param {Object} details 详情
   */
  logStatusChange(status, details = {}) {
    this.info(`程序状态变化: ${status}`, details);
  }

  /**
   * 记录性能指标
   * @param {string} metric 指标名称
   * @param {number} value 指标值
   * @param {string} unit 单位
   */
  logMetric(metric, value, unit = '') {
    this.info(`性能指标: ${metric}`, { metric, value, unit });
  }

  /**
   * 获取日志统计信息
   * @returns {Object} 统计信息
   */
  getLogStats() {
    try {
      const files = fs.readdirSync(this.logDir);
      const logFiles = files.filter(file => file.startsWith('weibo-monitor-') && file.endsWith('.log'));
      
      const stats = {
        totalFiles: logFiles.length,
        files: [],
        totalSize: 0
      };
      
      logFiles.forEach(file => {
        const filePath = path.join(this.logDir, file);
        const stat = fs.statSync(filePath);
        stats.files.push({
          name: file,
          size: stat.size,
          mtime: stat.mtime
        });
        stats.totalSize += stat.size;
      });
      
      return stats;
    } catch (error) {
      this.error('获取日志统计信息失败', { error: error.message });
      return { totalFiles: 0, files: [], totalSize: 0 };
    }
  }
}

// 创建全局日志实例
const logger = new Logger();

module.exports = { Logger, logger };