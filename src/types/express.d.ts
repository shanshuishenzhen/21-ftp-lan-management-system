// Express类型扩展
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        userId: string;
        username: string;
        permissions: any[];
      };
    }
  }
}

export {};