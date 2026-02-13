import express, { Request, Response, NextFunction } from 'express';
import { createServer, Server } from 'http';
import { getLogger } from '../utils/logger.js';
import type { WebhookPayload } from '../types/index.js';

export type WebhookHandler = (payload: WebhookPayload, req: Request, res: Response) => Promise<void>;

export class WebhookServer {
  private app: express.Application;
  private server: Server | null = null;
  private handlers: Map<string, WebhookHandler> = new Map();
  private logger = getLogger();

  constructor() {
    this.app = express();
    this.setupMiddleware();
  }

  private setupMiddleware(): void {
    // Parse JSON bodies
    this.app.use(express.json());
    
    // Parse URL-encoded bodies
    this.app.use(express.urlencoded({ extended: true }));

    // Request logging
    this.app.use((req: Request, _res: Response, next: NextFunction) => {
      this.logger.debug(`${req.method} ${req.path}`, {
        headers: req.headers,
        query: req.query,
      });
      next();
    });

    // Health check endpoint
    this.app.get('/health', (_req: Request, res: Response) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Root endpoint
    this.app.get('/', (_req: Request, res: Response) => {
      res.json({
        service: 'OpenClaw Webhook Server',
        version: '1.0.0',
        endpoints: Array.from(this.handlers.keys()),
      });
    });
  }

  public registerHandler(path: string, channelType: string, handler: WebhookHandler): void {
    this.logger.info(`Registering webhook handler: ${path} for channel: ${channelType}`);
    
    this.handlers.set(path, handler);

    this.app.post(path, async (req: Request, res: Response) => {
      try {
        const payload: WebhookPayload = {
          channelType,
          data: req.body,
          signature: req.headers['x-signature'] as string,
          timestamp: Date.now(),
        };

        await handler(payload, req, res);

        // If handler didn't send a response, send default success
        if (!res.headersSent) {
          res.status(200).json({ success: true });
        }
      } catch (error) {
        this.logger.error(`Webhook handler error for ${path}:`, error);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Internal server error' });
        }
      }
    });
  }

  public async start(port: number, host: string = '0.0.0.0'): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.server = createServer(this.app);
        
        this.server.listen(port, host, () => {
          this.logger.info(`Webhook server listening on ${host}:${port}`);
          resolve();
        });

        this.server.on('error', (error) => {
          this.logger.error('Webhook server error:', error);
          reject(error);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  public async stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        resolve();
        return;
      }

      this.server.close((error) => {
        if (error) {
          this.logger.error('Error stopping webhook server:', error);
          reject(error);
        } else {
          this.logger.info('Webhook server stopped');
          this.server = null;
          resolve();
        }
      });
    });
  }

  public getApp(): express.Application {
    return this.app;
  }
}
