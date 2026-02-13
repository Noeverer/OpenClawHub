import winston from 'winston';
import { existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';

export class Logger {
  private logger: winston.Logger;

  constructor(level: string = 'info', logFile?: string) {
    const transports: winston.transport[] = [
      new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
            return `${timestamp} [${level}]: ${message} ${metaStr}`;
          })
        ),
      }),
    ];

    if (logFile) {
      const logDir = dirname(logFile);
      if (!existsSync(logDir)) {
        mkdirSync(logDir, { recursive: true });
      }

      transports.push(
        new winston.transports.File({
          filename: logFile,
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        })
      );
    }

    this.logger = winston.createLogger({
      level,
      transports,
    });
  }

  public debug(message: string, meta?: any): void {
    this.logger.debug(message, meta);
  }

  public info(message: string, meta?: any): void {
    this.logger.info(message, meta);
  }

  public warn(message: string, meta?: any): void {
    this.logger.warn(message, meta);
  }

  public error(message: string, meta?: any): void {
    this.logger.error(message, meta);
  }

  public static create(level?: string, logFile?: string): Logger {
    return new Logger(level, logFile);
  }
}

// Global logger instance
let globalLogger: Logger | null = null;

export function initLogger(level?: string, logFile?: string): Logger {
  globalLogger = new Logger(level, logFile);
  return globalLogger;
}

export function getLogger(): Logger {
  if (!globalLogger) {
    globalLogger = new Logger();
  }
  return globalLogger;
}
