export interface HWAccount {
  address: string;
  path: string;
  publicKey: string;
}

export interface HWConnector {
  connect(): Promise<void>;
  getAccounts(page: number, limit: number): Promise<HWAccount[]>;
  signTransaction(path: string, transaction: any): Promise<string>;
  signMessage(path: string, message: string): Promise<string>;
  signTypedData(path: string, data: any): Promise<string>;
  disconnect(): Promise<void>;
}
