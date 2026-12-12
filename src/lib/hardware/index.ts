import type { HWConnector } from './types';

export type HWType = 'ledger' | 'trezor';

export class HWFactory {
  static async createConnector(type: HWType): Promise<HWConnector> {
    switch (type) {
      case 'ledger': {
        const { LedgerConnector } = await import('./ledger');
        return new LedgerConnector();
      }
      case 'trezor': {
        const { TrezorConnector } = await import('./trezor');
        return new TrezorConnector();
      }
      default:
        throw new Error('Unsupported hardware wallet type');
    }
  }
}
