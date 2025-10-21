// 仓储层统一导出
export { BaseRepository, IBaseRepository } from './base.repository';
export { UserRepository } from './user.repository';
export { ClientRepository } from './client.repository';
export { FileTransferRepository } from './file-transfer.repository';

// 仓储工厂类
import { UserRepository } from './user.repository';
import { ClientRepository } from './client.repository';
import { FileTransferRepository } from './file-transfer.repository';

export class RepositoryFactory {
  private static userRepository: UserRepository;
  private static clientRepository: ClientRepository;
  private static fileTransferRepository: FileTransferRepository;

  static getUserRepository(): UserRepository {
    if (!this.userRepository) {
      this.userRepository = new UserRepository();
    }
    return this.userRepository;
  }

  static getClientRepository(): ClientRepository {
    if (!this.clientRepository) {
      this.clientRepository = new ClientRepository();
    }
    return this.clientRepository;
  }

  static getFileTransferRepository(): FileTransferRepository {
    if (!this.fileTransferRepository) {
      this.fileTransferRepository = new FileTransferRepository();
    }
    return this.fileTransferRepository;
  }
}